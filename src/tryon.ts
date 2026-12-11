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

/** Loads MediaPipe Pose Landmarker (self-hosted wasm and model) the first time it's needed. */
function pose(): Promise<PoseFn> {
  posePromise ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    const lm = await PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task", delegate: "CPU" },
      runningMode: "IMAGE", numPoses: 2, minPoseDetectionConfidence: 0.5,
    });
    return (img: ImageBitmap) => lm.detect(img).landmarks as Landmark[][];
  })();
  return posePromise;
}

/** Runs the photo coach on a photo. Falls back to size and light checks if the model can't load. */
export async function checkPhoto(bitmap: ImageBitmap, kind: Kind): Promise<{ issues: Issue[]; modelRan: boolean; ms: number }> {
  const t0 = performance.now();
  const small = document.createElement("canvas");
  const s = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
  small.width = Math.round(bitmap.width * s); small.height = Math.round(bitmap.height * s);
  const sctx = small.getContext("2d", { willReadFrequently: true })!;
  sctx.drawImage(bitmap, 0, 0, small.width, small.height);
  const luma = lumaOf(sctx.getImageData(0, 0, small.width, small.height).data);
  let poses: Landmark[][] | null = null;
  try { poses = (await pose())(bitmap); } catch { poses = null; }
  const issues = coach({ width: bitmap.width, height: bitmap.height, luma, poses: poses ?? [[]] }, kind)
    .filter(i => poses !== null || !["nobody", "framing"].includes(i.id));
  return { issues, modelRan: poses !== null, ms: Math.round(performance.now() - t0) };
}

export type TryonState =
  | { status: "success"; id: string; resultUrl: string; seconds: number }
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
    if (body.status === "success") return { status: "success", id: body.id, resultUrl: body.resultUrl, seconds: (performance.now() - t0) / 1000 };
    for (let i = 0; i < 72; i++) {
      await new Promise(r => setTimeout(r, 2500));
      const r = await fetch(`/api/tryon/${encodeURIComponent(body.id)}`);
      const b = await r.json().catch(() => ({}));
      if (b.status === "success") return { status: "success", id: body.id, resultUrl: b.resultUrl, seconds: (performance.now() - t0) / 1000 };
      if (b.status === "failed" || !r.ok) return { status: "failed", id: body.id, message: b.message || "That try-on didn't finish. Nothing was charged." };
    }
    return { status: "failed", id: body.id, message: "This is taking longer than usual. Please try again." };
  } finally {
    clearInterval(tick);
  }
}
