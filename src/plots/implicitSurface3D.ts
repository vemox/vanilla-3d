import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { isosurface } from "../geometry/isosurface.ts";

export interface ImplicitSurface3DRow {
  id?: string | number;
  level?: number;
  radius?: number;
  tube?: number;
}
export type ImplicitSurface3DOptions = FigureOptions<readonly ImplicitSurface3DRow[]> & { fn?: (x: number, y: number, z: number, row: ImplicitSurface3DRow) => number; span?: number; resolution?: number };
export type ImplicitSurface3DHandle = FigureHandle<ImplicitSurface3DRow, readonly ImplicitSurface3DRow[], ImplicitSurface3DOptions>;

export function implicitSurface3D(container: HTMLElement, options: ImplicitSurface3DOptions = {}): ImplicitSurface3DHandle {
  return figure(container, options, {
    name: "3D implicit surface",
    equal: true,
    build(rows, draw, o) {
      const fn = o.fn ?? ((x: number, y: number, z: number, row: ImplicitSurface3DRow) =>
        (Math.hypot(x, z) - (row.radius ?? 2)) ** 2 + y * y - (row.tube ?? 0.7) ** 2);
      const span = o.span ?? 3.2, n = o.resolution ?? 36;
      const world = (v: number) => -span + (v / (n - 1)) * span * 2;
      rows.forEach((row, index) => {
        const item = draw.item(row.key, row);
        for (const triangle of isosurface([n, n, n], (i, j, k) => fn(world(i), world(j), world(k), row), row.level ?? 0)) {
          const [a, b, c] = triangle.map((p) => p.map(world) as [number, number, number]);
          draw.triangle(a!, b!, c!, draw.series(index), item);
        }
      });
    },
  });
}
