import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { isMesh, vertex } from "../geometry/meshData.ts";
import { size, sub } from "../geometry/vec.ts";
import { extent } from "../geometry/stats.ts";

export interface MeshDiff3DRow {
  id: string | number;
  positions: number[];
  indices: number[];
  reference: number[];
}
export type MeshDiff3DOptions = FigureOptions<readonly MeshDiff3DRow[]> & { exaggeration?: number };
export type MeshDiff3DHandle = FigureHandle<MeshDiff3DRow, readonly MeshDiff3DRow[], MeshDiff3DOptions>;

export function meshDiff3D(container: HTMLElement, options: MeshDiff3DOptions = {}): MeshDiff3DHandle {
  return figure(container, options, {
    name: "3D mesh difference",
    accepts: (row) => isMesh(row) && row.reference?.length === row.positions.length,
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const other = { ...row, positions: row.reference };
        const count = row.positions.length / 3;
        const distance = Array.from({ length: count }, (_, i) => size(sub(vertex(row, i), vertex(other, i))));
        const [, max] = extent(distance);
        const k = o.exaggeration ?? 1;
        const at = (i: number) => {
          const a = vertex(other, i), b = vertex(row, i);
          return [0, 1, 2].map((n) => a[n]! + (b[n]! - a[n]!) * k) as [number, number, number];
        };
        for (let t = 0; t < row.indices.length; t += 3) {
          const ids = [row.indices[t]!, row.indices[t + 1]!, row.indices[t + 2]!];
          const item = draw.item(`face ${t / 3}`, { face: t / 3, difference: ids.reduce((s, i) => s + distance[i]!, 0) / 3 });
          const color = (i: number) => draw.ramp(distance[i]! / (max || 1));
          draw.triangle(at(ids[0]!), at(ids[1]!), at(ids[2]!), [color(ids[0]!), color(ids[1]!), color(ids[2]!)], item);
        }
      }
    },
  });
}
