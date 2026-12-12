// Listings made by sellers: kept in the key-value store with their photo, for 90 days.

import { randomBytes } from "node:crypto";
import type { KV } from "./kv.ts";
import { imageType } from "./tryon.ts";
import { SAMPLES, type Marks, type Piece } from "../src/pieces.ts";
import { DIMS, type Dim, type Kind, type Sizes } from "../src/lib/fit.ts";

const TTL = 90 * 86_400;
const KINDS: Kind[] = ["top", "outer", "dress", "bottom", "skirt"];

export function newId() {
  return randomBytes(6).toString("base64url").replace(/[-_]/g, "x").slice(0, 8).toLowerCase();
}

/** Checks a seller's listing and returns a clean copy, or the first problem in plain words. */
export function cleanPiece(raw: unknown): { ok: true; piece: Omit<Piece, "id" | "serial" | "photo"> } | { ok: false; message: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const title = str(r.title, 80), name = str((r.seller as Record<string, unknown>)?.name, 40);
  const kind = r.kind as Kind;
  if (!title) return { ok: false, message: "Give the piece a name." };
  if (!KINDS.includes(kind)) return { ok: false, message: "Choose what kind of piece it is." };
  const price = Math.round(Number(r.price));
  if (!(price >= 1000 && price <= 100_000_000)) return { ok: false, message: "Add a price in rupiah." };
  if (!name) return { ok: false, message: "Add your shop or seller name." };
  const sizes: Sizes = {};
  const inSizes = (r.sizes ?? {}) as Record<string, { cm?: unknown; err?: unknown }>;
  for (const d of DIMS[kind] as Dim[]) {
    const cm = Number(inSizes[d]?.cm), err = Number(inSizes[d]?.err);
    if (Number.isFinite(cm) && cm > 5 && cm < 200) sizes[d] = { cm: Math.round(cm * 10) / 10, ...(Number.isFinite(err) && err > 0 && err < 10 ? { err: Math.round(err * 10) / 10 } : {}) };
  }
  if (Object.keys(sizes).length < 2) return { ok: false, message: "Measure at least two sizes." };
  const wa = str((r.seller as Record<string, unknown>)?.wa, 20).replace(/\D/g, "");
  // Lines only for sizes that were measured, as four percentages inside the photo.
  const marks: Marks = {};
  const inMarks = (r.marks ?? {}) as Record<string, unknown>;
  for (const d of Object.keys(sizes) as Dim[]) {
    const m = inMarks[d];
    if (Array.isArray(m) && m.length === 4 && m.every(n => typeof n === "number" && n >= 0 && n <= 100)) marks[d] = m.map(n => Math.round(n * 10) / 10) as [number, number, number, number];
  }
  return {
    ok: true,
    piece: {
      title, kind, price, sizes, ...(Object.keys(marks).length ? { marks } : {}), stretch: r.stretch === true, condition: str(r.condition, 200),
      measuredWith: r.measuredWith === "a4" || r.measuredWith === "f4" ? r.measuredWith : "typed",
      seller: { name, ...(wa.length >= 8 && wa.length <= 15 ? { wa } : {}) },
    },
  };
}

export async function createPiece(raw: unknown, photo: Uint8Array, kv: KV, tryonPhoto?: Uint8Array): Promise<{ http: number; body: Record<string, unknown> }> {
  const type = imageType(photo);
  if (!type) return { http: 400, body: { message: "The photo must be a JPEG or PNG." } };
  if (photo.byteLength > 900 * 1024) return { http: 413, body: { message: "The photo is too large. Try again: it is shrunk on your phone first." } };
  const c = cleanPiece(raw);
  if (!c.ok) return { http: 400, body: { message: c.message } };
  const id = newId();
  const serial = String(1000 + (await kv.incr("serial", 10 * 365 * 86_400))).padStart(4, "0");
  const piece: Piece = { ...c.piece, id, serial, photo: `/api/photo/${id}` };
  await kv.set(`piece:${id}`, piece, TTL);
  await kv.set(`photo:${id}`, { type, b64: Buffer.from(photo).toString("base64") }, TTL);
  // The garment-only crop for the try-on, when the seller measured on the photo.
  const ct = tryonPhoto && imageType(tryonPhoto);
  if (tryonPhoto && ct && tryonPhoto.byteLength <= 900 * 1024) await kv.set(`photo:${id}:tryon`, { type: ct, b64: Buffer.from(tryonPhoto).toString("base64") }, TTL);
  return { http: 201, body: { id } };
}

export async function getPiece(id: string, kv: KV): Promise<Piece | null> {
  return SAMPLES.find(p => p.id === id) ?? (await kv.get<Piece>(`piece:${id}`));
}

export async function getPhoto(id: string, kv: KV, which: "listing" | "tryon" = "listing"): Promise<{ type: string; data: Uint8Array } | null> {
  const p = (which === "tryon" ? await kv.get<{ type: string; b64: string }>(`photo:${id}:tryon`) : null) ?? await kv.get<{ type: string; b64: string }>(`photo:${id}`);
  return p ? { type: p.type, data: new Uint8Array(Buffer.from(p.b64, "base64")) } : null;
}
