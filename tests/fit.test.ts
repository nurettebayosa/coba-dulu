import { test } from "node:test";
import assert from "node:assert/strict";
import { compareFit, type Sizes } from "../src/lib/fit.ts";

const mine: Sizes = { chest: { cm: 52 }, shoulder: { cm: 44 }, length: { cm: 68 }, sleeve: { cm: 60 } };

test("same measurements fit like the piece you love", () => {
  const r = compareFit("top", { chest: { cm: 52.8 }, shoulder: { cm: 44 }, length: { cm: 69 }, sleeve: { cm: 59.5 } }, mine);
  assert.equal(r.verdict, "fits");
  assert.equal(r.missing.length, 0);
});

test("a chest 6 cm narrower flat is too small, and says 12 cm around", () => {
  const r = compareFit("top", { chest: { cm: 46 }, shoulder: { cm: 44 }, length: { cm: 68 } }, mine);
  assert.equal(r.verdict, "too-small");
  const chest = r.dims.find(d => d.dim === "chest")!;
  assert.equal(chest.feel, "much-snugger");
  assert.match(chest.note, /12 cm around you/);
  assert.deepEqual(r.missing, ["sleeve"]);
});

test("stretch fabric forgives a little", () => {
  const listing: Sizes = { chest: { cm: 49.5 }, shoulder: { cm: 44 }, length: { cm: 68 }, sleeve: { cm: 60 } };
  assert.equal(compareFit("top", listing, mine).verdict, "fits-snug");
  assert.equal(compareFit("top", listing, mine, { stretch: true }).verdict, "fits");
});

test("roomier everywhere reads as roomy, much roomier as too big", () => {
  assert.equal(compareFit("top", { chest: { cm: 55 }, shoulder: { cm: 46 }, length: { cm: 68 } }, mine).verdict, "fits-roomy");
  assert.equal(compareFit("top", { chest: { cm: 60 }, shoulder: { cm: 50 }, length: { cm: 68 } }, mine).verdict, "too-big");
});

test("a difference inside the measuring error is called unclear, not guessed", () => {
  const r = compareFit("top", { chest: { cm: 55, err: 2.5 } }, { chest: { cm: 52, err: 1 } });
  assert.equal(r.dims[0].feel, "unclear");
  assert.equal(r.verdict, "check");
});

test("bottoms compare waist, hips and inseam", () => {
  const r = compareFit("bottom", { waist: { cm: 38 }, hip: { cm: 50 }, inseam: { cm: 72 } }, { waist: { cm: 38.5 }, hip: { cm: 50 }, inseam: { cm: 78 } });
  assert.equal(r.dims.find(d => d.dim === "inseam")!.feel, "much-shorter");
  assert.equal(r.verdict, "check");
});

test("nothing to compare asks for a measurement", () => {
  assert.equal(compareFit("dress", {}, {}).verdict, "check");
});

test("a big length change is named even when the width fits", () => {
  const r = compareFit("outer", { chest: { cm: 53 }, shoulder: { cm: 44 }, length: { cm: 52 }, sleeve: { cm: 58 } }, { chest: { cm: 56 }, shoulder: { cm: 45 }, length: { cm: 58 }, sleeve: { cm: 60 } });
  assert.equal(r.verdict, "fits-snug");
  assert.match(r.headline, /6 cm shorter in the length/);
});

test("a 5 cm length change is named too, a 2 cm one is not", () => {
  const r = compareFit("outer", { chest: { cm: 53 }, shoulder: { cm: 44 }, length: { cm: 52 }, sleeve: { cm: 58 } }, { chest: { cm: 51 }, shoulder: { cm: 44 }, length: { cm: 57 }, sleeve: { cm: 60 } });
  assert.equal(r.verdict, "fits-roomy");
  assert.match(r.headline, /, but 5 cm shorter in the length$/);
  assert.doesNotMatch(r.headline, /sleeve/);
});
