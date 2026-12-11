import { test } from "node:test";
import assert from "node:assert/strict";
import { coach, lumaOf, ready, L, type Landmark } from "../src/lib/coach.ts";

// A person standing straight, facing the camera, in a 3:4 portrait photo.
function person(over: Partial<Record<number, Landmark>> = {}): Landmark[] {
  const p: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  p[L.nose] = { x: 0.5, y: 0.12, visibility: 0.99 };
  p[L.lShoulder] = { x: 0.64, y: 0.24, visibility: 0.99 }; p[L.rShoulder] = { x: 0.36, y: 0.24, visibility: 0.99 };
  p[L.lHip] = { x: 0.6, y: 0.52, visibility: 0.95 }; p[L.rHip] = { x: 0.4, y: 0.52, visibility: 0.95 };
  p[L.lKnee] = { x: 0.59, y: 0.72, visibility: 0.9 }; p[L.rKnee] = { x: 0.41, y: 0.72, visibility: 0.9 };
  p[L.lAnkle] = { x: 0.58, y: 0.93, visibility: 0.9 }; p[L.rAnkle] = { x: 0.42, y: 0.93, visibility: 0.9 };
  for (const [k, v] of Object.entries(over)) p[Number(k)] = v!;
  return p;
}
const good = { width: 1200, height: 1600, luma: 130 };

test("a clear standing photo is ready for every kind of garment", () => {
  for (const kind of ["top", "outer", "dress", "bottom", "skirt"] as const)
    assert.deepEqual(coach({ ...good, poses: [person()] }, kind), [], kind);
});

test("stops on no person, two people, too dark, too small", () => {
  assert.equal(coach({ ...good, poses: [] }, "top")[0].id, "nobody");
  assert.ok(coach({ ...good, poses: [person(), person()] }, "top").some(i => i.id === "crowd"));
  assert.ok(coach({ ...good, luma: 30, poses: [person()] }, "top").some(i => i.id === "dark"));
  assert.ok(coach({ width: 480, height: 640, luma: 130, poses: [person()] }, "top").some(i => i.id === "small"));
});

test("cut-off legs stop trousers but not a T-shirt", () => {
  const cut = person({ [L.lAnkle]: { x: 0.58, y: 1.2, visibility: 0.2 }, [L.rAnkle]: { x: 0.42, y: 1.2, visibility: 0.2 } });
  assert.equal(ready(coach({ ...good, poses: [cut] }, "bottom")), false);
  assert.match(coach({ ...good, poses: [cut] }, "bottom")[0].text, /feet/);
  assert.equal(ready(coach({ ...good, poses: [cut] }, "top")), true);
});

test("sideways and tilted photos get tips, not a stop", () => {
  const side = person({ [L.lShoulder]: { x: 0.53, y: 0.24, visibility: 0.9 }, [L.rShoulder]: { x: 0.47, y: 0.24, visibility: 0.9 } });
  const issues = coach({ ...good, poses: [side] }, "top");
  assert.ok(issues.some(i => i.id === "side"));
  assert.equal(ready(issues), true);
  const tilted = person({ [L.lShoulder]: { x: 0.64, y: 0.3, visibility: 0.99 }, [L.rShoulder]: { x: 0.36, y: 0.18, visibility: 0.99 } });
  assert.ok(coach({ ...good, poses: [tilted] }, "top").some(i => i.id === "tilt"));
});

test("brightness from pixels", () => {
  const px = new Uint8ClampedArray(64 * 100).fill(200);
  assert.ok(Math.abs(lumaOf(px) - 200) < 0.5);
});

test("a dress needs the knees, and says so; ankles don't matter for it", () => {
  const noAnkles = person({ [L.lAnkle]: { x: 0.58, y: 1.2, visibility: 0.2 }, [L.rAnkle]: { x: 0.42, y: 1.2, visibility: 0.2 } });
  assert.equal(ready(coach({ ...good, poses: [noAnkles] }, "dress")), true);
  const noKnees = person({ [L.lKnee]: { x: 0.56, y: 1.1, visibility: 0.2 }, [L.rKnee]: { x: 0.44, y: 1.1, visibility: 0.2 } });
  const issues = coach({ ...good, poses: [noKnees] }, "dress");
  assert.equal(ready(issues), false);
  assert.match(issues[0].text, /knees/);
});
