// Key-value store on a private Vercel Blob store, for listings, the try-on cache, limits and the
// latency log. Each write is a paid "advanced operation" on Blob, so keys that are only worth
// keeping for a short while on one server (upload ids, retried clicks) stay in memory instead.

import { get, put } from "@vercel/blob";
import { memoryKV, type KV } from "./kv.ts";

/** Prefixes kept in memory only: losing them costs at most a free re-upload or a repeat lookup. */
const MEMORY_ONLY = ["p:", "g:", "q:", "lat:seen:"];
/** Never served from memory: these change after they are written, or (photos) are too big to hold. */
const CHANGING = ["lim:", "lat:", "serial", "photo:"];

type Stored = { v: unknown; until: number };
const path = (key: string) => `kv/${key.replace(/[^A-Za-z0-9_-]/g, "_")}.json`;

export function blobKV(token?: string): KV {
  const mem = memoryKV();
  const local = (k: string) => MEMORY_ONLY.some(p => k.startsWith(p));
  // Listings, try-on records and finished results never change once written: keep a copy in this
  // server's memory so a poll or a page view doesn't wait for storage each time.
  const memo = new Map<string, Stored>();
  const memoable = (k: string) => !CHANGING.some(p => k.startsWith(p));

  async function read(key: string): Promise<Stored | null> {
    const r = await get(path(key), { access: "private", useCache: false, ...(token ? { token } : {}) });
    if (!r || r.statusCode !== 200) return null;
    const s = JSON.parse(await new Response(r.stream).text()) as Stored;
    return s.until && s.until < Date.now() ? null : s;
  }
  async function write(key: string, v: unknown, ttl?: number) {
    const until = ttl ? Date.now() + ttl * 1000 : 0;
    await put(path(key), JSON.stringify({ v, until }), {
      access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json",
      ...(ttl ? { ttlDays: Math.min(730, Math.max(1, Math.ceil(ttl / 86_400))) } : {}),
      ...(token ? { token } : {}),
    });
  }

  return {
    async get<T>(k: string) {
      if (local(k)) return mem.get<T>(k);
      const m = memo.get(k);
      if (m && (!m.until || m.until > Date.now())) return m.v as T;
      const s = await read(k);
      if (s && memoable(k) && memo.size < 500) memo.set(k, s);
      return s ? (s.v as T) : null;
    },
    async set(k, v, ttl) {
      if (local(k)) return mem.set(k, v, ttl);
      await write(k, v, ttl);
      if (memoable(k) && memo.size < 500) memo.set(k, { v, until: ttl ? Date.now() + ttl * 1000 : 0 });
    },
    // Not atomic: two requests in the same instant can both read n and write n + 1. For daily
    // caps on a hackathon demo that slack is acceptable; the expiry is kept from the first write.
    async incr(k, ttl) {
      if (local(k)) return mem.incr(k, ttl);
      const s = await read(k);
      const n = (s ? Number(s.v) : 0) + 1;
      const left = s?.until ? Math.max(1, Math.round((s.until - Date.now()) / 1000)) : ttl;
      await write(k, n, left);
      return n;
    },
  };
}
