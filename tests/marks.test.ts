import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPiece } from "../server/pieces.ts";

const base = { title: "Denim jacket", kind: "outer", price: 120000, seller: { name: "Lemari Nina" },
  sizes: { chest: { cm: 52 }, length: { cm: 60 } } };

test("keeps the line of each measured size, rounded, inside the photo", () => {
  const r = cleanPiece({ ...base, marks: { chest: [10.123, 40, 80, 40.06], length: [30, 10, 30, 90] } });
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.piece.marks, { chest: [10.1, 40, 80, 40.1], length: [30, 10, 30, 90] });
});

test("drops lines for sizes that weren't measured, outside the photo, or malformed", () => {
  const r = cleanPiece({ ...base, marks: { chest: [10, 40, 120, 40], length: [30, 10, 30], sleeve: [1, 2, 3, 4], waist: "x" } });
  assert.ok(r.ok);
  assert.equal(r.ok && r.piece.marks, undefined);
});
