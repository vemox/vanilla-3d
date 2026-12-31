import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { parametric, sheet } from "../geometry/shapes.ts";
import { valueColor } from "../geometry/surfaceDraw.ts";

export interface ParametricSurface3DRow {
  id?: string | number;
  major?: number;
  minor?: number;
  twist?: number;
}
export type ParametricSurface3DOptions = FigureOptions<readonly ParametricSurface3DRow[]> & { surface?: (u: number, v: number, row: ParametricSurface3DRow) => [number, number, number]; segments?: number };
export type ParametricSurface3DHandle = FigureHandle<ParametricSurface3DRow, readonly ParametricSurface3DRow[], ParametricSurface3DOptions>;

export function parametricSurface3D(container: HTMLElement, options: ParametricSurface3DOptions = {}): ParametricSurface3DHandle {
  return figure(container, options, {
    name: "3D parametric surface",
    equal: true,
    build(rows, draw, o) {
      const shape = o.surface ?? ((u: number, v: number, row: ParametricSurface3DRow): [number, number, number] => {
        const major = row.major ?? 2, minor = row.minor ?? 0.7, a = u * Math.PI * 2, b = v * Math.PI * 2 + a * (row.twist ?? 0);
        return [(major + minor * Math.cos(b)) * Math.cos(a), minor * Math.sin(b), (major + minor * Math.cos(b)) * Math.sin(a)];
      });
      const n = o.segments ?? 48;
      for (const row of rows) {
        const grid = parametric(n, n, (u, v) => shape(u, v, row), [0, 1], [0, 1]);
        const color = valueColor(draw, grid), item = draw.item(row.key, row);
        sheet(draw, grid, (p) => color(p[1]), () => item);
      }
    },
  });
}
