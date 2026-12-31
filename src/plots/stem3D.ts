import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";

export type Stem3DRow = XYZ;
export type Stem3DOptions = FigureOptions<readonly Stem3DRow[]> & { base?: number };
export type Stem3DHandle = FigureHandle<Stem3DRow, readonly Stem3DRow[], Stem3DOptions>;

export function stem3D(container: HTMLElement, options: Stem3DOptions = {}): Stem3DHandle {
  return figure(container, options, {
    name: "3D stem plot",
    numbers: ["x", "y", "z"],
    build(rows, draw, o) {
      const base = o.base ?? 0;
      for (const row of rows) {
        const item = draw.item(row.key, row);
        draw.line([row.x, base, row.z], [row.x, row.y, row.z], { color: draw.series(row.series) }, item);
        draw.point([row.x, row.y, row.z], { color: draw.series(row.series) }, item);
      }
    },
  });
}
