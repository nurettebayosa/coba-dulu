// Tiny key-value store: Upstash Redis over REST in production, memory in local development.

export type KV = {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  /** Adds 1 and returns the new value; the key expires after ttlSeconds from its first increment. */
  incr(key: string, ttlSeconds: number): Promise<number>;
};

export function memoryKV(): KV {
  const m = new Map<string, { v: string; until: number }>();
  const live = (k: string) => { const e = m.get(k); if (e && e.until && e.until < Date.now()) { m.delete(k); return undefined; } return e; };
  return {
    async get<T>(k: string) { const e = live(k); return e ? (JSON.parse(e.v) as T) : null; },
    async set(k, v, ttl) { m.set(k, { v: JSON.stringify(v), until: ttl ? Date.now() + ttl * 1000 : 0 }); },
    async incr(k, ttl) { const e = live(k); const n = (e ? Number(JSON.parse(e.v)) : 0) + 1; m.set(k, { v: String(n), until: e?.until || Date.now() + ttl * 1000 }); return n; },
  };
}

export function upstashKV(url: string, token: string, f: typeof fetch = fetch): KV {
  const cmd = async (args: (string | number)[]) => {
    const r = await f(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error(`kv ${r.status}`);
    return ((await r.json()) as { result: unknown }).result;
  };
  const pipe = async (cmds: (string | number)[][]) => {
    const r = await f(`${url}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(cmds) });
    if (!r.ok) throw new Error(`kv ${r.status}`);
    return ((await r.json()) as { result: unknown }[]).map(x => x.result);
  };
  return {
    async get<T>(k: string) { const v = await cmd(["GET", k]); return v == null ? null : (JSON.parse(String(v)) as T); },
    async set(k, v, ttl) { await cmd(ttl ? ["SET", k, JSON.stringify(v), "EX", ttl] : ["SET", k, JSON.stringify(v)]); },
    async incr(k, ttl) { const [n] = await pipe([["INCR", k], ["EXPIRE", k, ttl, "NX"]]); return Number(n); },
  };
}

let shared: KV | null = null;
/** Upstash if configured, else the project's Vercel Blob store, else memory (local development). */
export async function kvAsync(): Promise<KV> {
  if (shared) return shared;
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) shared = upstashKV(url, token);
  else if (process.env.BLOB_READ_WRITE_TOKEN) shared = (await import("./blobkv.ts")).blobKV();
  else shared = memoryKV();
  return shared;
}
