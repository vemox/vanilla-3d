/** A height field: `values[row * columns + column]` is y at `(x[column], z[row])`. */
import { V3DError } from "../core/errors.ts";

export interface GridData {
  x: ArrayLike<number>;
  z: ArrayLike<number>;
  /** One array per z, or all rows in one flat array. NaN leaves a hole. */
  values: ArrayLike<number> | readonly ArrayLike<number>[];
}

export interface Grid {
  x: number[];
  z: number[];
  /** One array per z. */
  rows: Float64Array[];
}

const increasing = (list: ArrayLike<number>, name: string): number[] => {
  const out = Array.from(list);
  if (!out.every((v, i) => Number.isFinite(v) && (i === 0 || v > out[i - 1]!)))
    throw new V3DError("invalid-input", `"${name}" must hold finite, strictly increasing numbers`);
  return out;
};

export function toRow(values: ArrayLike<number>, columns: number): Float64Array {
  if (values.length !== columns) throw new V3DError("length-mismatch", `a row needs ${columns} values, got ${values.length}`);
  return Float64Array.from(values, (v) => (Number.isFinite(v) ? v : NaN));
}

export function toGrid(data: GridData): Grid {
  const x = increasing(data.x, "x"), z = increasing(data.z, "z");
  const values = data.values as ArrayLike<number | ArrayLike<number>>;
  if (typeof values[0] === "object") {
    if (values.length !== z.length) throw new V3DError("length-mismatch", `"values" needs ${z.length} rows`);
    return { x, z, rows: z.map((_, j) => toRow(values[j] as ArrayLike<number>, x.length)) };
  }
  const flat = values as ArrayLike<number>;
  if (flat.length !== x.length * z.length) throw new V3DError("length-mismatch", `"values" needs ${x.length * z.length} numbers`);
  return { x, z, rows: z.map((_, j) => toRow(Array.prototype.slice.call(flat, j * x.length, (j + 1) * x.length) as number[], x.length)) };
}

/** `[min, max]` of the finite values, or null. */
export function range(grid: Grid): [number, number] | null {
  let min = Infinity, max = -Infinity;
  for (const row of grid.rows)
    for (const v of row) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  return min <= max ? [min, max] : null;
}

/** Floats per vertex: position, normal, column, row. */
export const VERTEX = 8;

export interface Mesh {
  vertices: Float32Array;
  /** Three per triangle; triangles that touch a hole are left out. */
  indices: Uint32Array;
}

const scale = (v: number, [a, b]: readonly [number, number]): number => ((v - a) / (b - a || 1)) * 2 - 1;

/** Vertices in box coordinates, with normals from the neighbouring heights. */
export function mesh(grid: Grid, domains: readonly (readonly [number, number])[]): Mesh {
  const nx = grid.x.length, nz = grid.z.length;
  const vertices = new Float32Array(nx * nz * VERTEX);
  const px = grid.x.map((v) => scale(v, domains[0]!)), pz = grid.z.map((v) => scale(v, domains[2]!));
  const py = grid.rows.map((row) => Array.from(row, (v) => scale(v, domains[1]!)));
  const height = (i: number, j: number, fallback: number): number => {
    const v = py[j]?.[i];
    return v === undefined || Number.isNaN(v) ? fallback : v;
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const y = py[j]![i]!;
      const at = Number.isNaN(y) ? 0 : y;
      const dx = (px[Math.min(nx - 1, i + 1)]! - px[Math.max(0, i - 1)]!) || 1;
      const dz = (pz[Math.min(nz - 1, j + 1)]! - pz[Math.max(0, j - 1)]!) || 1;
      const sx = (height(i + 1, j, at) - height(i - 1, j, at)) / dx;
      const sz = (height(i, j + 1, at) - height(i, j - 1, at)) / dz;
      const length = Math.hypot(sx, 1, sz);
      vertices.set([px[i]!, at, pz[j]!, -sx / length, 1 / length, -sz / length, i, j], (j * nx + i) * VERTEX);
    }
  }
  const indices: number[] = [];
  for (let j = 0; j + 1 < nz; j++) {
    for (let i = 0; i + 1 < nx; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      const hole = (k: number): boolean => Number.isNaN(grid.rows[Math.floor(k / nx)]![k % nx]!);
      for (const [p, q, r] of [[a, c, b], [b, c, d]] as const) if (!hole(p) && !hole(q) && !hole(r)) indices.push(p, q, r);
    }
  }
  return { vertices, indices: new Uint32Array(indices) };
}

/** Grid lines along both directions, every `stride`-th one and always the last. */
export function wireSegments(m: Mesh, grid: Grid, stride: number): Float32Array {
  const nx = grid.x.length, nz = grid.z.length;
  const out: number[] = [];
  const picked = (n: number): number[] => {
    const list: number[] = [];
    for (let i = 0; i < n; i += stride) list.push(i);
    if (list.at(-1) !== n - 1) list.push(n - 1);
    return list;
  };
  const segment = (i: number, j: number, k: number, l: number): void => {
    if (Number.isNaN(grid.rows[j]![i]!) || Number.isNaN(grid.rows[l]![k]!)) return;
    for (const v of [j * nx + i, l * nx + k]) out.push(m.vertices[v * VERTEX]!, m.vertices[v * VERTEX + 1]!, m.vertices[v * VERTEX + 2]!);
  };
  for (const j of picked(nz)) for (let i = 0; i + 1 < nx; i++) segment(i, j, i + 1, j);
  for (const i of picked(nx)) for (let j = 0; j + 1 < nz; j++) segment(i, j, i, j + 1);
  return new Float32Array(out);
}

/** Distance along a ray to a triangle (Möller–Trumbore), or Infinity. */
export function rayTriangle(origin: readonly number[], direction: readonly number[], v: Float32Array, a: number, b: number, c: number): number {
  const e1x = v[b]! - v[a]!, e1y = v[b + 1]! - v[a + 1]!, e1z = v[b + 2]! - v[a + 2]!;
  const e2x = v[c]! - v[a]!, e2y = v[c + 1]! - v[a + 1]!, e2z = v[c + 2]! - v[a + 2]!;
  const [dx, dy, dz] = direction as [number, number, number];
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
  const det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-12) return Infinity;
  const tx = origin[0]! - v[a]!, ty = origin[1]! - v[a + 1]!, tz = origin[2]! - v[a + 2]!;
  const u = (tx * px + ty * py + tz * pz) / det;
  if (u < -1e-7 || u > 1 + 1e-7) return Infinity;
  const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
  const w = (dx * qx + dy * qy + dz * qz) / det;
  if (w < -1e-7 || u + w > 1 + 1e-7) return Infinity;
  const t = (e2x * qx + e2y * qy + e2z * qz) / det;
  return t > 0 ? t : Infinity;
}
