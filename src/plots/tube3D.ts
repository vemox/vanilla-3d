import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { groupBy } from "../geometry/stats.ts";
import { spline, tube } from "../geometry/shapes.ts";

export type Tube3DRow = XYZ;
export type Tube3DOptions = FigureOptions<readonly Tube3DRow[]> & { radius?: number };
export type Tube3DHandle = FigureHandle<Tube3DRow, readonly Tube3DRow[], Tube3DOptions>;

export function tube3D(container: HTMLElement, options: Tube3DOptions = {}): Tube3DHandle {
  return figure(container, options, {
    name: "3D tube plot",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      for (const [name, list] of groupBy(rows, (r) => String(r.series ?? 0)))
        tube(draw, spline(list.map((r) => [r.x, r.y, r.z])), o.radius ?? 0.12, draw.series(list[0]!.series), draw.item(`series ${name}`, { series: name, points: list.length }));
    },
  });
}
