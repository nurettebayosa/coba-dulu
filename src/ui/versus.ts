import { compareFit, type FitResult } from "../lib/fit.ts";
import { mySizes, type Piece } from "../pieces.ts";
import { isKept, toggleKept } from "../wardrobe.ts";
import { toast } from "../util.ts";
import { LABEL } from "./marks.ts";

export const VERDICT: Record<FitResult["verdict"], string> = { fits: "Fits", "fits-roomy": "Roomy fit", "fits-snug": "Snug fit", check: "Check", "too-small": "Too small", "too-big": "Too big" };
export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(1)}`;

/** One line of fit: against the buyer's saved garment when there is one, else the piece's first size. */
export function vsYours(p: Pick<Piece, "kind" | "sizes" | "stretch">): string {
  const r = compareFit(p.kind, p.sizes, mySizes(p.kind), { stretch: p.stretch });
  const d = [...r.dims].sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
  if (d) return `<b>${VERDICT[r.verdict]}</b> · ${LABEL[d.dim].toLowerCase()} ${signed(d.diff)} cm vs yours`;
  const first = p.sizes.chest ? "chest" : "waist";
  return `${LABEL[first]} ${p.sizes[first]?.cm.toFixed(0) ?? "?"} cm`;
}

export const keepButton = (id: string) => `<button class="btn ghost keep" type="button" aria-pressed="${isKept(id)}"></button>`;
export function attachKeep(root: ParentNode, piece: Piece) {
  const b = root.querySelector<HTMLButtonElement>(".keep")!;
  b.addEventListener("click", () => {
    try {
      const on = toggleKept(piece);
      b.setAttribute("aria-pressed", String(on));
      toast(on ? "Kept in your wardrobe, on this device" : "Taken out of your wardrobe");
    } catch { toast("This browser won't let us save. Check private mode or free space."); }
  });
}
