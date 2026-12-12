import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryKV } from "../server/kv.ts";
import { resultImage } from "../server/tryon.ts";

const img = (type: string, size = 10) => (async () => new Response(new Uint8Array(size), { headers: { "content-type": type } })) as unknown as typeof fetch;

test("serves the image of a try-on this server started", async () => {
  const kv = memoryKV(); await kv.set("r:t1", "https://cdn.example.com/r.jpg", 60);
  const r = await resultImage("t1", { kv, fetch: img("image/jpeg") });
  assert.equal(r?.type, "image/jpeg");
});

test("refuses unknown ids, non-https links and anything that isn't an image", async () => {
  const kv = memoryKV(); await kv.set("r:t2", "http://cdn.example.com/r.jpg", 60); await kv.set("r:t3", "https://cdn.example.com/page", 60);
  assert.equal(await resultImage("nope", { kv, fetch: img("image/jpeg") }), null);
  assert.equal(await resultImage("t2", { kv, fetch: img("image/jpeg") }), null);
  assert.equal(await resultImage("t3", { kv, fetch: img("text/html") }), null);
});
