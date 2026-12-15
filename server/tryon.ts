// The try-on service, written against small interfaces so it can be tested without the network.

import { createHash } from "node:crypto";
import type { KV } from "./kv.ts";
import { ClothsyError, friendly } from "./clothsy.ts";

export const LIMITS = { perVisitorPerDay: 4, perDay: 20 };
const DAY = 86_400, IDS = 23 * 3600; // Clothsy ids and result links last 24 h; stop trusting them an hour early

export type Api = {
  upload(bytes: Uint8Array, type?: string): Promise<{ id: string }>;
  start(p: { personImageId: string; garmentImageId: string; title?: string; idempotencyKey: string }): Promise<{ id: string }>;
  get(id: string): Promise<{ id: string; status: "pending" | "success" | "failed"; resultUrl: string | null; message?: string }>;
};
export type Garment = { id: string; title: string; bytes: () => Promise<{ data: Uint8Array; type: string }> };
export type Out = { http: number; body: Record<string, unknown> };

const sha = (b: Uint8Array | string) => createHash("sha256").update(b).digest("hex").slice(0, 32);
const fail = (http: number, message: string, code?: string): Out => ({ http, body: { status: "failed", message, code } });

export function imageType(b: Uint8Array): "image/jpeg" | "image/png" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  return null;
}

export async function startTryon(
  input: { photo: Uint8Array; garment: Garment | null; requestId: string; consent: boolean; visitor: string },
  deps: { kv: KV; api: Api; now?: () => number },
): Promise<Out> {
  const now = deps.now ?? Date.now;
  if (!input.consent) return fail(403, friendly("CONSENT_REQUIRED"), "CONSENT_REQUIRED");
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(input.requestId)) return fail(400, "Something went wrong with the request. Reload and try again.");
  if (!input.garment) return fail(404, "This piece isn't available any more.");
  if (input.photo.byteLength > 4 * 1024 * 1024) return fail(413, friendly("IMAGE_TOO_LARGE"), "IMAGE_TOO_LARGE");
  const type = imageType(input.photo);
  if (!type) return fail(400, friendly("UNSUPPORTED_IMAGE"), "UNSUPPORTED_IMAGE");

  const photoHash = sha(input.photo);
  const cacheKey = `r:${photoHash}:${input.garment.id}`;
  const cached = await deps.kv.get<{ id: string; resultUrl: string; seconds: number }>(cacheKey);
  if (cached) return { http: 200, body: { status: "success", id: cached.id, resultUrl: cached.resultUrl, seconds: cached.seconds, cached: true } };

  // Same click retried: hand back the try-on it already started.
  const again = await deps.kv.get<string>(`q:${input.requestId}`);
  if (again) return { http: 202, body: { status: "pending", id: again } };

  const day = new Date(now()).toISOString().slice(0, 10);
  // Uploading is free, so the photo and garment go up while the daily limits are counted:
  // storage round trips don't add to the buyer's wait.
  const limits = (async () => {
    const mine = await deps.kv.incr(`lim:v:${day}:${sha(input.visitor)}`, DAY);
    if (mine > LIMITS.perVisitorPerDay) return fail(429, `You've used today's ${LIMITS.perVisitorPerDay} free try-ons. Come back tomorrow.`, "VISITOR_LIMIT");
    const all = await deps.kv.incr(`lim:all:${day}`, DAY);
    if (all > LIMITS.perDay) return fail(429, "Today's free try-ons are used up. Come back tomorrow.", "DAILY_LIMIT");
    return null;
  })();
  const garment = input.garment;
  const uploads = (async () => {
    const person = (async () => {
      let id = await deps.kv.get<string>(`p:${photoHash}`);
      if (!id) { id = (await deps.api.upload(input.photo, type)).id; await deps.kv.set(`p:${photoHash}`, id, IDS); }
      return id;
    })();
    const cloth = (async () => {
      let id = await deps.kv.get<string>(`g:${garment.id}`);
      if (!id) { const g = await garment.bytes(); id = (await deps.api.upload(g.data, g.type)).id; await deps.kv.set(`g:${garment.id}`, id, IDS); }
      return id;
    })();
    return Promise.all([person, cloth]);
  })();
  uploads.catch(() => {}); // handled below, after the limits

  try {
    const over = await limits;
    if (over) return over;
    const [personId, garmentId] = await uploads;
    const t = await deps.api.start({ personImageId: personId, garmentImageId: garmentId, title: input.garment.title, idempotencyKey: input.requestId });
    await Promise.all([deps.kv.set(`t:${t.id}`, { cacheKey, at: now() }, DAY), deps.kv.set(`q:${input.requestId}`, t.id, DAY)]);
    return { http: 202, body: { status: "pending", id: t.id } };
  } catch (e) {
    const code = e instanceof ClothsyError ? e.code : "INTERNAL_ERROR";
    const status = e instanceof ClothsyError ? e.status : 502;
    return fail(status >= 500 ? 502 : status, friendly(code), code);
  }
}

