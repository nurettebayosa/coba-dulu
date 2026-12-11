// Clothsy AI try-on API, called from our server only (the key never reaches a browser).
// Follows the documented contract: upload images once and reuse the id for 24 h, one
// Idempotency-Key per buyer click, retry only 429/500/502/503 and timeouts with backoff
// (honouring Retry-After), and branch on `code`, never on the message text.

const BASE = "https://api.clothsyai.fabricvton.com/api/v1";

export class ClothsyError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

const RETRY = new Set([429, 500, 502, 503]);
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

type Fetch = typeof fetch;

export function clothsy(key: string, f: Fetch = fetch) {
  async function call<T>(path: string, init: RequestInit, attempts = 4): Promise<{ status: number; body: T }> {
    let wait = 1000;
    for (let i = 1; ; i++) {
      let res: Response;
      try {
        res = await f(BASE + path, { ...init, headers: { Authorization: `Bearer ${key}`, ...(init.headers || {}) }, signal: AbortSignal.timeout(20_000) });
      } catch (e) {
        if (i >= attempts) throw new ClothsyError(503, "UNAVAILABLE", "Try-on is briefly unavailable.");
        await sleep(wait); wait *= 2; continue;
      }
      const body = await res.json().catch(() => ({}));
      if (res.ok) return { status: res.status, body: body as T };
      if (RETRY.has(res.status) && i < attempts) {
        const ra = Number(res.headers.get("retry-after"));
        await sleep(Number.isFinite(ra) && ra > 0 ? Math.min(ra, 20) * 1000 : wait); wait *= 2; continue;
      }
      throw new ClothsyError(res.status, (body as { code?: string }).code || "INTERNAL_ERROR", (body as { error?: string }).error || "Try-on failed.");
    }
  }

  return {
    /** POST /images: free, returns an id usable by this account for 24 hours. */
    async upload(bytes: Uint8Array, type = "image/jpeg") {
      const form = new FormData();
      form.append("file", new Blob([bytes as Uint8Array<ArrayBuffer>], { type }), type === "image/png" ? "image.png" : "image.jpg");
      return (await call<{ id: string; expiresAt: string }>("/images", { method: "POST", body: form })).body;
    },
    /** POST /tryons: starts in the background; the same idempotency key never starts or charges twice. */
    async start(p: { personImageId: string; garmentImageId: string; title?: string; idempotencyKey: string }) {
      const { body } = await call<{ id: string; status: "pending" }>("/tryons", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": p.idempotencyKey },
        body: JSON.stringify({ personImageId: p.personImageId, garmentImageId: p.garmentImageId, title: p.title?.slice(0, 120), consent: true }),
      });
      return body;
    },
    /** GET /tryons/{id}: pending, then success with a resultUrl (24 h) or failed with a message (credit returned). */
    async get(id: string) {
      return (await call<{ id: string; status: "pending" | "success" | "failed"; resultUrl: string | null; message?: string }>(`/tryons/${encodeURIComponent(id)}`, { method: "GET" }, 3)).body;
    },
    /** GET /account: credits left, free to call. */
    async credits() {
      return (await call<{ credits: number; scope: string }>("/account", { method: "GET" }, 2)).body;
    },
  };
}

/** Our own wording for each documented error code, for buyers. */
export function friendly(code: string): string {
  switch (code) {
    case "PERSON_PHOTO_REJECTED": return "Please use a clear, well-lit photo of just you, facing the camera.";
    case "IMAGE_REJECTED": return "This photo can't be used for a try-on. Try a different one.";
    case "GARMENT_REJECTED": return "Virtual try-on isn't available for this piece.";
    case "IMAGE_TOO_LARGE": case "UNSUPPORTED_IMAGE": return "Please use a JPEG or PNG photo under 4 MB.";
    case "RATE_LIMITED": return "Lots of people are trying things on right now. Try again in a minute.";
    case "CONSENT_REQUIRED": return "Tick the box to agree before the try-on starts.";
    default: return "Virtual try-on isn't available right now. Please try again later.";
  }
}
