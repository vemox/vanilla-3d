import type { Rgba } from "../core/theme.ts";
import type { Draw, Vec } from "./draw.ts";
import { extent } from "./stats.ts";

export interface MeshData {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
  values?: ArrayLike<number>;
}

export interface MeshRow {
  id: string | number;
  positions: number[];
  indices: number[];
  values?: number[];
}

export function meshRows(data: MeshData): MeshRow[] {
  return [{ id: "mesh", positions: Array.from(data.positions), indices: Array.from(data.indices), ...(data.values ? { values: Array.from(data.values) } : {}) }];
}

export const isMesh = (row: MeshRow): boolean =>
  Array.isArray(row.positions) && Array.isArray(row.indices) && row.positions.length % 3 === 0 &&
  row.indices.every((i) => i >= 0 && i < row.positions.length / 3);

export const vertex = (row: MeshRow, i: number): Vec => [row.positions[i * 3]!, row.positions[i * 3 + 1]!, row.positions[i * 3 + 2]!];

export function drawMesh(draw: Draw, row: MeshRow, color: (vertex: number) => Rgba, item = -1, wire = false): void {
  for (let t = 0; t + 2 < row.indices.length; t += 3) {
    const [a, b, c] = [row.indices[t]!, row.indices[t + 1]!, row.indices[t + 2]!];
    const [p, q, r] = [vertex(row, a), vertex(row, b), vertex(row, c)];
    if (wire) {
      draw.line(p, q, { color: color(a), width: 1 }, item);
      draw.line(q, r, { color: color(b), width: 1 }, item);
      draw.line(r, p, { color: color(c), width: 1 }, item);
    } else draw.triangle(p, q, r, [color(a), color(b), color(c)], item);
  }
}

export function byValue(draw: Draw, row: MeshRow, fallback: number = 1): (vertex: number) => Rgba {
  const values = row.values ?? Array.from({ length: row.positions.length / 3 }, (_, i) => row.positions[i * 3 + fallback]!);
  const [low, high] = extent(values);
  return (i) => draw.ramp((values[i]! - low) / (high - low || 1));
}
