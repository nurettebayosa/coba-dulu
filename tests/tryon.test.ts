import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryKV } from "../server/kv.ts";
import { startTryon, pollTryon, latencyStats, LIMITS, type Api, type Garment } from "../server/tryon.ts";
import { ClothsyError, clothsy } from "../server/clothsy.ts";

const jpeg = (n = 1) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, n, 2, 3]);
const garment: Garment = { id: "sample-blazer", title: "Grey cropped wool blazer", bytes: async () => ({ data: jpeg(9), type: "image/jpeg" }) };

function fakeApi() {
  const calls = { upload: 0, start: [] as string[], get: 0 };
  let n = 0;
  const api: Api = {
    async upload() { calls.upload++; return { id: `img_${++n}` }; },
    async start(p) { calls.start.push(p.idempotencyKey); return { id: `t_${p.idempotencyKey}` }; },
    async get(id) { calls.get++; return { id, status: "success", resultUrl: `https://api.example/i/${id}` }; },
  };
  return { api, calls };
}
const req = (over: Partial<Parameters<typeof startTryon>[0]> = {}) => ({ photo: jpeg(), garment, requestId: crypto.randomUUID(), consent: true, visitor: "1.2.3.4", ...over });

test("starts a try-on, uploading the photo and the garment once", async () => {
  const kv = memoryKV(), { api, calls } = fakeApi();
  const r = await startTryon(req(), { kv, api });
  assert.equal(r.http, 202);
  assert.equal(calls.upload, 2);
  const p = await pollTryon(String(r.body.id), { kv, api });
  assert.equal(p.body.status, "success");
  assert.match(String(p.body.resultUrl), /^https:/);
});

test("the same photo on the same piece is served from cache without a new credit", async () => {
  const kv = memoryKV(), { api, calls } = fakeApi();
  const r = await startTryon(req(), { kv, api });
  await pollTryon(String(r.body.id), { kv, api });
  const again = await startTryon(req(), { kv, api });
  assert.equal(again.body.cached, true);
  assert.equal(calls.start.length, 1);
});

test("a retried click returns the same try-on", async () => {
  const kv = memoryKV(), { api, calls } = fakeApi();
  const id = crypto.randomUUID();
  const a = await startTryon(req({ requestId: id }), { kv, api });
  const b = await startTryon(req({ requestId: id, photo: jpeg(2) }), { kv, api });
  assert.equal(a.body.id, b.body.id);
  assert.equal(calls.start.length, 1);
});

test("the photo id is reused for a second piece", async () => {
  const kv = memoryKV(), { api, calls } = fakeApi();
  await startTryon(req(), { kv, api });
  await startTryon(req({ garment: { ...garment, id: "sample-gingham" } }), { kv, api });
  assert.equal(calls.upload, 3); // one photo, two garments
});

test("refuses without consent, with a bad file, or a missing piece", async () => {
  const kv = memoryKV(), { api } = fakeApi();
  assert.equal((await startTryon(req({ consent: false }), { kv, api })).http, 403);
  assert.equal((await startTryon(req({ photo: new Uint8Array([1, 2, 3, 4]) }), { kv, api })).http, 400);
  assert.equal((await startTryon(req({ garment: null }), { kv, api })).http, 404);
  assert.equal((await startTryon(req({ requestId: "x" }), { kv, api })).http, 400);
});

test("caps try-ons per visitor per day", async () => {
  const kv = memoryKV(), { api } = fakeApi();
  for (let i = 0; i < LIMITS.perVisitorPerDay; i++) assert.equal((await startTryon(req({ photo: jpeg(i + 10) }), { kv, api })).http, 202);
  const over = await startTryon(req({ photo: jpeg(99) }), { kv, api });
  assert.equal(over.http, 429);
  assert.equal(over.body.code, "VISITOR_LIMIT");
});

test("a rejected photo comes back in our own words", async () => {
  const kv = memoryKV(), { api } = fakeApi();
  api.start = async () => { throw new ClothsyError(422, "PERSON_PHOTO_REJECTED", "raw"); };
  const r = await startTryon(req(), { kv, api });
  assert.equal(r.http, 422);
  assert.match(String(r.body.message), /photo of just you/);
});

test("the client retries a 503 then succeeds, and never retries a 422", async () => {
  let n = 0;
  const flaky = (async () => { n++; return n < 2 ? new Response("{}", { status: 503, headers: { "retry-after": "0" } }) : new Response(JSON.stringify({ credits: 7, scope: "key" }), { status: 200 }); }) as typeof fetch;
  assert.equal((await clothsy("k", flaky).credits()).credits, 7);
  let m = 0;
  const reject = (async () => { m++; return new Response(JSON.stringify({ code: "IMAGE_REJECTED", error: "no" }), { status: 422 }); }) as typeof fetch;
  await assert.rejects(clothsy("k", reject).upload(jpeg()), (e: ClothsyError) => e.code === "IMAGE_REJECTED");
  assert.equal(m, 1);
});

test("polling someone else's id is refused", async () => {
  const kv = memoryKV(), { api } = fakeApi();
  assert.equal((await pollTryon("t_not_ours", { kv, api })).http, 404);
});

test("each finished try-on is timed once, and the median is reported", async () => {
  const kv = memoryKV(), { api } = fakeApi();
  let t = 0; const now = () => t;
  for (const secs of [12, 20, 16]) {
    const r = await startTryon(req({ photo: jpeg(secs) }), { kv, api, now });
    t += secs * 1000;
    await pollTryon(String(r.body.id), { kv, api, now });
    await pollTryon(String(r.body.id), { kv, api, now }); // a second poll must not count twice
  }
  const s = await latencyStats(kv);
  assert.equal(s.runs, 3);
  assert.equal(s.medianSeconds, 16);
});
