// HTTP handlers (Web Request/Response), shared by the Vercel functions in /api and the dev server.

import { tryonTitle } from "../src/lib/title.ts";
import { createHash } from "node:crypto";
import { kvAsync } from "./kv.ts";
import { clothsy } from "./clothsy.ts";
import { startTryon, pollTryon, latencyStats, resultImage, type Garment } from "./tryon.ts";
import { createPiece, getPiece, getPhoto } from "./pieces.ts";

const json = (http: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status: http, headers: { "content-type": "application/json", "cache-control": "no-store", ...extra } });

const visitor = (req: Request) => (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "local").split(",")[0].trim();

function api(): ReturnType<typeof clothsy> | null {
  const key = process.env.CLOTHSY_API_KEY;
  return key ? clothsy(key) : null;
}

export async function tryonStart(req: Request) {
  const store = await kvAsync();
  const a = api();
  if (!a) return json(503, { status: "failed", message: "Try-on isn't switched on yet." });
  let form: FormData;
  try { form = await req.formData(); } catch { return json(400, { status: "failed", message: "Send the photo as a form." }); }
  const file = form.get("photo");
  if (!(file instanceof Blob)) return json(400, { status: "failed", message: "Choose a photo first." });
  const piece = await getPiece(String(form.get("pieceId") || ""), store);
  const origin = new URL(req.url).origin;
  const garment: Garment | null = piece && {
    id: piece.id, title: tryonTitle(piece.title, piece.kind),
    bytes: async () => {
      if (piece.photo.startsWith("/api/photo/")) { const p = await getPhoto(piece.id, store, "tryon"); if (!p) throw new Error("photo gone"); return { data: p.data, type: p.type }; }
      const r = await fetch(new URL(piece.tryonPhoto ?? piece.photo, origin)); if (!r.ok) throw new Error("garment photo unavailable");
      return { data: new Uint8Array(await r.arrayBuffer()), type: r.headers.get("content-type") || "image/jpeg" };
    },
  };
  const out = await startTryon({
    photo: new Uint8Array(await file.arrayBuffer()), garment, requestId: String(form.get("requestId") || ""),
    consent: form.get("consent") === "true", visitor: visitor(req),
  }, { kv: store, api: a });
  return json(out.http, out.body);
}

export async function tryonPoll(req: Request) {
  const store = await kvAsync();
  const a = api();
  if (!a) return json(503, { status: "failed", message: "Try-on isn't switched on yet." });
  const id = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
  const out = await pollTryon(id, { kv: store, api: a });
  return json(out.http, out.body);
}

export async function piecesCreate(req: Request) {
  const store = await kvAsync();
  const day = new Date().toISOString().slice(0, 10);
  if ((await store.incr(`lim:piece:${day}:${createHash("sha256").update(visitor(req)).digest("hex").slice(0, 32)}`, 86_400)) > 12) return json(429, { message: "That's a lot of listings for one day. Try again tomorrow." });
  let form: FormData;
  try { form = await req.formData(); } catch { return json(400, { message: "Send the listing as a form." }); }
  const file = form.get("photo");
  if (!(file instanceof Blob)) return json(400, { message: "Choose a photo of the piece." });
  let raw: unknown; try { raw = JSON.parse(String(form.get("piece") || "{}")); } catch { return json(400, { message: "The listing couldn't be read." }); }
  const crop = form.get("tryonPhoto");
  const out = await createPiece(raw, new Uint8Array(await file.arrayBuffer()), store, crop instanceof Blob ? new Uint8Array(await crop.arrayBuffer()) : undefined);
  return json(out.http, out.body);
}

export async function piecesGet(req: Request) {
  const store = await kvAsync();
  const id = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
  const p = await getPiece(id, store);
  return p ? json(200, p, { "cache-control": "public, max-age=60" }) : json(404, { message: "Not found" });
}

export async function photoGet(req: Request) {
  const store = await kvAsync();
  const id = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
  const p = await getPhoto(id, store);
  if (!p) return new Response("Not found", { status: 404 });
  return new Response(p.data as Uint8Array<ArrayBuffer>, { headers: { "content-type": p.type, "cache-control": "public, max-age=31536000, immutable" } });
}

export async function health() {
  const store = await kvAsync();
  const a = api();
  const latency = await latencyStats(store);
  if (!a) return json(200, { tryon: false, latency });
  try { const c = await a.credits(); return json(200, { tryon: true, creditsLeft: c.credits, latency }); }
  catch { return json(200, { tryon: true, creditsLeft: null, latency }); }
}

export async function resultGet(req: Request) {
  const store = await kvAsync();
  const id = decodeURIComponent(new URL(req.url).pathname.split("/").pop() || "");
  const img = await resultImage(id, { kv: store }).catch(() => null);
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(img.data as Uint8Array<ArrayBuffer>, { headers: { "content-type": img.type, "cache-control": "private, max-age=3600" } });
}
