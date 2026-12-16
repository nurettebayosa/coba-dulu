// Tailor's tape laid over a garment photo along each size that was taken: a yellow tape with its cm ticks.
// Shared by the listing page and the home page's demo. Coordinates are percentages of the photo.

import type { Dim } from "../lib/fit.ts";
import type { Piece } from "../pieces.ts";

export const LABEL: Record<Dim, string> = { chest: "Chest", waist: "Waist", hip: "Hips", shoulder: "Shoulders", sleeve: "Sleeve", length: "Length", inseam: "Inseam" };

/** Markup for the lines, end dots and labels; empty when the piece has no marks. */
export function marksLayer(piece: Piece): string {
  const m = piece.marks;
  if (!m) return "";
  const ds = (Object.keys(m) as Dim[]).filter(d => piece.sizes[d]);
  if (!ds.length) return "";
  const lines = ds.map((d, i) => { const [x1, y1, x2, y2] = m[d]!; const p = `${x1} ${y1} ${x2} ${y2}`;
    return `<g data-dim="${d}" style="--i:${i}"><line class="tape" data-p="${p}" /><line class="ticks" data-p="${p}" /></g>`; }).join("");
  const ends = ds.map(d => { const [x1, y1, x2, y2] = m[d]!; return `<i data-dim="${d}" style="left:${x1}%;top:${y1}%"></i><i data-dim="${d}" style="left:${x2}%;top:${y2}%"></i>`; }).join("");
  const tags = ds.map(d => { const [x1, y1, x2, y2] = m[d]!; const mx = (x1 + x2) / 2;
    // Near an edge the label reads inward, so it stays on the photo and clear of the hangtag.
    const side = mx > 62 ? " class=\"in-l\"" : mx < 38 ? " class=\"in-r\"" : "";
    return `<b data-dim="${d}"${side} style="left:${mx}%;top:${(y1 + y2) / 2}%">${LABEL[d]} ${piece.sizes[d]!.cm.toFixed(1)} cm</b>`; }).join("");
  return `<svg class="marks" aria-hidden="true">${lines}</svg><div class="ends" aria-hidden="true">${ends}${tags}</div>`;
}

/** Lays the tapes out in the photo's own proportions once it has loaded (strokes keep their width), then
 *  starts the draw-in. Returns a function that lights one size (or none). */
export function attachMarks(marked: HTMLElement): (d: string | null) => void {
  const img = marked.querySelector("img"), svg = marked.querySelector<SVGSVGElement>("svg.marks");
  const show = (d: string | null) => { marked.dataset.on = d ?? ""; };
  if (!img || !svg) return show;
  const place = () => {
    const h = 1000 * img.naturalHeight / img.naturalWidth;
    svg.setAttribute("viewBox", `0 0 1000 ${h}`);
    svg.querySelectorAll<SVGLineElement>("line").forEach(l => {
      const [x1, y1, x2, y2] = l.dataset.p!.split(" ").map(Number);
      l.setAttribute("x1", String(x1 * 10)); l.setAttribute("y1", String(y1 * h / 100));
      l.setAttribute("x2", String(x2 * 10)); l.setAttribute("y2", String(y2 * h / 100));
      l.style.setProperty("--len", String(Math.ceil(l.getTotalLength())));
    });
    marked.classList.add("ready");
  };
  if (img.complete && img.naturalWidth) place(); else img.addEventListener("load", place, { once: true });
  return show;
}
