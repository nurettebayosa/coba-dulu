// Browser side of the try-on: shrink the photo, coach it, then talk only to our own server.
// The Clothsy key never reaches the browser.

import { coach, lumaOf, type Issue, type Landmark } from "./lib/coach.ts";
import type { Kind } from "./lib/fit.ts";

/** At most 1600 px on the long side, re-encoded as JPEG: under Clothsy's 4 MB limit, and the
 *  camera's EXIF (GPS included) is dropped. */
export async function shrink(file: Blob, max = 1600): Promise<{ blob: Blob; bitmap: ImageBitmap; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * scale); c.height = Math.round(bitmap.height * scale);
  c.getContext("2d")!.drawImage(bitmap, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error("could not read the photo"))), "image/jpeg", 0.88));
  return { blob, bitmap, width: c.width, height: c.height };
}

type PoseFn = (img: ImageBitmap) => Landmark[][];
let posePromise: Promise<PoseFn> | null = null;
let poseReady = false;
export const isPoseReady = () => poseReady;

/** Loads MediaPipe Pose Landmarker (self-hosted wasm and model) the first time it's needed. */
function pose(): Promise<PoseFn> {
  posePromise ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    const lm = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task", delegate: "CPU" },
      runningMode: "IMAGE", numPoses: 2, minPoseDetectionConfidence: 0.5,
    });
    poseReady = true;
    return (img: ImageBitmap) => lm.detect(img).landmarks as Landmark[][];
  })();
  posePromise.catch(() => { posePromise = null; }); // a failed load (bad connection) can be retried
  return posePromise;
}

/**
 * Starts loading the body check before it's needed (about 9 MB the first time, then cached),
 * so the buyer's photo is checked at once. Skipped when the phone asks to save data.
 */
export function warmPose() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData || c?.effectiveType === "2g" || c?.effectiveType === "slow-2g") return;
  pose().catch(() => {});
}

/** How long a buyer waits for the body check to load. After that the photo goes on without it (the download carries on for the next photo). */
export const POSE_WAIT = 8000;

/** Runs the photo coach on a photo. Falls back to size and light checks if the model can't load, or isn't here in time. */
export async function checkPhoto(bitmap: ImageBitmap, kind: Kind): Promise<{ issues: Issue[]; modelRan: boolean; ms: number; loadMs: number; poses: Landmark[][] }> {
  const tLoad = performance.now();
  let detect: PoseFn | null = null;
  let timer = 0;
  try { detect = await Promise.race([pose(), new Promise<null>(res => { timer = window.setTimeout(() => res(null), POSE_WAIT); })]); } catch { detect = null; }
  clearTimeout(timer);
  const loadMs = Math.round(performance.now() - tLoad);
  const t0 = performance.now();
  const small = document.createElement("canvas");
  const s = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
  small.width = Math.round(bitmap.width * s); small.height = Math.round(bitmap.height * s);
  const sctx = small.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(bitmap, 0, 0, small.width, small.height);
  const luma = lumaOf(sctx.getImageData(0, 0, small.width, small.height).data);
  let poses: Landmark[][] | null = null;
  try { poses = detect ? detect(bitmap) : null; } catch { poses = null; }
  const issues = coach({ width: bitmap.width, height: bitmap.height, luma, poses: poses ?? [[]] }, kind)
    .filter(i => poses !== null || !["nobody", "framing"].includes(i.id));
  return { issues, modelRan: poses !== null, ms: Math.round(performance.now() - t0), loadMs, poses: poses ?? [] };
}

export type TryonState =
  | { status: "success"; id: string; resultUrl: string; seconds: number; cached?: boolean }
  | { status: "failed"; id?: string; message: string };

