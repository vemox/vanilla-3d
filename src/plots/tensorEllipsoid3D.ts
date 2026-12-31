import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { eigen } from "../geometry/stats.ts";
import { ellipsoid } from "../geometry/shapes.ts";
import { times } from "../geometry/vec.ts";

export interface TensorEllipsoid3DRow {
  x: number;
  y: number;
  z: number;
  tensor: number[];
  id?: string | number;
}
export type TensorEllipsoid3DOptions = FigureOptions<readonly TensorEllipsoid3DRow[]> & { scale?: number };
export type TensorEllipsoid3DHandle = FigureHandle<TensorEllipsoid3DRow, readonly TensorEllipsoid3DRow[], TensorEllipsoid3DOptions>;

export function tensorEllipsoid3D(container: HTMLElement, options: TensorEllipsoid3DOptions = {}): TensorEllipsoid3DHandle {
  return figure(container, options, {
    name: "3D tensor ellipsoids",
    numbers: ["x", "y", "z"],
    accepts: (row) => Array.isArray(row.tensor) && row.tensor.length === 6 && row.tensor.every(Number.isFinite),
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const [xx, yy, zz, xy, xz, yz] = row.tensor as [number, number, number, number, number, number];
        const { values, vectors } = eigen([[xx, xy, xz], [xy, yy, yz], [xz, yz, zz]]);
        const axes = vectors.map((v, i) => times(v as [number, number, number], Math.abs(values[i]!) * (o.scale ?? 0.4)));
        const sorted = values.map(Math.abs).sort((a, b) => b - a);
        const anisotropy = (sorted[0]! - sorted[2]!) / (sorted[0]! || 1);
        ellipsoid(draw, [row.x, row.y, row.z], axes as [[number, number, number], [number, number, number], [number, number, number]], draw.ramp(anisotropy), draw.item(row.key, { x: row.x, y: row.y, z: row.z, anisotropy }), 10);
      }
    },
  });
}
