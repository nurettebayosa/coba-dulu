import { test } from "node:test";
import assert from "node:assert/strict";
import { tryonTitle } from "../src/lib/title.ts";

test("keeps a title that already names the garment", () => {
  assert.equal(tryonTitle("Grey cropped wool blazer", "outer"), "Grey cropped wool blazer");
  assert.equal(tryonTitle("Kemeja flanel kotak", "top"), "Kemeja flanel kotak");
});
test("adds the garment type when the title lacks it", () => {
  assert.equal(tryonTitle("Vintage 90s, kondisi 9/10", "outer"), "Vintage 90s, kondisi 9/10 (jacket)");
  assert.equal(tryonTitle("  ", "skirt"), "skirt");
});
test("stays within Clothsy's 120 characters", () => {
  assert.ok(tryonTitle("x".repeat(200), "dress").length <= 120);
  assert.ok(tryonTitle("x".repeat(200), "dress").endsWith("(dress)"));
});