/** Starts a try-on through our server and polls until it finishes. */
export async function runTryon(photo: Blob, pieceId: string, onTick: (s: number) => void): Promise<TryonState> {
  const requestId = crypto.randomUUID();
  const form = new FormData();
  form.append("photo", photo, "photo.jpg");
  form.append("pieceId", pieceId);
  form.append("requestId", requestId);
  form.append("consent", "true");
  const t0 = performance.now();
  const tick = setInterval(() => onTick((performance.now() - t0) / 1000), 100);
  try {
    const start = await fetch("/api/tryon", { method: "POST", body: form });
    const body = await start.json().catch(() => ({}));
    if (!start.ok) return { status: "failed", message: body.message || "Try-on isn't available right now. Please try again." };
    // The server already has a try-on of this exact photo and piece: show that run's own time, not
    // the fraction of a second it took to look it up.
    if (body.status === "success") {
      return body.cached && typeof body.seconds === "number"
        ? { status: "success", id: body.id, resultUrl: body.resultUrl, seconds: body.seconds, cached: true }
        : { status: "success", id: body.id, resultUrl: body.resultUrl, seconds: (performance.now() - t0) / 1000 };
    }
    // Clothsy asks for a poll every 2–3 s (and allows 30 a minute per try-on): 2 s keeps the wait
    // after the image is ready to about a second on average. 90 polls is three minutes.
    let b5xx = 0;
    for (let i = 0; i < 90; i++) {
      await new Promise(r => setTimeout(r, 2000));
      // A dropped connection or a passing 5xx on one poll isn't the try-on failing: allow two.
      const r = await fetch(`/api/tryon/${encodeURIComponent(body.id)}`).catch(() => null);
      if (!r || (r.status >= 500 && b5xx++ < 2)) continue;
      const b = await r.json().catch(() => ({}));
      if (b.status === "success") return { status: "success", id: body.id, resultUrl: b.resultUrl, seconds: (performance.now() - t0) / 1000 };
      if (b.status === "failed" || !r.ok) return { status: "failed", id: body.id, message: b.message || "That try-on didn't finish. Nothing was charged." };
    }
    return { status: "failed", id: body.id, message: "This is taking longer than usual. Please try again." };
  } finally {
    clearInterval(tick);
  }
}

/**
 * An SVG laid over the photo showing what the check found: a frame around each person,
 * and the shoulder and hip line the try-on needs. Coordinates are the model's 0..1 space.
 */
export function poseOverlay(poses: Landmark[][], aspect: number, bad: boolean): string {
  const seen = (p: Landmark | undefined) => !!p && (p.visibility ?? 1) > 0.5 && p.x > -0.05 && p.x < 1.05 && p.y > -0.05 && p.y < 1.05;
  const W = 1000, H = Math.round(1000 / aspect);
  const parts = poses.map(lm => {
    const pts = lm.filter(seen);
    if (!pts.length) return "";
    const pad = 0.03;
    const x0 = Math.max(0, Math.min(...pts.map(p => p.x)) - pad), x1 = Math.min(1, Math.max(...pts.map(p => p.x)) + pad);
    const y0 = Math.max(0, Math.min(...pts.map(p => p.y)) - pad), y1 = Math.min(1, Math.max(...pts.map(p => p.y)) + pad);
    const line = (a: number, b: number) => seen(lm[a]) && seen(lm[b]) ? `<line x1="${lm[a].x * W}" y1="${lm[a].y * H}" x2="${lm[b].x * W}" y2="${lm[b].y * H}" />` : "";
    const dots = [11, 12, 23, 24].filter(i => seen(lm[i])).map(i => `<circle cx="${lm[i].x * W}" cy="${lm[i].y * H}" r="24" />`).join("");
    return `<rect x="${x0 * W}" y="${y0 * H}" width="${(x1 - x0) * W}" height="${(y1 - y0) * H}" rx="6" />${line(11, 12)}${line(23, 24)}${line(11, 23)}${line(12, 24)}${dots}`;
  }).join("");
  return `<svg class="pose ${bad ? "bad" : "ok"}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${parts}</svg>`;
}
