import { test } from "node:test";
import assert from "node:assert/strict";
import { Cloud, CHUNK, HIDDEN } from "../src/core/cloud.ts";

const ramp = (count: number, of: (i: number) => number): Float32Array => Float32Array.from({ length: count }, (_, i) => of(i));

test("every row of a large cloud is packed exactly once", () => {
  const count = CHUNK * 2 + 1234;
  const x = ramp(count, (i) => i), y = ramp(count, (i) => 7 - i), z = ramp(count, () => 5);
  const cloud = new Cloud({ x, y, z });
  assert.deepEqual(cloud.bounds, [0, 8 - count, 5, count - 1, 7, 5]);
  const out = new Uint16Array(CHUNK * 4);
  let total = 0;
  for (let chunk = 0; chunk < cloud.chunks; chunk++) {
    const n = cloud.pack(chunk, out);
    assert.ok(n <= CHUNK);
    total += n;
  }
  assert.equal(total, count);
  const seen: number[] = [];
  cloud.sample((row) => seen.push(row));
  assert.ok(seen.length <= CHUNK && seen[0] === 0 && new Set(seen).size === seen.length);
});

test("rows outside the bounds or without a number are hidden", () => {
  const cloud = new Cloud({ x: [0, 1, NaN, 9], y: [0, 1, 1, 1], z: [0, 1, 1, 1], series: [0, 13, 0, 0], bounds: [0, 0, 0, 1, 1, 1] });
  const out = new Uint16Array(16);
  cloud.pack(0, out);
  assert.deepEqual([...out.slice(0, 8)], [0, 0, 0, 0, 65535, 65535, 65535, 1]);
  assert.deepEqual([out[11], out[15]], [HIDDEN, HIDDEN]);
});

test("infinities do not stretch the bounds", () => {
  assert.deepEqual(new Cloud({ x: [1, Infinity, 3], y: [1, 2, 3], z: [NaN, 2, 2] }).bounds, [1, 1, 2, 3, 3, 2]);
  assert.equal(new Cloud({ x: [], y: [], z: [] }).bounds, null);
});

test("columns of different lengths and bad bounds are typed errors", () => {
  assert.throws(() => new Cloud({ x: [1], y: [1, 2], z: [1] }), { code: "length-mismatch" });
  assert.throws(() => new Cloud({ x: [1], y: [1], z: [1], series: [] }), { code: "length-mismatch" });
  assert.throws(() => new Cloud({ x: [1], y: [1], z: [1], bounds: [0, 0, 0] }), { code: "invalid-input" });
  assert.throws(() => new Cloud({} as never), { code: "invalid-input" });
});
