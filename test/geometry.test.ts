import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOBJ, parsePLY, parseSTL } from "../src/loaders/index.ts";
import { fibonacciSphere } from "../src/geometry/fibonacci.ts";
import { ranks } from "../src/geometry/layout.ts";
import { toGraph } from "../src/geometry/graph.ts";
import { earClip } from "../src/geometry/triangulate.ts";
import { mesh, toGrid, VERTEX } from "../src/geometry/grid.ts";
import { smoothNormals } from "../src/geometry/normals.ts";
import { refine } from "../src/geometry/refine.ts";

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

test("a refined surface keeps every sample, never overshoots and leaves holed data alone", () => {
  const domains = [[0, 3], [0, 10], [0, 2]] as const;
  const coarse = mesh(toGrid({ x: [0, 1, 2, 3], z: [0, 1, 2], values: [0, 0, 10, 10, 0, 0, 10, 10, 0, 0, 10, 10] }), domains);
  const fine = refine(coarse, 12);
  assert.ok(fine.indices.length > coarse.indices.length);
  const heights: number[] = [];
  for (let o = 0; o < fine.vertices.length; o += VERTEX) heights.push(fine.vertices[o + 1]!);
  assert.equal(Math.min(...heights), -1);
  assert.equal(Math.max(...heights), 1);
  for (let o = 0; o < coarse.vertices.length; o += VERTEX) {
    const [x, y, z, , , , i, j] = coarse.vertices.subarray(o, o + VERTEX);
    const same = [...Array(fine.vertices.length / VERTEX).keys()].find((k) => fine.vertices[k * VERTEX + 6] === i && fine.vertices[k * VERTEX + 7] === j)!;
    assert.deepEqual([...fine.vertices.subarray(same * VERTEX, same * VERTEX + 3)], [x, y, z]);
  }
  const holed = mesh(toGrid({ x: [0, 1, 2], z: [0, 1, 2], values: [1, 1, 1, 1, NaN, 1, 1, 1, 1] }), domains);
  assert.equal(refine(holed, 8), holed);
});

test("normals blend across a gentle fold and stay apart on a sharp edge", () => {
  const stride = 11;
  const pack = (corners: number[][]): Float32Array => Float32Array.from(corners.flatMap((p) => [...p, 1, 1, 1, 1, 1, 0, 0, 0]));
  const normalAt = (data: Float32Array, vertex: number): number[] => {
    const [x, y, z] = data.subarray(vertex * stride + 8, vertex * stride + 11);
    const length = Math.hypot(x!, y!, z!);
    return [x! / length, y! / length, z! / length];
  };
  const floor = [[0, 0, 0], [0, 0, 1], [1, 0, 0]];
  const gentle = pack([...floor, [0, 0, 0], [-1, 0.2, 0], [0, 0, 1]]);
  smoothNormals(gentle, stride, 7, 8);
  assert.ok(normalAt(gentle, 0)[0]! > 0.05);
  const sharp = pack([...floor, [0, 0, 0], [0, 1, 0], [0, 0, 1]]);
  smoothNormals(sharp, stride, 7, 8);
  assert.deepEqual(normalAt(sharp, 0).map(Math.round), [0, 1, 0]);
});
