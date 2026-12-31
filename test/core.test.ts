import assert from "node:assert/strict";
import { test } from "node:test";
import { OrbitCamera } from "../src/core/camera.ts";
import { deviceSize } from "../src/core/device.ts";
import { mat4, multiply, orbitView, perspective, project, type Vec3 } from "../src/core/math.ts";
import { prng } from "../src/core/prng.ts";
import { BoundedQueue } from "../src/core/queue.ts";
import { eachRow } from "../src/core/rows.ts";
import { niceDomain, tickFormatter, ticks, updateDomain } from "../src/core/scale.ts";
import { PointStore } from "../src/core/store.ts";
import { parseValue, resolveStyle, VARS, type Rgba } from "../src/core/theme.ts";
import { axesGeometry } from "../src/features/axes.ts";
import { placeLabels } from "../src/features/labels.ts";

const parse = (v: string): Rgba | null => (/^#[0-9a-f]{6}/.test(v) ? [parseInt(v.slice(1, 3), 16) / 255, 0, 0, 1] : null);
const drain = <T>(q: BoundedQueue<T>): T[] => {
  const out: T[] = [];
  q.drain((r) => out.push(r));
  return out;
};

test("ticks and domains are nice", () => {
  assert.deepEqual(ticks(0, 10), [0, 2, 4, 6, 8, 10]);
  assert.deepEqual(ticks(0, 12.5), [0, 2.5, 5, 7.5, 10, 12.5]);
  assert.deepEqual(ticks(0, 1), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.deepEqual(niceDomain(3, 3), [1, 5]);
  assert.equal(tickFormatter(2.5, "en")(5), "5.0");
  assert.equal(tickFormatter(0.2, "en")(1), "1.0");
});

test("a domain grows at once and shrinks with hysteresis", () => {
  const d = updateDomain(null, 0, 10);
  assert.equal(updateDomain(d, 1, 8), d);
  assert.deepEqual(updateDomain(d, 0, 12), [0, 12.5]);
  assert.notEqual(updateDomain(d, 0, 4), d);
});

test("the queue honours each overflow policy and counts what it loses", () => {
  const oldest = new BoundedQueue<number>(3);
  [1, 2, 3, 4, 5].forEach((v) => oldest.push(v));
  assert.deepEqual(drain(oldest), [3, 4, 5]);
  assert.equal(oldest.counters.dropped, 2);

  const newest = new BoundedQueue<number>(2, "drop-newest");
  [1, 2, 3].forEach((v) => newest.push(v));
  assert.deepEqual(drain(newest), [1, 2]);

  const sum = new BoundedQueue<number>(2, "aggregate", (a, b) => (b > 9 ? null : a + b));
  [1, 2, 3].forEach((v) => sum.push(v));
  assert.equal(sum.counters.aggregated, 1);
  sum.push(10); // cannot be merged, so the oldest goes
  assert.deepEqual(drain(sum), [5, 10]);
  assert.equal(sum.counters.dropped, 1);

  const strict = new BoundedQueue<number>(1, "error");
  strict.push(1);
  assert.throws(() => strict.push(2), { code: "queue-overflow" });
});

test("a ring evicts the oldest row and reports both dirty ranges on wrap", () => {
  const s = new PointStore(3000);
  for (let i = 0; i < 2999; i++) s.add(i, 0, 0, 0, 1, i);
  s.takeDirty();
  for (let i = 2999; i < 3002; i++) s.add(i, 0, 0, 0, 1, i);
  assert.deepEqual(s.takeDirty(), [[2999, 3000], [0, 2]]);
  assert.equal(s.alive, 3000);
  assert.equal(s.evicted, 2);
  assert.equal(s.slotOf(0), undefined);
  assert.deepEqual(s.bounds(), [2, 0, 0, 3001, 0, 0]);
});

test("a growing store reuses removed slots and keeps bounds right", () => {
  const s = new PointStore();
  for (let i = 0; i < 2500; i++) s.add(i, -i, 1, 0, 1, i);
  assert.ok(s.remove(2499));
  assert.equal(s.bounds()![3], 2498);
  s.add(5, 5, 5, 0, 1, "new");
  assert.equal(s.slotOf("new"), 2499);
  s.clear();
  assert.equal(s.bounds(), null);
});

test("insertion order survives ring wrap and slot reuse", () => {
  const ring = new PointStore(3);
  for (const id of ["a", "b", "c", "d"]) ring.add(0, 0, 0, 0, 1, id);
  assert.deepEqual(ring.inOrder().map((s) => ring.ids[s]), ["b", "c", "d"]);
  const store = new PointStore();
  for (const id of ["a", "b", "c"]) store.add(0, 0, 0, 0, 1, id);
  store.remove("b");
  store.add(0, 0, 0, 0, 1, "d");
  assert.deepEqual(store.inOrder().map((s) => store.ids[s]), ["a", "c", "d"]);
});

test("timestamps keep their precision relative to the origin", () => {
  const s = new PointStore();
  s.add(1_800_000_000_000, 0, 0, 0, 1);
  s.add(1_800_000_000_001, 0, 0, 0, 1);
  assert.equal(s.positions[3], 1);
});

test("rows are validated, columns must match", () => {
  const out: number[] = [];
  const skipped = eachRow([{ x: 1, y: 2, z: 3 }, { x: NaN, y: 0, z: 0 }, null], (r) => out.push(r.x));
  assert.deepEqual([out, skipped], [[1], 2]);
  assert.equal(eachRow({ x: new Float32Array([1, 2]), y: [1, 2], z: [1, 2] }, () => {}), 0);
  assert.throws(() => eachRow({ x: [1], y: [1, 2], z: [1] }, () => {}), { code: "length-mismatch" });
});

test("style precedence: option, --v3d-, --charts-, theme; invalid values are ignored", () => {
  const props: Record<string, string> = {
    "--v3d-background": "nonsense", "--charts-background": "#220000", "--v3d-point-size": "900px", "--charts-foreground": "#110000",
  };
  const style = resolveStyle((n) => props[n] ?? "", "light", parse, { foreground: "#330000" });
  assert.equal(style.background[0], 0x22 / 255);
  assert.equal(style.foreground[0], 0x33 / 255);
  assert.equal(style["point-size"], 64);
  assert.equal(style["font-size"], 12);
  assert.equal(parseValue(VARS["font-family"], "a;}", parse), null);
});

test("projection puts the orbit centre in the middle", () => {
  const m = multiply(mat4(), perspective(mat4(), 0.6, 2, 0.1, 100), orbitView(mat4(), 0.7, 0.3, 5));
  const out: Vec3 = [0, 0, 0];
  assert.ok(project(out, m, 0, 0, 0, 200, 100));
  assert.ok(Math.abs(out[0] - 100) < 1e-3 && Math.abs(out[1] - 50) < 1e-3);
  assert.ok(!project(out, m, 100, 0, 100, 200, 100));
});

test("the camera spring takes the same path at any refresh rate", () => {
  const run = (hz: number): number => {
    const camera = new OrbitCamera({ azimuth: 0, elevation: 0, distance: 5 });
    camera.set({ azimuth: 90 });
    for (let i = 0; i < hz / 10; i++) camera.step(1 / hz);
    return camera.state.azimuth;
  };
  assert.ok(Math.abs(run(60) - run(120)) < 1e-9);
  assert.ok(run(60) > 0 && run(60) < 90);
});

test("a device box in CSS pixels is not trusted", () => {
  assert.equal(deviceSize(100.5, 126, 1.25), 126);
  assert.equal(deviceSize(874, 874, 2), 1748);
  assert.equal(deviceSize(874, undefined, 1.5), 1311);
});

test("labels do not overlap or leave the plot", () => {
  const placed = placeLabels(
    [{ x: 50, y: 50, text: "a", priority: 1 }, { x: 51, y: 50, text: "b", priority: 2 }, { x: 1, y: 1, text: "c", priority: 1 }],
    () => 20, 12, { width: 100, height: 100 }, 1,
  );
  assert.deepEqual(placed.map((p) => p.text), ["b"]);
});

test("axes: nine box edges, finite geometry, one title per axis", () => {
  const axis = (label: string) => ({ label, domain: [0, 10] as [number, number] });
  const g = axesGeometry([axis("x"), axis("y"), axis("z")], [1, 1, 1]);
  assert.equal(g.edges.length / 6, 9);
  assert.ok(g.grid.every(Number.isFinite));
  assert.equal(g.labels.filter((l) => l.priority === 2).length, 3);
});

test("the generator is seeded", () => {
  assert.equal(prng(3)(), prng(3)());
  assert.notEqual(prng(3)(), prng(4)());
});
