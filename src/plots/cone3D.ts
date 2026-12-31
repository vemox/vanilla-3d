import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample } from "../geometry/field.ts";
import { cone } from "../geometry/shapes.ts";
import { add, times, size, sub, unit } from "../geometry/vec.ts";
import { extent } from "../geometry/stats.ts";

export type Cone3DRow = Sample;
export type Cone3DOptions = FigureOptions<readonly Cone3DRow[]> & { scale?: number };
export type Cone3DHandle = FigureHandle<Cone3DRow, readonly Cone3DRow[], Cone3DOptions>;

export function cone3D(container: HTMLElement, options: Cone3DOptions = {}): Cone3DHandle {
  return figure(container, options, {
    name: "3D cone plot",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw, o) {
      const [, max] = extent(rows.map((r) => size([r.u, r.v, r.w])));
      const span = Math.max(1e-9, ...[0, 1, 2].map((a) => {
        const [low, high] = extent(rows.map((r) => [r.x, r.y, r.z][a]!));
        return high - low;
      }));
      const reach = (o.scale ?? 1) * (span / (Math.cbrt(rows.length) || 1));
      for (const row of rows) {
        const length = size([row.u, row.v, row.w]);
        if (!length) continue;
        const direction = unit([row.u, row.v, row.w]), middle: [number, number, number] = [row.x, row.y, row.z];
        const half = times(direction, (reach * (0.3 + (0.7 * length) / (max || 1))) / 2);
        cone(draw, sub(middle, half), add(middle, half), reach * 0.18, draw.ramp(length / (max || 1)), draw.item(row.key, row), 10);
      }
    },
  });
}
