// The try-on result in the fitting-room mirror: the curtain opens on it, then the buyer can pull it back and
// forth between their own photo and the try-on. And the mirror selfie: a 9:16 picture (try-on, hangtag, tape
// readings, time, AI label) the buyer can send to the seller or a friend in one tap.

import type { FitResult } from "../lib/fit.ts";
import { formatPrice, type Piece } from "../pieces.ts";
import { esc } from "../util.ts";

const LABEL: Record<string, string> = { chest: "Chest", waist: "Waist", hip: "Hips", shoulder: "Shoulders", sleeve: "Sleeve", length: "Length", inseam: "Inseam" };

/** Before/after slider behind a curtain that opens once both pictures are ready. Falls back to side by side
 *  when the two pictures aren't framed alike. */
export function reveal(host: HTMLElement, beforeUrl: string, afterUrl: string, alt: string, beforeLabel = "Your photo") {
  host.innerHTML = `<div class="reveal" style="--pos:50%">
      <img class="after" src="${esc(afterUrl)}" alt="${esc(alt)}" />
      <img class="before" src="${esc(beforeUrl)}" alt="${esc(beforeLabel)}, before the try-on" />
      <span class="tag t-before" aria-hidden="true">${esc(beforeLabel)}</span><span class="tag t-after" aria-hidden="true">Try-on</span>
      <span class="grip" aria-hidden="true"></span>
      <input type="range" min="0" max="100" value="50" aria-label="Slide between ${esc(beforeLabel.toLowerCase())} and the try-on" />
      <span class="curtain l" aria-hidden="true"></span><span class="curtain r" aria-hidden="true"></span>
    </div>`;
  const box = host.querySelector<HTMLElement>(".reveal")!;
  const before = box.querySelector<HTMLImageElement>(".before")!, after = box.querySelector<HTMLImageElement>(".after")!;
  const range = box.querySelector<HTMLInputElement>("input")!;
  const set = (v: number) => { box.style.setProperty("--pos", `${v}%`); range.value = String(v); };
  range.addEventListener("input", () => set(Number(range.value)));
  // Drag anywhere on the picture, not only on the thin range thumb.
  box.addEventListener("pointerdown", e => {
    if (e.target === range) return;
    const move = (ev: PointerEvent) => { const b = box.getBoundingClientRect(); set(Math.max(0, Math.min(100, ((ev.clientX - b.left) / b.width) * 100))); };
    move(e); box.setPointerCapture(e.pointerId);
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", () => box.removeEventListener("pointermove", move), { once: true });
  });
  Promise.all([before.decode(), after.decode()]).then(() => {
    const a = after.naturalWidth / after.naturalHeight, b = before.naturalWidth / before.naturalHeight;
    box.style.aspectRatio = `${after.naturalWidth} / ${after.naturalHeight}`;
    if (Math.abs(a - b) / a > 0.04) box.classList.add("side"); // framed differently: a slider would mislead
    box.classList.add("open"); // the curtain draws back
    // After the curtain, one short sweep shows it's a slider, then rests in the middle. Skipped for reduced motion.
    if (!box.classList.contains("side") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTimeout(() => {
        const t0 = performance.now(), ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
        const frame = (now: number) => {
          const t = Math.min(1, (now - t0) / 1600);
          set(50 + 30 * Math.sin(ease(t) * Math.PI * 2)); // 50 → 80 → 20 → 50
          if (t < 1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }, 800);
    }
  }).catch(() => box.classList.add("side", "open"));
}

type CardInfo = { piece: Piece; fit: FitResult | null; verdict: string | null; seconds: number; link: string };

const C = { velvet: "#3a1d38", shadow: "#24101f", glass: "#f4efe7", tape: "#f2c230", ink: "#1a1418", kraft: "#dcc6a3" };
const SERIF = '"Bodoni Moda Variable", "Bodoni Moda", Didot, Georgia, serif';
const SANS = '"Hanken Grotesk Variable", "Hanken Grotesk", system-ui, sans-serif';

/** The mirror selfie, 1080 × 1920: the try-on framed in the fitting-room mirror, on the curtain. */
export async function mirrorCard(tryon: Blob, info: CardInfo): Promise<Blob> {
  await Promise.all([document.fonts.load(`italic 600 64px ${SERIF}`), document.fonts.load(`600 40px ${SERIF}`), document.fonts.load(`600 30px ${SANS}`)]).catch(() => {});
  const pic = await createImageBitmap(tryon);
  const W = 1080, H = 1920;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;

  // The curtain: velvet folds, lit from the top left.
  g.fillStyle = C.velvet; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 90) {
    const f = g.createLinearGradient(x, 0, x + 90, 0);
    f.addColorStop(0, "rgba(255,255,255,0.05)"); f.addColorStop(0.45, "rgba(255,255,255,0)"); f.addColorStop(1, "rgba(0,0,0,0.22)");
    g.fillStyle = f; g.fillRect(x, 0, 90, H);
  }
  const vignette = g.createRadialGradient(W / 2, H * 0.4, 200, W / 2, H * 0.45, 1100);
  vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, "rgba(0,0,0,0.45)");
  g.fillStyle = vignette; g.fillRect(0, 0, W, H);

  // The name, set big, as on the site.
  g.fillStyle = C.glass; g.textAlign = "center"; g.font = `italic 600 56px ${SERIF}`; g.fillText("Coba Dulu", W / 2, 96);
  // A tape across the top, ticks every centimetre, under the name.
  g.fillStyle = C.tape; g.fillRect(60, 126, W - 120, 30);
  g.fillStyle = C.ink; for (let x = 64; x < W - 60; x += 10) g.fillRect(x, 126, 2, (x - 64) % 50 === 0 ? 14 : 7);

  // The mirror: an arch in a pale frame, the try-on filling the glass.
  const mx = 120, mw = W - 240, my = 200, mh = 1080, r = mw / 2;
  const arch = () => { g.beginPath(); g.moveTo(mx, my + mh); g.lineTo(mx, my + r); g.arc(mx + r, my + r, r, Math.PI, 0); g.lineTo(mx + mw, my + mh); g.closePath(); };
  g.save(); g.shadowColor = "rgba(0,0,0,0.5)"; g.shadowBlur = 50; g.shadowOffsetY = 20; arch(); g.fillStyle = C.glass; g.fill(); g.restore();
  g.save(); arch(); g.clip();
  const s = Math.max(mw / pic.width, mh / pic.height), dw = pic.width * s, dh = pic.height * s;
  g.drawImage(pic, mx + (mw - dw) / 2, my + (mh - dh) / 2, dw, dh);
  const sheen = g.createLinearGradient(mx, my, mx + mw, my + mh);
  sheen.addColorStop(0, "rgba(255,255,255,0.16)"); sheen.addColorStop(0.35, "rgba(255,255,255,0)"); sheen.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = sheen; g.fillRect(mx, my, mw, mh);
  g.restore();
  arch(); g.strokeStyle = C.glass; g.lineWidth = 14; g.stroke();

  // The etched plate: what made the picture, and how long it took.
  const plate = `AI-generated try-on · Clothsy AI · ${info.seconds.toFixed(1)} s`;
  g.font = `600 26px ${SANS}`; const pw = g.measureText(plate).width + 48;
  g.fillStyle = "rgba(28,26,23,0.78)"; roundRect(g, W / 2 - pw / 2, my + mh - 72, pw, 48, 24); g.fill();
  g.fillStyle = C.glass; g.fillText(plate, W / 2, my + mh - 39);

  // Title and price under the mirror.
  let y = my + mh + 100;
  g.textAlign = "left"; g.fillStyle = C.glass; g.font = `600 54px ${SERIF}`;
  y = wrap(g, info.piece.title, 90, y, 640, 62, 2);
  g.fillStyle = C.tape; g.font = `600 40px ${SANS}`; g.fillText(formatPrice(info.piece.price), 90, y + 6);

  // The hangtag on its string, from the mirror's corner: the fit word.
  if (info.verdict) {
    g.strokeStyle = C.glass; g.lineWidth = 2; g.beginPath(); g.moveTo(mx + mw - 40, my + mh); g.quadraticCurveTo(mx + mw - 10, my + mh + 40, 878, my + mh + 62); g.stroke();
    g.save(); g.translate(878, my + mh + 62); g.rotate(-0.08);
    g.fillStyle = C.kraft; tagPath(g, -100, 0, 200, 150); g.fill();
    g.fillStyle = C.velvet; g.beginPath(); g.arc(0, 22, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.ink; g.textAlign = "center"; g.font = `italic 600 ${info.verdict.length > 6 ? 38 : 46}px ${SERIF}`; g.fillText(info.verdict, 0, 98);
    g.font = `600 20px ${SANS}`; g.fillText(`No. ${info.piece.serial}`, 0, 130);
    g.restore(); g.textAlign = "left";
  }

  // The tape: how the piece measures against the buyer's own garment.
  const dims = info.fit?.dims.slice(0, 4) ?? [];
  if (info.fit && dims.length) {
    y += 70;
    g.fillStyle = C.glass; g.font = `500 30px ${SANS}`; y = wrap(g, info.fit.headline, 90, y, 900, 40, 2) - 4;
    const ty = y + 8, th = 84;
    g.fillStyle = C.tape; g.fillRect(60, ty, W - 120, th);
    g.fillStyle = C.ink;
    for (let x = 64; x < W - 60; x += 12) g.fillRect(x, ty, 2, (x - 64) % 60 === 0 ? 22 : 12);
    g.font = `700 28px ${SANS}`;
    const cw = (W - 120) / dims.length;
    dims.forEach((d, i) => {
      const t = `${LABEL[d.dim]} ${d.diff > 0 ? "+" : d.diff < 0 ? "−" : "±"}${Math.abs(d.diff).toFixed(1)}`;
      g.textAlign = "center"; g.fillText(t, 60 + cw * i + cw / 2, ty + 64);
    });
    g.textAlign = "left";
    g.fillStyle = "rgba(244,241,236,0.7)"; g.font = `400 22px ${SANS}`; g.fillText("cm, this piece against my own favourite. Real fit may differ.", 90, ty + th + 40);
  }

  g.fillStyle = C.tape; g.font = `600 30px ${SANS}`; g.textAlign = "center"; g.fillText(info.link.replace(/^https?:\/\//, ""), W / 2, H - 70);
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("canvas"))), "image/jpeg", 0.9));
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
}
function tagPath(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const k = 34; g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w - k, y); g.lineTo(x + w, y + k); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.lineTo(x, y + k); g.closePath();
}
/** Draws text wrapped to a width, at most `max` lines (the last one cut with an ellipsis). Returns the next baseline. */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number, max: number) {
  const words = text.split(/\s+/); let line = ""; let n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (g.measureText(test).width > w && line) {
      if (++n === max) { g.fillText(`${line}…`, x, y); return y + lh; }
      g.fillText(line, x, y); y += lh; line = words[i];
    } else line = test;
  }
  if (line) { g.fillText(line, x, y); y += lh; }
  return y;
}

/** What a saved try-on kept from the seller's photo and what it got wrong, checked by eye. A picture
 *  can't say whether the piece fits, so the panel ends by pointing at the measurements. */
export function heldPanel(run: NonNullable<Piece["shopperRun"]>): string {
  return `<div class="held">
    <p class="held-h">Kept from the seller's photo</p>
    <ul class="held-list">${run.held.map(h => `<li class="ok">${esc(h)}</li>`).join("")}</ul>
    ${run.differs.length ? `<p class="held-h">Got wrong</p><ul class="held-list">${run.differs.map(d => `<li class="off">${esc(d)}</li>`).join("")}</ul>` : ""}
    <p class="held-note">Checked by eye against the seller's photo. Whether it fits is for the measurements, not the picture.</p>
  </div>`;
}
