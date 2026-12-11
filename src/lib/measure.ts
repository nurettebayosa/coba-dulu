// Measure a garment lying flat from one phone photo.
// A sheet of paper on the same surface is the ruler: its four corners give a homography
// from photo pixels to millimetres on the table, so a slanted photo still measures true.
// Indonesian homes and offices often have F4 (Folio, 215 x 330 mm) rather than A4, so both count.

export type Pt = { x: number; y: number };
export type Mat3 = number[]; // row-major, 9 entries

export const PAPERS = {
  a4: { short: 210, long: 297, name: "A4" },
  f4: { short: 215, long: 330, name: "F4 (Folio)" },
} as const;
export type Paper = keyof typeof PAPERS;
export const A4_MM = PAPERS.a4;

/** Solves the 8 unknowns of a homography that maps src[i] onto dst[i] (four pairs). */
export function homography(src: Pt[], dst: Pt[]): Mat3 {
  if (src.length !== 4 || dst.length !== 4) throw new Error("need four point pairs");
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  const h = solve(A);
  return [...h, 1];
}

/** Gaussian elimination with partial pivoting on an augmented n×(n+1) matrix. */
function solve(M: number[][]): number[] {
  const n = M.length;
  const A = M.map(r => r.slice());
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) throw new Error("degenerate corners");
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  return A.map((r, i) => r[n] / r[i]);
}

export function apply(H: Mat3, p: Pt): Pt {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  return { x: (H[0] * p.x + H[1] * p.y + H[2]) / w, y: (H[3] * p.x + H[4] * p.y + H[5]) / w };
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/**
 * Puts four tapped corners in order around the sheet (clockwise on screen, starting top-left),
 * whatever order the person tapped them in. Throws if they don't form a convex quadrilateral.
 */
export function orderCorners(pts: Pt[]): Pt[] {
  if (pts.length !== 4) throw new Error("tap all four corners of the paper");
  const c = { x: pts.reduce((s, p) => s + p.x, 0) / 4, y: pts.reduce((s, p) => s + p.y, 0) / 4 };
  const sorted = pts.slice().sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
  // atan2 with y pointing down sorts clockwise on screen; start from the corner nearest the top-left.
  let start = 0;
  sorted.forEach((p, i) => { if (p.x + p.y < sorted[start].x + sorted[start].y) start = i; });
  const q = [...sorted.slice(start), ...sorted.slice(0, start)];
  const signs = q.map((_, i) => Math.sign(cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4])));
  if (signs.some(s => s === 0 || s !== signs[0])) throw new Error("those four points don't outline the paper");
  return q;
}

export type Ruler = {
  H: Mat3;
  corners: Pt[];
  /** Paper edge length in photo pixels on its shortest side: below ~120 px the taps are too coarse. */
  minEdgePx: number;
  /** How far the paper's photo shape is from a flat-on view: 0 = straight overhead. */
  tilt: number;
  paper: Paper;
  /** Set when the photo is near-overhead and its shape fits the other paper size better. */
  looksLike?: Paper;
};

/** Builds a ruler from the four tapped corners of an A4 sheet, portrait or landscape. */
export function rulerFromA4(tapped: Pt[]): Ruler {
  return rulerFromPaper(tapped, "a4");
}

/** Builds a ruler from the four tapped corners of an A4 or F4 sheet, portrait or landscape. */
export function rulerFromPaper(tapped: Pt[], paper: Paper): Ruler {
  const P = PAPERS[paper];
  const q = orderCorners(tapped);
  const top = dist(q[0], q[1]), right = dist(q[1], q[2]), bottom = dist(q[2], q[3]), left = dist(q[3], q[0]);
  const landscape = top + bottom > left + right;
  const w = landscape ? P.long : P.short, h = landscape ? P.short : P.long;
  const H = homography(q, [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]);
  const ratio = (top + bottom) / (left + right);
  const expected = w / h;
  const tilt = Math.max(Math.abs(top - bottom) / Math.max(top, bottom), Math.abs(left - right) / Math.max(left, right), Math.abs(ratio / expected - 1));
  // Near overhead, the sides' ratio tells A4 (1.41) from F4 (1.53): flag a likely mix-up.
  let looksLike: Paper | undefined;
  const parallel = Math.max(Math.abs(top - bottom) / Math.max(top, bottom), Math.abs(left - right) / Math.max(left, right));
  if (parallel < 0.04) {
    const seen = landscape ? ratio : 1 / ratio;
    const off = (k: Paper) => Math.abs(seen - PAPERS[k].long / PAPERS[k].short);
    const other: Paper = paper === "a4" ? "f4" : "a4";
    if (off(other) < off(paper) * 0.5) looksLike = other;
  }
  return { H, corners: q, minEdgePx: Math.min(top, right, bottom, left), tilt, paper, ...(looksLike ? { looksLike } : {}) };
}

/** Distance in centimetres on the table between two points tapped on the photo. */
export function measureCm(r: Ruler, a: Pt, b: Pt): number {
  return dist(apply(r.H, a), apply(r.H, b)) / 10;
}

export type RulerCheck = { ok: boolean; problems: string[] };

/** Plain checks that decide whether a measurement can be trusted, in words a seller understands. */
export function checkRuler(r: Ruler, imageLongSidePx: number): RulerCheck {
  const problems: string[] = [];
  if (r.minEdgePx < imageLongSidePx * 0.08) problems.push("The paper is very small in the photo. Step closer or use a bigger photo.");
  if (r.tilt > 0.45) problems.push("The photo is taken at a steep angle. Hold the phone more directly above the garment.");
  return { ok: problems.length === 0, problems };
}

/**
 * Rough error bar for one measurement, in cm: one tap is about ±1.5 % of the paper's short edge
 * in pixels off, and that error grows with how far the line reaches beyond the paper.
 */
export function errorCm(r: Ruler, a: Pt, b: Pt): number {
  const tapPx = Math.max(2, r.minEdgePx * 0.015);
  const mmPerPx = PAPERS[r.paper].short / r.minEdgePx;
  const reach = measureCm(r, a, b) * 10 / PAPERS[r.paper].long;
  return Math.round(((2 * tapPx * mmPerPx) / 10) * Math.max(1, Math.sqrt(reach)) * 10) / 10;
}
