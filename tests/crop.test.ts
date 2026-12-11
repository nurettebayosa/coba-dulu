import { test } from "node:test";
import assert from "node:assert/strict";
import { garmentCrop } from "../src/lib/crop.ts";

const garment = [{ x: 500, y: 300 }, { x: 1000, y: 300 }, { x: 750, y: 250 }, { x: 750, y: 900 }];

test("crops to the measured garment with a margin", () => {
  const r = garmentCrop(garment, [], 1600, 1200)!;
  assert.ok(r.x < 500 && r.x + r.w > 1000 && r.y < 250 && r.y + r.h > 900);
  assert.ok(r.w < 1600 && r.h < 1200);
});

test("keeps the paper out when the margin would take it in", () => {
  const paper = [{ x: 150, y: 300 }, { x: 430, y: 320 }, { x: 445, y: 700 }, { x: 120, y: 690 }];
  const r = garmentCrop(garment, paper, 1600, 1200)!;
  assert.ok(r.x >= 445, `crop starts at ${r.x}, inside the paper`);
  assert.ok(r.x <= 500, "every garment tap stays in");
});

test("stays inside the image and needs two points", () => {
  const r = garmentCrop([{ x: 5, y: 5 }, { x: 1590, y: 1190 }], [], 1600, 1200)!;
  assert.deepEqual([r.x, r.y, r.x + r.w, r.y + r.h], [0, 0, 1600, 1200]);
  assert.equal(garmentCrop([{ x: 5, y: 5 }], [], 100, 100), null);
});
