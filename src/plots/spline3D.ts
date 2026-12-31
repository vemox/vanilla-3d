import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { groupBy } from "../geometry/stats.ts";
import { spline } from "../geometry/shapes.ts";

export type Spline3DRow = XYZ;
export type Spline3DOptions = FigureOptions<readonly Spline3DRow[]>;
export type Spline3DHandle = FigureHandle<Spline3DRow, readonly Spline3DRow[], Spline3DOptions>;

export function spline3D(container: HTMLElement, options: Spline3DOptions = {}): Spline3DHandle {
  return figure(container, options, {
    name: "3D spline plot",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      for (const list of groupBy(rows, (r) => String(r.series ?? 0)).values()) {
        const curve = spline(list.map((r) => [r.x, r.y, r.z]));
        const color = draw.series(list[0]!.series);
        list.forEach((row, i) => {
          const item = draw.item(row.key, row);
          draw.point([row.x, row.y, row.z], { color }, item);
          if (list.length > 2) draw.path(curve.slice(i * 12, (i + 1) * 12 + 1), { color }, item);
          else if (list[i + 1]) draw.line(curve[i]!, curve[i + 1]!, { color }, item);
        });
      }
    },
  });
}
