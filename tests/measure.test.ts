import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, homography, measureCm, orderCorners, rulerFromA4, rulerFromPaper, checkRuler, errorCm, type Pt, type Mat3 } from "../src/lib/measure.ts";

// A pretend camera: table millimetres -> photo pixels, with real perspective (the phone is tilted).
const table = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 800 }, { x: 0, y: 800 }];
const photo = [{ x: 180, y: 260 }, { x: 2860, y: 140 }, { x: 3020, y: 2900 }, { x: 60, y: 2700 }];
const camera: Mat3 = homography(table, photo);
const shoot = (mm: Pt) => apply(camera, mm);

// A4 sheet lying on the table at (600, 420) in portrait, and one at (80, 60) in landscape.
const portrait = [{ x: 600, y: 420 }, { x: 810, y: 420 }, { x: 810, y: 717 }, { x: 600, y: 717 }].map(shoot);
const landscape = [{ x: 80, y: 60 }, { x: 377, y: 60 }, { x: 377, y: 270 }, { x: 80, y: 270 }].map(shoot);

test("measures a 52 cm chest on a tilted photo to the millimetre", () => {
  const r = rulerFromA4(portrait);
  const cm = measureCm(r, shoot({ x: 40, y: 300 }), shoot({ x: 560, y: 300 }));
  assert.ok(Math.abs(cm - 52) < 0.05, `got ${cm}`);
});

test("works whatever order the corners are tapped in", () => {
  const shuffled = [portrait[2], portrait[0], portrait[3], portrait[1]];
  const cm = measureCm(rulerFromA4(shuffled), shoot({ x: 100, y: 100 }), shoot({ x: 100, y: 780 }));
  assert.ok(Math.abs(cm - 68) < 0.05, `got ${cm}`);
});

test("tells portrait from landscape paper", () => {
  const cm = measureCm(rulerFromA4(landscape), shoot({ x: 500, y: 50 }), shoot({ x: 500, y: 750 }));
  assert.ok(Math.abs(cm - 70) < 0.05, `got ${cm}`);
});

test("diagonal lines measure true too", () => {
  const cm = measureCm(rulerFromA4(portrait), shoot({ x: 0, y: 0 }), shoot({ x: 300, y: 400 }));
  assert.ok(Math.abs(cm - 50) < 0.05, `got ${cm}`);
});

test("orders corners clockwise from top-left", () => {
  const q = orderCorners([{ x: 10, y: 90 }, { x: 90, y: 10 }, { x: 10, y: 10 }, { x: 90, y: 90 }]);
  assert.deepEqual(q, [{ x: 10, y: 10 }, { x: 90, y: 10 }, { x: 90, y: 90 }, { x: 10, y: 90 }]);
});

test("refuses corners that don't outline a sheet", () => {
  assert.throws(() => orderCorners([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 20 }, { x: 30, y: 30 }]));
  assert.throws(() => orderCorners([{ x: 0, y: 0 }, { x: 10, y: 0 }]));
});

test("flags a tiny paper and a steep angle, passes a good photo", () => {
  assert.equal(checkRuler(rulerFromA4(portrait), 3024).ok, true);
  const tiny = rulerFromA4([{ x: 0, y: 0 }, { x: 21, y: 0 }, { x: 21, y: 30 }, { x: 0, y: 30 }]);
  assert.equal(checkRuler(tiny, 3024).ok, false);
  const steep = rulerFromA4([{ x: 100, y: 0 }, { x: 140, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }]);
  assert.match(checkRuler(steep, 3024).problems.join(" "), /angle/);
});

test("error bar is small on a good photo and grows on a small one", () => {
  const good = errorCm(rulerFromA4(portrait), shoot({ x: 40, y: 300 }), shoot({ x: 560, y: 300 }));
  assert.ok(good > 0 && good < 1, `good ${good}`);
  const s = 0.25, small = portrait.map(p => ({ x: p.x * s, y: p.y * s }));
  const worse = errorCm(rulerFromA4(small), shoot({ x: 40, y: 300 }), shoot({ x: 560, y: 300 }));
  assert.ok(worse > good, `${worse} vs ${good}`);
});

test("F4 paper measures true when chosen, and an overhead F4 sheet chosen as A4 is flagged", () => {
  // An F4 sheet photographed straight overhead at 2 px/mm.
  const f4 = [{ x: 100, y: 100 }, { x: 530, y: 100 }, { x: 530, y: 760 }, { x: 100, y: 760 }];
  const r = rulerFromPaper(f4, "f4");
  assert.ok(Math.abs(measureCm(r, { x: 600, y: 100 }, { x: 600, y: 1100 }) - 50) < 0.05);
  assert.equal(r.looksLike, undefined);
  assert.equal(rulerFromPaper(f4, "a4").looksLike, "f4");
  // A true A4 overhead is not flagged.
  assert.equal(rulerFromPaper([{ x: 0, y: 0 }, { x: 420, y: 0 }, { x: 420, y: 594 }, { x: 0, y: 594 }], "a4").looksLike, undefined);
});
