// The try-on result as a nota: the buyer's own photo and the try-on behind one slider, and a picture of
// the nota (try-on, piece, fit stamp, time) the buyer can send to the seller or a friend in one tap.

import type { FitResult } from "../lib/fit.ts";
import { formatPrice, type Piece } from "../pieces.ts";
import { esc } from "../util.ts";

/** Before/after slider. Falls back to side by side when the two pictures aren't framed alike. */
export function reveal(host: HTMLElement, beforeUrl: string, afterUrl: string, alt: string) {
  host.innerHTML = `<div class="reveal" style="--pos:50%">
      <img class="after" src="${esc(afterUrl)}" alt="${esc(alt)}" />
      <img class="before" src="${esc(beforeUrl)}" alt="Your photo, before the try-on" />
      <span class="tag t-before" aria-hidden="true">Your photo</span><span class="tag t-after" aria-hidden="true">Try-on</span>
      <span class="grip" aria-hidden="true"></span>
      <input type="range" min="0" max="100" value="50" aria-label="Slide between your photo and the try-on" />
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
    // One short sweep shows it's a slider, then rests in the middle. Skipped for reduced motion.
    if (!box.classList.contains("side") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t0 = performance.now(), ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
      const frame = (now: number) => {
        const t = Math.min(1, (now - t0) / 1600);
        set(50 + 30 * Math.sin(ease(t) * Math.PI * 2)); // 50 → 80 → 20 → 50
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  }).catch(() => box.classList.add("side"));
}

type NotaInfo = { piece: Piece; fit: FitResult | null; stamp: string | null; seconds: number; link: string };

/** Draws the nota as a 1080-wide JPEG: the try-on, the piece, the fit, the time and the AI label. */
export async function notaImage(tryon: Blob, info: NotaInfo): Promise<Blob> {
  await document.fonts.ready;
  const pic = await createImageBitmap(tryon);
  const W = 1080, pad = 56, picW = W - pad * 2, picH = Math.round(picW * pic.height / pic.width);
  const lines = info.fit?.dims.slice(0, 4) ?? [];
  const H = pad + 70 + picH + 40 + 64 + 44 + (info.fit ? 60 + lines.length * 46 : 0) + 120 + pad;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const sans = '"Encode Sans Variable", "Encode Sans", system-ui, sans-serif', mono = '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace';
  g.fillStyle = "#f3e39a"; g.fillRect(0, 0, W, H);                              // canary book cover
  g.fillStyle = "#fbfaf5"; g.fillRect(24, 24, W - 48, H - 48);                   // the white original
  g.fillStyle = "#f3e39a"; for (let x = 30; x < W - 30; x += 24) { g.beginPath(); g.arc(x, 24, 6, 0, Math.PI); g.fill(); } // perforation
  let y = pad + 30;
  g.fillStyle = "#1b1b1f"; g.font = `800 44px ${sans}`; g.fillText("Coba Dulu", pad, y + 14);
  g.font = `500 26px ${mono}`; g.fillStyle = "#5c5646"; g.textAlign = "right"; g.fillText(`No. ${info.piece.serial}`, W - pad, y + 10); g.textAlign = "left";
  y += 40;
  g.drawImage(pic, pad, y, picW, picH);
  g.fillStyle = "rgba(27,27,31,0.72)"; g.fillRect(pad, y + picH - 44, picW, 44);
  g.fillStyle = "#fbfaf5"; g.font = `500 22px ${sans}`; g.fillText(`AI-generated try-on by Clothsy AI, made in ${info.seconds.toFixed(1)} s. Real fit may differ.`, pad + 16, y + picH - 15);
  y += picH + 64;
  g.fillStyle = "#1b1b1f"; g.font = `750 46px ${sans}`; g.fillText(info.piece.title.slice(0, 40), pad, y);
  y += 48; g.font = `600 30px ${mono}`; g.fillText(formatPrice(info.piece.price), pad, y);
  if (info.stamp) {
    g.save(); g.translate(W - pad - 150, y - 40); g.rotate(-0.07);
    g.strokeStyle = "#2b3990"; g.lineWidth = 5; g.strokeRect(-130, -38, 260, 76);
    g.fillStyle = "#2b3990"; g.font = `800 40px ${sans}`; g.textAlign = "center"; g.fillText(info.stamp.toUpperCase(), 0, 14); g.restore(); g.textAlign = "left";
  }
  if (info.fit) {
    y += 56; g.fillStyle = "#1b1b1f"; g.font = `600 30px ${sans}`; g.fillText(info.fit.headline.slice(0, 60), pad, y);
    for (const d of lines) {
      y += 46; g.font = `400 26px ${sans}`; g.fillStyle = "#5c5646"; g.fillText(d.note.slice(0, 64), pad, y);
    }
  }
  y += 70; g.strokeStyle = "rgba(27,27,31,0.25)"; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(pad, y - 40); g.lineTo(W - pad, y - 40); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#2b3990"; g.font = `500 26px ${mono}`; g.fillText(info.link.replace(/^https?:\/\//, ""), pad, y);
  // The height above is a generous estimate: cut the card to what was drawn and close the canary edge.
  const out = document.createElement("canvas"); out.width = W; out.height = Math.min(H, y + pad + 24);
  const o = out.getContext("2d")!;
  o.drawImage(c, 0, 0);
  o.fillStyle = "#f3e39a"; o.fillRect(0, out.height - 24, W, 24);
  return new Promise((res, rej) => out.toBlob(b => (b ? res(b) : rej(new Error("canvas"))), "image/jpeg", 0.9));
}
