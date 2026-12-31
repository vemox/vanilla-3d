import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { parametric, sheet } from "../geometry/shapes.ts";

export interface ComplexSurface3DRow {
  id?: string | number;
  real?: number;
  imaginary?: number;
}
export type ComplexSurface3DOptions = FigureOptions<readonly ComplexSurface3DRow[]> & { fn?: (re: number, im: number, row: ComplexSurface3DRow) => [number, number]; span?: number };
export type ComplexSurface3DHandle = FigureHandle<ComplexSurface3DRow, readonly ComplexSurface3DRow[], ComplexSurface3DOptions>;

export function complexSurface3D(container: HTMLElement, options: ComplexSurface3DOptions = {}): ComplexSurface3DHandle {
  return figure(container, options, {
    name: "Complex function surface",
    build(rows, draw, o) {
      const span = o.span ?? 2;
      const fn = o.fn ?? ((re: number, im: number, row: ComplexSurface3DRow): [number, number] => {
        const a = re - (row.real ?? 0), b = im - (row.imaginary ?? 0);
        return [a * a - b * b - 1, 2 * a * b];
      });
      draw.names = ["real", "magnitude", "imaginary"];
      for (const row of rows) {
        const grid = parametric(48, 48, (re, im) => [re, Math.hypot(...fn(re, im, row)), im], [-span, span], [-span, span]);
        const item = draw.item(row.key, row);
        sheet(draw, grid, (p) => {
          const [u, v] = fn(p[0], p[2], row);
          return draw.ramp((Math.atan2(v, u) + Math.PI) / (Math.PI * 2));
        }, () => item);
      }
    },
  });
}
