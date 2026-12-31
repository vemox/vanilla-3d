import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { sphere } from "../geometry/shapes.ts";

export type Lollipop3DRow = XYZ;
export type Lollipop3DOptions = FigureOptions<readonly Lollipop3DRow[]> & { base?: number; radius?: number };
export type Lollipop3DHandle = FigureHandle<Lollipop3DRow, readonly Lollipop3DRow[], Lollipop3DOptions>;

export function lollipop3D(container: HTMLElement, options: Lollipop3DOptions = {}): Lollipop3DHandle {
  return figure(container, options, {
    name: "3D lollipop plot",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      const radius = o.radius ?? 0.18;
      for (const row of rows) {
        const item = draw.item(row.key, row);
        draw.line([row.x, o.base ?? 0, row.z], [row.x, row.y, row.z], { color: draw.style["axis-color"], width: draw.style["line-width"] * 2 }, item);
        sphere(draw, [row.x, row.y, row.z], radius * Math.sqrt(row.value ?? 1), draw.series(row.series), item, 10);
      }
    },
  });
}
