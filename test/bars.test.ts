import assert from "node:assert/strict";
import { test } from "node:test";
import { invert, mat4, multiply, orbitView, perspective, rayBox } from "../src/core/math.ts";
import { barSpans } from "../src/geometry/bars.ts";

const bars = [
  { x: 0, z: 0, series: 1, value: 30 },
  { x: 0, z: 0, series: 0, value: 10 },
  { x: 0, z: 0, series: 2, value: -5 },
];
const counts = { x: 1, z: 1, series: 3 };
const heights = (mode: "grouped" | "stacked" | "percent") => barSpans(bars, counts, mode, 0.5).map((s) => [s.from, s.to]);

test("stacks follow series order, negatives go down, percent sums to 100", () => {
  assert.deepEqual(heights("grouped"), [[0, 30], [0, 10], [0, -5]]);
  assert.deepEqual(heights("stacked"), [[10, 40], [0, 10], [0, -5]]);
  const percent = heights("percent").map(([a, b]) => Math.abs(b! - a!));
  assert.ok(Math.abs(percent.reduce((p, q) => p + q) - 100) < 1e-9);
});

test("grouped bars share the slot side by side without overlap", () => {
  const spans = barSpans(bars, counts, "grouped", 0.6).sort((a, b) => a.x0 - b.x0);
  assert.ok(Math.abs(spans[0]!.x0 - -0.6) < 1e-9 && Math.abs(spans[2]!.x1 - 0.6) < 1e-9);
  assert.ok(Math.abs(spans[0]!.x1 - spans[1]!.x0) < 1e-9);
});

test("a matrix times its inverse is the identity, and rays hit boxes", () => {
  const m = multiply(mat4(), perspective(mat4(), 0.6, 1.5, 0.1, 50), orbitView(mat4(), 0.5, 0.4, 6));
  const inverse = mat4();
  assert.ok(invert(inverse, m));
  const identity = multiply(mat4(), m, inverse);
  identity.forEach((v, i) => assert.ok(Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-4));
  assert.ok(!invert(mat4(), new Float32Array(16)));
  assert.equal(rayBox([0, 0, 5], [0, 0, -1], [-1, -1, -1, 1, 1, 1]), 4);
  assert.equal(rayBox([3, 0, 5], [0, 0, -1], [-1, -1, -1, 1, 1, 1]), Infinity);
});
