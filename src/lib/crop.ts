// The garment photo sent for a try-on: the seller's listing photo cut down to the garment.
// The measuring taps already say where the garment is (its seams, hem and cuffs), so the crop
// is their bounding box with a margin, trimmed back so the sheet of paper stays out. The paper
// and props beside the garment would otherwise be in the image the try-on engine has to read.

import type { Pt } from "./measure.ts";

export type Rect = { x: number; y: number; w: number; h: number };

export function garmentCrop(points: Pt[], paper: Pt[], imgW: number, imgH: number, margin = 0.12): Rect | null {
  if (points.length < 2) return null;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // Taps sit on seams and edges; the garment spreads a little past them.
  const m = margin * Math.max(x1 - x0, y1 - y0);
  const g = { x0, x1, y0, y1 };
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(imgW, x1 + m); y1 = Math.min(imgH, y1 + m);

  if (paper.length === 4) {
    const px0 = Math.min(...paper.map(p => p.x)), px1 = Math.max(...paper.map(p => p.x));
    const py0 = Math.min(...paper.map(p => p.y)), py1 = Math.max(...paper.map(p => p.y));
    const overlaps = px0 < x1 && px1 > x0 && py0 < y1 && py1 > y0;
    if (overlaps) {
      // Cut the side that removes the paper while keeping every garment tap inside; prefer the smallest loss.
      const cuts = [
        { side: "left", at: px1, ok: px1 <= g.x0, loss: px1 - x0 },
        { side: "right", at: px0, ok: px0 >= g.x1, loss: x1 - px0 },
        { side: "top", at: py1, ok: py1 <= g.y0, loss: py1 - y0 },
        { side: "bottom", at: py0, ok: py0 >= g.y1, loss: y1 - py0 },
      ].filter(c => c.ok).sort((a, b) => a.loss - b.loss);
      const c = cuts[0];
      // A few pixels past the paper's edge, so its anti-aliased border doesn't show; never past a tap.
      const pad = 0.006 * Math.max(imgW, imgH);
      if (c?.side === "left") x0 = Math.min(c.at + pad, g.x0);
      else if (c?.side === "right") x1 = Math.max(c.at - pad, g.x1);
      else if (c?.side === "top") y0 = Math.min(c.at + pad, g.y0);
      else if (c?.side === "bottom") y1 = Math.max(c.at - pad, g.y1);
    }
  }
  const r = { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
  return r.w > 32 && r.h > 32 ? r : null;
}
