// Tap-to-measure on a photo of a garment lying flat beside a sheet of A4 or F4 paper.
// Step 1: tap the paper's four corners. Then two taps per measurement. Any point can be dragged
// to adjust it; a loupe above the finger shows exactly where the point lands.

import { rulerFromPaper, measureCm, errorCm, checkRuler, PAPERS, type Paper, type Pt, type Ruler } from "../lib/measure.ts";
import { DIMS, HOW, type Dim, type Kind, type Sizes } from "../lib/fit.ts";

const LABEL: Record<Dim, string> = { chest: "Chest", waist: "Waist", hip: "Hips", shoulder: "Shoulders", sleeve: "Sleeve", length: "Length", inseam: "Inseam" };

type Opts = { host: HTMLElement; image: HTMLImageElement; kind: Kind; onChange?: (sizes: Sizes, ready: boolean, paper: Paper, where?: { garment: Pt[]; paper: Pt[]; width: number; height: number; lines: Partial<Record<Dim, [Pt, Pt]>> }) => void };
const PAPER_KEY = "cobadulu.paper";

export function measureTool({ host, image, kind, onChange }: Opts) {
  const dims = DIMS[kind];
  const paper: Pt[] = [];
  const lines: Partial<Record<Dim, Pt[]>> = {};
  let ruler: Ruler | null = null;
  let problems: string[] = [];
  let paperKind: Paper = localStorage.getItem(PAPER_KEY) === "f4" ? "f4" : "a4";

  host.innerHTML = `
    <div class="field section-gap"><span class="legend" id="mt-paper-l">Your paper</span>
      <div class="seg two" role="group" aria-labelledby="mt-paper-l">${(Object.keys(PAPERS) as Paper[]).map(p => `<button type="button" data-paper="${p}" aria-pressed="${p === paperKind}">${PAPERS[p].name}</button>`).join("")}</div></div>
    <div class="tool"><canvas aria-label="Photo of the garment. Tap to place measuring points."></canvas><div class="loupe"><canvas width="224" height="224"></canvas></div></div>
    <p class="how" id="mt-say" aria-live="polite"></p>
    <ol class="steps" id="mt-steps"></ol>
    <div class="actions two"><button class="btn ghost small" id="mt-undo" type="button">Undo last point</button><button class="btn ghost small" id="mt-reset" type="button">Start again</button></div>`;
  const cv = host.querySelector<HTMLCanvasElement>(".tool > canvas")!;
  const loupe = host.querySelector<HTMLDivElement>(".loupe")!;
  const lcv = loupe.querySelector("canvas")!;
  const say = host.querySelector<HTMLElement>("#mt-say")!;
  const stepsEl = host.querySelector<HTMLOListElement>("#mt-steps")!;
  const ctx = cv.getContext("2d")!, lctx = lcv.getContext("2d")!;
  const W = image.naturalWidth, H = image.naturalHeight;
  cv.width = Math.min(W, 1600); cv.height = Math.round(cv.width * H / W);
  const k = cv.width / W; // canvas px per image px
  host.querySelectorAll<HTMLButtonElement>("[data-paper]").forEach(b => b.addEventListener("click", () => {
    paperKind = b.dataset.paper as Paper; localStorage.setItem(PAPER_KEY, paperKind);
    host.querySelectorAll("[data-paper]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    render();
  }));

  const current = (): { what: "paper" } | { what: "dim"; dim: Dim } | { what: "done" } => {
    if (paper.length < 4) return { what: "paper" };
    for (const d of dims) if ((lines[d]?.length ?? 0) < 2) return { what: "dim", dim: d };
    return { what: "done" };
  };

  function sizes(): Sizes {
    const out: Sizes = {};
    if (!ruler) return out;
    for (const d of dims) {
      const l = lines[d];
      if (l?.length === 2) out[d] = { cm: Math.round(measureCm(ruler, l[0], l[1]) * 10) / 10, err: errorCm(ruler, l[0], l[1]) };
    }
    return out;
  }

  function rebuildRuler() {
    ruler = null; problems = [];
    if (paper.length === 4) {
      try { ruler = rulerFromPaper(paper, paperKind); problems = checkRuler(ruler, Math.max(W, H)).problems; }
      catch (e) { problems = [(e as Error).message.replace(/^./, c => c.toUpperCase()) + ". Drag the corners onto the paper."]; }
    }
  }

  function draw() {
    ctx.drawImage(image, 0, 0, cv.width, cv.height);
    const lw = Math.max(2, cv.width / 400), r = Math.max(7, cv.width / 90);
    ctx.lineWidth = lw; ctx.font = `600 ${Math.round(cv.width / 32)}px "Hanken Grotesk Variable", system-ui, sans-serif`;
    if (paper.length) {
      ctx.beginPath();
      paper.forEach((p, i) => (i ? ctx.lineTo(p.x * k, p.y * k) : ctx.moveTo(p.x * k, p.y * k)));
      if (paper.length === 4) ctx.closePath();
      ctx.strokeStyle = "#fffdf9"; ctx.setLineDash([lw * 3, lw * 2]); ctx.stroke(); ctx.setLineDash([]);
      if (paper.length === 4) { ctx.fillStyle = "rgba(255,253,249,.22)"; ctx.fill(); }
    }
    for (const p of paper) dot(p, "#3a1d38", r);
    const s = sizes();
    const pending: { t: string; a: Pt; b: Pt }[] = [];
    for (const d of dims) {
      const l = lines[d]; if (!l?.length) continue;
      if (l.length === 2) {
        ctx.beginPath(); ctx.moveTo(l[0].x * k, l[0].y * k); ctx.lineTo(l[1].x * k, l[1].y * k);
        // A tailor's tape: a dark edge, the yellow tape, then its cm ticks.
        ctx.lineWidth = lw * 4.4; ctx.strokeStyle = "rgba(26,20,24,.55)"; ctx.stroke();
        ctx.lineWidth = lw * 3.6; ctx.strokeStyle = "#f2c230"; ctx.stroke();
        ctx.lineWidth = lw * 1.6; ctx.strokeStyle = "#1a1418"; ctx.setLineDash([lw * 0.5, lw * 1.6]); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = lw;
        const m = s[d];
        if (m) pending.push({ t: `${m.cm.toFixed(1)} cm`, a: l[0], b: l[1] });
      }
      for (const p of l) dot(p, "#1a1418", r);
    }
    // Labels last, on top. Each slides along its own line until it clears the ones already placed.
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    for (const q of pending) {
      const box = (f: number) => {
        const x = (q.a.x + (q.b.x - q.a.x) * f) * k, y = (q.a.y + (q.b.y - q.a.y) * f) * k;
        const { w, h, pad } = labelSize(q.t);
        return { x, y, r: { x0: x - w / 2, y0: y - h - pad, x1: x + w / 2, y1: y - pad } };
      };
      const gap = cv.width / 80;
      const clear = (r: { x0: number; y0: number; x1: number; y1: number }) => placed.every(o => r.x1 + gap < o.x0 || r.x0 > o.x1 + gap || r.y1 + gap < o.y0 || r.y0 > o.y1 + gap);
      const pick = [0.5, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85].map(box).find(c => clear(c.r)) ?? box(0.5);
      placed.push(pick.r); label(q.t, pick.x, pick.y);
    }
  }
  function labelSize(t: string) {
    const pad = cv.width / 120;
    return { pad, w: ctx.measureText(t).width + pad * 2, h: cv.width / 22 };
  }
  function dot(p: Pt, c: string, r: number) {
    ctx.beginPath(); ctx.arc(p.x * k, p.y * k, r, 0, Math.PI * 2); ctx.fillStyle = "#f2c230"; ctx.fill();
    ctx.beginPath(); ctx.arc(p.x * k, p.y * k, r * 0.55, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
  }
  function label(t: string, x: number, y: number) {
    const { pad, w, h } = labelSize(t);
    ctx.fillStyle = "#f2c230"; ctx.fillRect(x - w / 2, y - h - pad, w, h);
    ctx.fillStyle = "#1a1418"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(t, x, y - h / 2 - pad);
  }

  function render() {
    rebuildRuler(); draw();
    const c = current(), s = sizes();
    say.textContent = problems.length ? problems.join(" ")
      : ruler?.looksLike ? `This sheet looks like ${PAPERS[ruler.looksLike].name} paper. If it is, choose it above so the sizes come out right.`
      : c.what === "paper" ? `Tap the ${["first", "second", "third", "fourth"][paper.length]} corner of the paper.`
      : c.what === "dim" ? `${LABEL[c.dim]}: ${HOW[c.dim].toLowerCase()}. Tap ${(lines[c.dim]?.length ?? 0) ? "the other end" : "one end"}.`
      : "All measured. Drag any point to adjust it.";
    const items = [`<li class="${paper.length === 4 ? "done" : ""}" ${c.what === "paper" ? 'aria-current="step"' : ""}><span class="label">${PAPERS[paperKind].name} paper corners</span><span class="val">${paper.length}/4</span></li>`];
    for (const d of dims) {
      const m = s[d], on = c.what === "dim" && c.dim === d;
      items.push(`<li class="${m ? "done" : ""}" ${on ? 'aria-current="step"' : ""}><span class="label">${LABEL[d]}</span><span class="val">${m ? `${m.cm.toFixed(1)} <span class="pm">±${m.err}</span> cm` : "–"}</span></li>`);
    }
    stepsEl.innerHTML = items.join("");
    onChange?.(s, c.what === "done" && problems.length === 0, paperKind, { garment: dims.flatMap(d => lines[d] ?? []).map(p => ({ ...p })), paper: paper.map(p => ({ ...p })), width: W, height: H, lines: Object.fromEntries(dims.filter(d => lines[d]?.length === 2).map(d => [d, [{ ...lines[d]![0] }, { ...lines[d]![1] }]])) });
  }

  // ---- pointer handling: place on release, drag existing points, loupe while touching ----
  const toImg = (e: PointerEvent): Pt => {
    const b = cv.getBoundingClientRect();
    return { x: ((e.clientX - b.left) / b.width) * W, y: ((e.clientY - b.top) / b.height) * H };
  };
  let dragging: Pt | null = null, pending: Pt | null = null;
  const all = () => [...paper, ...dims.flatMap(d => lines[d] ?? [])];
  const near = (p: Pt) => {
    const b = cv.getBoundingClientRect(), tol = (24 / b.width) * W;
    return all().find(q => Math.hypot(q.x - p.x, q.y - p.y) < tol) ?? null;
  };
  function showLoupe(e: PointerEvent, p: Pt) {
    const b = cv.getBoundingClientRect(), hb = host.querySelector(".tool")!.getBoundingClientRect();
    loupe.style.display = "block";
    loupe.style.left = `${Math.min(Math.max(e.clientX - hb.left - 56, 0), hb.width - 112)}px`;
    loupe.style.top = `${Math.max(e.clientY - hb.top - 140, 0)}px`;
    const zoom = 2.5, src = (112 / zoom) * (W / b.width);
    lctx.clearRect(0, 0, 224, 224);
    lctx.drawImage(cv, (p.x - src / 2) * k, (p.y - src / 2) * k, src * k, src * k, 0, 0, 224, 224);
    lctx.strokeStyle = "#f2c230"; lctx.lineWidth = 2;
    lctx.beginPath(); lctx.moveTo(112, 92); lctx.lineTo(112, 132); lctx.moveTo(92, 112); lctx.lineTo(132, 112); lctx.stroke();
  }
  // A tap on an existing point (no drag) places a new point snapped to it: the sleeve starts
  // where the shoulder measurement ended, so the same seam point is often needed twice.
  // On a phone photo, points a finger-width apart (a shoulder seam and an armpit) are common: a tap
  // further than SNAP px from an existing point is a new point where the finger was, not that point.
  const SNAP = 12;
  let downAt = { x: 0, y: 0 }, downImg: Pt = { x: 0, y: 0 }, moved = false;
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId);
    downAt = { x: e.clientX, y: e.clientY }; moved = false;
    const p = toImg(e); downImg = { ...p }; dragging = near(p);
    if (!dragging && current().what !== "done") pending = p;
    showLoupe(e, p);
  });
  cv.addEventListener("pointermove", e => {
    if (!dragging && !pending) return;
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 4) moved = true;
    if (dragging && !moved) return;
    const p = toImg(e);
    if (dragging) { dragging.x = p.x; dragging.y = p.y; render(); }
    else if (pending) { pending.x = p.x; pending.y = p.y; }
    showLoupe(e, p);
  });
  const end = () => {
    loupe.style.display = "none";
    const c0 = current();
    if (dragging && !moved) {
      const off = (Math.hypot(dragging.x - downImg.x, dragging.y - downImg.y) / W) * cv.getBoundingClientRect().width;
      if (off > SNAP && c0.what !== "done") pending = { ...downImg };
      else if (c0.what === "dim" && !(lines[c0.dim] ?? []).includes(dragging)) pending = { x: dragging.x, y: dragging.y };
    }
    if (pending) {
      const c = current();
      if (c.what === "paper") paper.push(pending);
      else if (c.what === "dim") (lines[c.dim] ??= []).push(pending);
      pending = null; render();
    }
    dragging = null;
  };
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", () => { pending = null; dragging = null; loupe.style.display = "none"; });

  host.querySelector("#mt-undo")!.addEventListener("click", () => {
    for (let i = dims.length - 1; i >= 0; i--) { const l = lines[dims[i]]; if (l?.length) { l.pop(); return render(); } }
    paper.pop(); render();
  });
  host.querySelector("#mt-reset")!.addEventListener("click", () => { paper.length = 0; for (const d of dims) delete lines[d]; render(); });

  render();
  return { sizes };
}
