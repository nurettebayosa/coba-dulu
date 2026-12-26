import { test } from "node:test";
import assert from "node:assert/strict";
import { isKept, keptPieces, toggleKept } from "../src/wardrobe.ts";
import { SAMPLES } from "../src/pieces.ts";

const store = (v: string | null = null) => ({ v, getItem() { return this.v; }, setItem(_: string, x: string) { this.v = x; } });

test("keeping a piece saves only what the wardrobe shows, newest first; keeping it again lets it go", () => {
  const s = store();
  assert.equal(toggleKept(SAMPLES[0], s), true);
  assert.equal(toggleKept(SAMPLES[1], s), true);
  assert.deepEqual(keptPieces(s).map(k => k.id), [SAMPLES[1].id, SAMPLES[0].id]);
  assert.equal("seller" in keptPieces(s)[0], false);
  assert.equal(toggleKept(SAMPLES[1], s), false);
  assert.equal(isKept(SAMPLES[1].id, s), false);
  assert.equal(isKept(SAMPLES[0].id, s), true);
});

test("damaged or tampered storage reads as an empty wardrobe, not a crash", () => {
  for (const bad of ["{", "null", "{}", '[null,{"id":"\\"><img>","title":"x","price":1,"sizes":{}}]']) assert.deepEqual(keptPieces(store(bad)), []);
});

test("a browser that refuses to save says so instead of pretending", () => {
  assert.throws(() => toggleKept(SAMPLES[0], { getItem: () => null, setItem: () => { throw new Error("quota"); } }));
});

test("every sample's measured lines have a size, and lie on the photo", () => {
  for (const p of SAMPLES) for (const [d, m] of Object.entries(p.marks!)) {
    assert.ok(p.sizes[d as keyof typeof p.sizes], `${p.id} ${d}`);
    assert.ok(m.every(n => n >= 0 && n <= 100));
  }
});
