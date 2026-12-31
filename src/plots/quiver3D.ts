import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample } from "../geometry/field.ts";
import { arrow } from "../geometry/shapes.ts";
import { add, times, size } from "../geometry/vec.ts";
import { extent } from "../geometry/stats.ts";

export type Quiver3DRow = Sample;
export type Quiver3DOptions = FigureOptions<readonly Quiver3DRow[]> & { scale?: number };
export type Quiver3DHandle = FigureHandle<Quiver3DRow, readonly Quiver3DRow[], Quiver3DOptions>;

export function quiver3D(container: HTMLElement, options: Quiver3DOptions = {}): Quiver3DHandle {
  return figure(container, options, {
    name: "3D quiver plot",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw, o) {
      const [, max] = extent(rows.map((r) => size([r.u, r.v, r.w])));
      const span = Math.max(1e-9, ...[0, 1, 2].map((a) => {
        const [low, high] = extent(rows.map((r) => [r.x, r.y, r.z][a]!));
        return high - low;
      }));
      const scale = o.scale ?? span / (Math.cbrt(rows.length) || 1) / (max || 1);
      for (const row of rows) {
        const from: [number, number, number] = [row.x, row.y, row.z], length = size([row.u, row.v, row.w]);
        arrow(draw, from, add(from, times([row.u, row.v, row.w], scale)), span * 0.012, draw.ramp(length / (max || 1)), draw.item(row.key, row));
      }
    },
  });
}
