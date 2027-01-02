import { mesh, type Grid, type Mesh, VERTEX } from "./grid.ts";

function curve(at: readonly number[], values: ArrayLike<number>, steps: number): number[] {
  const slope = (i: number): number => {
    const before = (values[i]! - values[i - 1]!) / (at[i]! - at[i - 1]!);
    const after = (values[i + 1]! - values[i]!) / (at[i + 1]! - at[i]!);
    if (Number.isNaN(before)) return Number.isNaN(after) ? 0 : after;
    if (Number.isNaN(after)) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  const out: number[] = [];
  for (let i = 0; i + 1 < at.length; i++) {
    const width = at[i + 1]! - at[i]!, a = values[i]!, b = values[i + 1]!;
    const from = slope(i) * width, to = slope(i + 1) * width;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push(s === 0 ? a : a * (2 * t3 - 3 * t2 + 1) + from * (t3 - 2 * t2 + t) + b * (3 * t2 - 2 * t3) + to * (t3 - t2));
    }
  }
  out.push(values[at.length - 1]!);
  return out;
}

export function refine(coarse: Mesh, detail = 192): Mesh {
  const v = coarse.vertices, total = v.length / VERTEX;
  let nx = 0;
  while (nx < total && v[nx * VERTEX + 7] === 0) nx++;
  const nz = nx ? total / nx : 0;
  const steps = Math.min(8, Math.floor(detail / Math.max(1, nx - 1, nz - 1)));
  if (nx < 2 || nz < 2 || steps < 2 || coarse.indices.length !== (nx - 1) * (nz - 1) * 6) return coarse;
  const x = Array.from({ length: nx }, (_, i) => v[i * VERTEX]!);
  const z = Array.from({ length: nz }, (_, j) => v[j * nx * VERTEX + 2]!);
  const across = z.map((_, j) => curve(x, x.map((_, i) => v[(j * nx + i) * VERTEX + 1]!), steps));
  const columns = across[0]!.map((_, i) => curve(z, across.map((row) => row[i]!), steps));
  const spread = (at: readonly number[]): number[] =>
    Array.from({ length: (at.length - 1) * steps + 1 }, (_, i) => {
      const k = Math.min(at.length - 2, Math.floor(i / steps));
      return at[k]! + (at[k + 1]! - at[k]!) * (i / steps - k);
    });
  const fine: Grid = { x: spread(x), z: spread(z), rows: [] };
  fine.rows = fine.z.map((_, j) => Float64Array.from(columns, (column) => column[j]!));
  const out = mesh(fine, [[-1, 1], [-1, 1], [-1, 1]]);
  for (let o = 0; o < out.vertices.length; o += VERTEX) {
    out.vertices[o + 6]! /= steps;
    out.vertices[o + 7]! /= steps;
  }
  return out;
}
