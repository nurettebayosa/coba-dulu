// Fit check: compare the listed piece with a piece the buyer already owns and likes the fit of.
// Both are measured flat, the same way, so the difference says how the new piece will sit
// compared with one they know. Widths are flat (one layer): 1 cm flat is 2 cm around the body.

export type Kind = "top" | "outer" | "dress" | "bottom" | "skirt";
export type Dim = "chest" | "waist" | "hip" | "shoulder" | "sleeve" | "length" | "inseam";

export const DIMS: Record<Kind, Dim[]> = {
  top: ["chest", "shoulder", "length", "sleeve"],
  outer: ["chest", "shoulder", "length", "sleeve"],
  dress: ["chest", "waist", "length"],
  bottom: ["waist", "hip", "inseam"],
  skirt: ["waist", "hip", "length"],
};

const WIDTH: Dim[] = ["chest", "waist", "hip", "shoulder"];

/** How each dimension is measured on a flat garment, shown next to the tap tool. */
export const HOW: Record<Dim, string> = {
  chest: "Armpit to armpit, straight across",
  waist: "Straight across the waistband or the narrowest point",
  hip: "Straight across the widest point below the waist",
  shoulder: "Shoulder seam to shoulder seam",
  sleeve: "Shoulder seam to the end of the cuff",
  length: "Top of the shoulder (or waistband) straight down to the hem",
  inseam: "Crotch seam down the inside of the leg to the hem",
};

export type Measure = { cm: number; err?: number };
export type Sizes = Partial<Record<Dim, Measure>>;

export type Feel = "same" | "roomier" | "much-roomier" | "snugger" | "much-snugger" | "longer" | "much-longer" | "shorter" | "much-shorter" | "unclear";

export type DimResult = { dim: Dim; listing: number; mine: number; diff: number; feel: Feel; note: string };
export type Verdict = "fits" | "fits-roomy" | "fits-snug" | "check" | "too-small" | "too-big";
export type FitResult = { verdict: Verdict; headline: string; dims: DimResult[]; missing: Dim[] };

const round = (n: number) => Math.round(n * 10) / 10;

/** Thresholds in cm. Stretch fabric forgives a snugger width by 2 cm flat. */
function feelOf(dim: Dim, diff: number, err: number, stretch: boolean): Feel {
  const width = WIDTH.includes(dim);
  const base = width ? 1.5 : 2;
  const same = Math.max(base, err);
  const big = width ? 4 : 5;
  if (Math.abs(diff) <= same) return "same";
  // Past the error bar but not by much, with a shaky measurement: say so instead of guessing.
  if (Math.abs(diff) <= err * 1.5 && err > base) return "unclear";
  if (width) {
    if (diff > 0) return diff > big ? "much-roomier" : "roomier";
    const give = stretch ? 2 : 0;
    if (-diff <= same + give) return "same";
    return -diff > big + give ? "much-snugger" : "snugger";
  }
  if (diff > 0) return diff > big ? "much-longer" : "longer";
  return -diff > big ? "much-shorter" : "shorter";
}

const LABEL: Record<Dim, string> = { chest: "Chest", waist: "Waist", hip: "Hips", shoulder: "Shoulders", sleeve: "Sleeves", length: "Length", inseam: "Inseam" };

function noteOf(d: Dim, f: Feel, diff: number): string {
  const a = Math.abs(round(diff));
  const around = WIDTH.includes(d) && d !== "shoulder" ? ` (${round(a * 2)} cm around you)` : "";
  switch (f) {
    case "same": return `${LABEL[d]}: about the same as yours`;
    case "unclear": return `${LABEL[d]}: too close to call from these photos`;
    case "roomier": return `${LABEL[d]}: ${a} cm wider${around}, a little roomier`;
    case "much-roomier": return `${LABEL[d]}: ${a} cm wider${around}, much looser than yours`;
    case "snugger": return `${LABEL[d]}: ${a} cm narrower${around}, a little snugger`;
    case "much-snugger": return `${LABEL[d]}: ${a} cm narrower${around}, likely too tight`;
    case "longer": return `${LABEL[d]}: ${a} cm longer`;
    case "much-longer": return `${LABEL[d]}: ${a} cm longer, noticeably`;
    case "shorter": return `${LABEL[d]}: ${a} cm shorter`;
    case "much-shorter": return `${LABEL[d]}: ${a} cm shorter, noticeably`;
  }
}

export function compareFit(kind: Kind, listing: Sizes, mine: Sizes, opts: { stretch?: boolean } = {}): FitResult {
  const dims: DimResult[] = [];
  const missing: Dim[] = [];
  for (const d of DIMS[kind]) {
    const l = listing[d], m = mine[d];
    if (!l || !m) { missing.push(d); continue; }
    const diff = l.cm - m.cm;
    const err = Math.hypot(l.err ?? 0, m.err ?? 0);
    const feel = feelOf(d, diff, err, !!opts.stretch);
    dims.push({ dim: d, listing: round(l.cm), mine: round(m.cm), diff: round(diff), feel, note: noteOf(d, feel, diff) });
  }
  const v = verdictOf(dims);
  // A width verdict alone hides a jacket that ends 5 cm higher: name length changes of 4 cm or more too.
  const long = dims.filter(d => /shorter|longer/.test(d.feel) && Math.abs(d.diff) >= 4);
  if (long.length && v.verdict !== "check") {
    v.headline += `, but ${long.map(d => `${Math.abs(d.diff)} cm ${d.feel.endsWith("shorter") ? "shorter" : "longer"} in the ${LABEL[d.dim].toLowerCase()}`).join(" and ")}`;
  }
  return { ...v, dims, missing };
}

function verdictOf(dims: DimResult[]): { verdict: Verdict; headline: string } {
  if (dims.length === 0) return { verdict: "check", headline: "Add at least one measurement to compare" };
  const has = (...f: Feel[]) => dims.some(d => f.includes(d.feel));
  const widths = dims.filter(d => WIDTH.includes(d.dim));
  if (widths.some(d => d.feel === "much-snugger")) return { verdict: "too-small", headline: "Probably too small for you" };
  if (widths.length && widths.every(d => d.feel === "much-roomier")) return { verdict: "too-big", headline: "Probably much bigger than you like" };
  if (has("unclear")) return { verdict: "check", headline: "Close, but ask the seller to re-measure" };
  if (dims.every(d => d.feel === "same")) return { verdict: "fits", headline: "Fits like the piece you love" };
  if (has("snugger") && !has("roomier", "much-roomier")) return { verdict: "fits-snug", headline: "Should fit, a little snugger than yours" };
  if (has("roomier", "much-roomier") && !has("snugger")) return { verdict: "fits-roomy", headline: "Should fit, a little roomier than yours" };
  return { verdict: "check", headline: "Fits in places: check the details below" };
}
