import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sheet } from "../geometry/shapes.ts";
import { valueColor } from "../geometry/surfaceDraw.ts";

export interface BivariateNormal3DRow {
  mx: number;
  mz: number;
  sx: number;
  sz: number;
  rho: number;
  id?: string | number;
}
export type BivariateNormal3DOptions = FigureOptions<readonly BivariateNormal3DRow[]>;
export type BivariateNormal3DHandle = FigureHandle<BivariateNormal3DRow, readonly BivariateNormal3DRow[], BivariateNormal3DOptions>;

export function bivariateNormal3D(container: HTMLElement, options: BivariateNormal3DOptions = {}): BivariateNormal3DHandle {
  return figure(container, options, {
    name: "Bivariate normal surface",
    numbers: ["mx", "mz", "sx", "sz", "rho"],
    accepts: (row) => row.sx > 0 && row.sz > 0 && Math.abs(row.rho) < 1,
    build(rows, draw) {
      draw.names = ["x", "density", "z"];
      for (const row of rows) {
        const k = 1 - row.rho ** 2;
        const grid = Array.from({ length: 41 }, (_, j) => Array.from({ length: 41 }, (_, i): [number, number, number] => {
          const u = -3.5 + (i / 40) * 7, v = -3.5 + (j / 40) * 7;
          const density = Math.exp(-(u * u - 2 * row.rho * u * v + v * v) / (2 * k)) / (2 * Math.PI * row.sx * row.sz * Math.sqrt(k));
          return [row.mx + u * row.sx, density, row.mz + v * row.sz];
        }));
        const color = valueColor(draw, grid), item = draw.item(row.key, row);
        sheet(draw, grid, (p) => color(p[1]), () => item);
      }
    },
  });
}
