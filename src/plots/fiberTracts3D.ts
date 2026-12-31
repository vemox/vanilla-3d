import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sub, unit } from "../geometry/vec.ts";

export interface FiberTracts3DRow {
  points: [number, number, number][];
  bundle?: number;
  id?: string | number;
}
export type FiberTracts3DOptions = FigureOptions<readonly FiberTracts3DRow[]>;
export type FiberTracts3DHandle = FigureHandle<FiberTracts3DRow, readonly FiberTracts3DRow[], FiberTracts3DOptions>;

export function fiberTracts3D(container: HTMLElement, options: FiberTracts3DOptions = {}): FiberTracts3DHandle {
  return figure(container, options, {
    name: "3D fiber tracts",
    accepts: (row) => Array.isArray(row.points) && row.points.every((p) => p.every(Number.isFinite)),
    equal: true,
    build(rows, draw) {
      for (const row of rows) {
        const item = draw.item(row.key, { id: row.id ?? row.key, points: row.points.length, bundle: row.bundle ?? 0 });
        for (let i = 1; i < row.points.length; i++) {
          const d = unit(sub(row.points[i]!, row.points[i - 1]!));
          draw.line(row.points[i - 1]!, row.points[i]!, { color: [Math.abs(d[0]), Math.abs(d[1]), Math.abs(d[2]), 1], width: 1.5 }, item);
        }
      }
    },
  });
}