export async function pollTryon(id: string, deps: { kv: KV; api: Api; now?: () => number }): Promise<Out> {
  const now = deps.now ?? Date.now;
  const meta = await deps.kv.get<{ cacheKey: string; at: number }>(`t:${id}`);
  if (!meta) return fail(404, "That try-on isn't here. Start a new one.");
  try {
    const t = await deps.api.get(id);
    if (t.status === "success" && t.resultUrl) {
      const seconds = Math.round((now() - meta.at) / 100) / 10;
      await deps.kv.set(meta.cacheKey, { id, resultUrl: t.resultUrl, seconds }, IDS);
      await recordLatency(deps.kv, id, seconds);
      // Remember the link so /api/result/<id> can hand the image to the page (for the shareable mirror card).
      await deps.kv.set(`r:${id}`, t.resultUrl, IDS);
      return { http: 200, body: { status: "success", id, resultUrl: t.resultUrl, seconds } };
    }
    if (t.status === "failed") return { http: 200, body: { status: "failed", id, message: t.message || "That try-on didn't finish. Nothing was charged." } };
    return { http: 200, body: { status: "pending", id } };
  } catch (e) {
    const code = e instanceof ClothsyError ? e.code : "INTERNAL_ERROR";
    return fail(502, friendly(code), code);
  }
}

/** The finished image of one of our own try-ons, fetched server-side so the page can draw it on a canvas.
 *  Only ids this server started are served, and only images: it is not an open proxy. */
export async function resultImage(id: string, deps: { kv: KV; fetch?: typeof fetch }): Promise<{ data: Uint8Array; type: string } | null> {
  const url = await deps.kv.get<string>(`r:${id}`);
  if (!url || !/^https:\/\//.test(url)) return null;
  const r = await (deps.fetch ?? fetch)(url);
  const type = r.headers.get("content-type") || "";
  if (!r.ok || !/^image\/(jpeg|png|webp)/.test(type)) return null;
  const data = new Uint8Array(await r.arrayBuffer());
  return data.byteLength <= 8 * 1024 * 1024 ? { data, type } : null;
}

/** Keeps the last 50 measured try-on times (server side, from start to first poll that saw success). */
export async function recordLatency(kv: KV, id: string, seconds: number) {
  if (await kv.get(`lat:seen:${id}`)) return; // several polls can see the same success
  await kv.set(`lat:seen:${id}`, 1, DAY);
  const runs = (await kv.get<number[]>("lat:runs")) ?? [];
  runs.push(seconds);
  await kv.set("lat:runs", runs.slice(-50));
}

export async function latencyStats(kv: KV): Promise<{ runs: number; medianSeconds: number | null; p90Seconds: number | null }> {
  const runs = ((await kv.get<number[]>("lat:runs")) ?? []).slice().sort((a, b) => a - b);
  const at = (q: number) => runs.length ? runs[Math.min(runs.length - 1, Math.floor(q * runs.length))] : null;
  return { runs: runs.length, medianSeconds: at(0.5), p90Seconds: at(0.9) };
}
