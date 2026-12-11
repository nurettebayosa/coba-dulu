// Photo coach: checks the buyer's photo in the browser before a try-on credit is spent.
// Clothsy asks for "one adult, ideally full-length and facing the camera"; a photo that misses
// that either gets rejected (PERSON_PHOTO_REJECTED) or comes back as a worse try-on.
// Landmarks follow MediaPipe Pose (33 points, x/y normalised 0..1, visibility 0..1).

import type { Kind } from "./fit.ts";

export type Landmark = { x: number; y: number; z?: number; visibility?: number };
export type Issue = { id: string; level: "stop" | "tip"; text: string };
export type PhotoFacts = { width: number; height: number; luma: number; poses: Landmark[][] };

export const L = { nose: 0, lShoulder: 11, rShoulder: 12, lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28 } as const;

const seen = (p: Landmark | undefined, edge = 0.01) =>
  !!p && (p.visibility ?? 1) >= 0.5 && p.x >= -edge && p.x <= 1 + edge && p.y >= -edge && p.y <= 1 + edge;

/** Which body points a try-on of this kind of garment needs in the photo. */
export function needed(kind: Kind): number[] {
  const torso = [L.lShoulder, L.rShoulder, L.lHip, L.rHip];
  if (kind === "bottom" || kind === "skirt") return [L.lHip, L.rHip, L.lKnee, L.rKnee, L.lAnkle, L.rAnkle];
  if (kind === "dress") return [...torso, L.lKnee, L.rKnee];
  return torso;
}

export function coach(f: PhotoFacts, kind: Kind): Issue[] {
  const out: Issue[] = [];
  const long = Math.max(f.width, f.height);
  if (long < 700) out.push({ id: "small", level: "stop", text: "This photo is too small. Use one at least 700 pixels tall." });
  if (f.luma < 55) out.push({ id: "dark", level: "stop", text: "The photo is too dark. Stand facing a window or turn on a light." });
  else if (f.luma > 215) out.push({ id: "bright", level: "tip", text: "The photo is very bright. Step out of direct sun for truer colours." });

  if (f.poses.length === 0) {
    out.push({ id: "nobody", level: "stop", text: "We can't find a person in this photo. Use a photo of yourself, standing." });
    return out;
  }
  if (f.poses.length > 1) out.push({ id: "crowd", level: "stop", text: "There's more than one person. Use a photo with only you in it." });

  const p = f.poses[0];
  const missing = needed(kind).filter(i => !seen(p[i]));
  if (missing.length) {
    const legs = missing.some(i => i >= L.lKnee);
    out.push({ id: "framing", level: "stop", text: legs ? (kind === "dress" ? "Your knees are cut off. Step back so the photo shows you down to below the knees." : "Your legs are cut off. Step back so you show down to your feet.") : "Your shoulders or hips are cut off. Step back so your whole upper body shows." });
  }

  const ls = p[L.lShoulder], rs = p[L.rShoulder], lh = p[L.lHip], rh = p[L.rHip];
  if (seen(ls) && seen(rs) && seen(lh) && seen(rh)) {
    const aspect = f.width / f.height;
    const shoulderW = Math.abs(ls.x - rs.x) * aspect;
    const torsoH = Math.abs((ls.y + rs.y) / 2 - (lh.y + rh.y) / 2);
    if (torsoH > 0 && shoulderW / torsoH < 0.45) out.push({ id: "side", level: "tip", text: "You're turned sideways. Face the camera straight on for the best fit." });
    if (torsoH < 0.15) out.push({ id: "far", level: "tip", text: "You're quite far away. Move closer so you fill more of the frame." });
    const tilt = Math.abs(ls.y - rs.y) / Math.max(1e-6, Math.abs(ls.x - rs.x));
    if (tilt > 0.35) out.push({ id: "tilt", level: "tip", text: "The photo is tilted. Hold the phone upright." });
  }
  return out;
}

/** Average brightness 0..255 from RGBA pixels, sampling every 16th pixel. */
export function lumaOf(rgba: ArrayLike<number>): number {
  let sum = 0, n = 0;
  for (let i = 0; i < rgba.length; i += 64) { sum += 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]; n++; }
  return n ? sum / n : 0;
}

export const ready = (issues: Issue[]) => !issues.some(i => i.level === "stop");
