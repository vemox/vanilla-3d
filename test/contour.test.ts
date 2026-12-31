import assert from "node:assert/strict";
import { test } from "node:test";
import { placeLabels } from "../src/features/labels.ts";
import { contourSegments } from "../src/geometry/contour.ts";
import { toGrid } from "../src/geometry/grid.ts";

const domains = [[-1, 1], [-1, 1], [-1, 1]] as const;
const segments = (values: number[], level: number): number[][] => {
  const [data] = contourSegments(toGrid({ x: [-1, 1], z: [-1, 1], values }), [level], domains);
  return Array.from({ length: data!.length / 6 }, (_, i) => Array.from(data!.slice(i * 6, i * 6 + 6)));
};

test("a slope gives one segment at the interpolated position and the level height", () => {
  assert.deepEqual(segments([-1, 1, -1, 1], 0.5), [[0.5, 0.5, -1, 0.5, 0.5, 1]]);
});

test("a saddle gives two segments that follow the centre value", () => {
  const low = segments([1, -1, -1, 1], 0.5);
  const high = segments([1, -1, -1, 1], -0.5);
  assert.equal(low.length, 2);
  assert.equal(high.length, 2);
  assert.deepEqual(low[0], [-0.5, 0.5, -1, -1, 0.5, -0.5]);
  assert.deepEqual(high[0], [0.5, -0.5, -1, 1, -0.5, -0.5]);
});

test("holes, flat cells and levels outside the data give nothing", () => {
  assert.equal(segments([NaN, 1, -1, 1], 0).length, 0);
  assert.equal(segments([1, 1, 1, 1], 1).length, 0);
  assert.equal(segments([-1, 1, -1, 1], 2).length, 0);
});

test("neighbouring cells meet at exactly the same point", () => {
  const grid = toGrid({ x: [0, 1, 3], z: [0, 1], values: [0, 2, 4, 1, 3, 9] });
  const [data] = contourSegments(grid, [2.5], [[0, 3], [0, 9], [0, 1]]);
  const ends = Array.from({ length: data!.length / 3 }, (_, i) => data!.slice(i * 3, i * 3 + 3).join());
  assert.ok(new Set(ends).size < ends.length);
});

test("labels keep clear of boxes that are already taken", () => {
  const taken = [{ x: 50, y: 50, text: "a", priority: 1, left: 40, top: 40, width: 20, height: 20 }];
  const placed = placeLabels(
    [{ x: 50, y: 50, text: "b", priority: 2 }, { x: 120, y: 50, text: "c", priority: 1 }],
    () => 20, 10, { width: 200, height: 100 }, 1, taken,
  );
  assert.deepEqual(placed.map((p) => p.text), ["c"]);
});
