import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOBJ, parsePLY, parseSTL } from "../src/loaders/index.ts";
import { fibonacciSphere } from "../src/geometry/fibonacci.ts";
import { ranks } from "../src/geometry/layout.ts";
import { toGraph } from "../src/geometry/graph.ts";
import { earClip } from "../src/geometry/triangulate.ts";

test("OBJ faces are fanned and negative indices count from the end", () => {
  const mesh = parseOBJ("v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf -4 -3 -2 -1\n");
  assert.deepEqual([...mesh.indices!], [0, 1, 2, 0, 2, 3]);
  assert.throws(() => parseOBJ("v 0 0 0\nf 1 2 3\n"), /bad face/);
});

test("ASCII STL shares equal vertices and rejects an empty file", () => {
  const facet = (a: string, b: string, c: string): string => `facet\nouter loop\nvertex ${a}\nvertex ${b}\nvertex ${c}\nendloop\nendfacet\n`;
  const mesh = parseSTL(`solid s\n${facet("0 0 0", "1 0 0", "0 1 0")}${facet("1 0 0", "1 1 0", "0 1 0")}endsolid s\n`);
  assert.equal(mesh.positions!.length, 12);
  assert.equal(mesh.indices!.length, 6);
  assert.throws(() => parseSTL("solid s\nendsolid s\n"), /no triangles/);
});

test("ASCII PLY reads properties by name and rejects binary", () => {
  const mesh = parsePLY("ply\nformat ascii 1.0\nelement vertex 3\nproperty float z\nproperty float x\nproperty float y\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n3 1 2\n0 0 0\n0 1 0\n3 0 1 2\n");
  assert.deepEqual([...mesh.positions!].slice(0, 3), [1, 2, 3]);
  assert.throws(() => parsePLY("ply\nformat binary_little_endian 1.0\nend_header\n"), /ASCII/);
});

test("ranks stay bounded on a cycle", () => {
  const graph = toGraph([
    { id: "a" },
    { id: "b" },
    { id: "c" },
    { source: "a", target: "b" },
    { source: "b", target: "c" },
    { source: "c", target: "a" },
  ]);
  assert.deepEqual(ranks(graph), [0, 1, 2]);
});

test("ear clipping covers a concave polygon with n - 2 triangles", () => {
  assert.equal(earClip([[0, 0], [2, 0], [2, 2], [1, 1], [0, 2]]).length, 3);
});

test("fibonacci sphere points lie on the radius", () => {
  for (const [x, y, z] of fibonacciSphere(20, 3)) assert.ok(Math.abs(Math.hypot(x, y, z) - 3) < 1e-9);
});
