import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sheet } from "../geometry/shapes.ts";
import { valueColor } from "../geometry/surfaceDraw.ts";

export interface RadialSurface3DRow {
  angle: number;
  values: number[];
  id?: string | number;
}
export type RadialSurface3DOptions = FigureOptions<readonly RadialSurface3DRow[]> & { radius?: number };
export type RadialSurface3DHandle = FigureHandle<RadialSurface3DRow, readonly RadialSurface3DRow[], RadialSurface3DOptions>;

export function radialSurface3D(container: HTMLElement, options: RadialSurface3DOptions = {}): RadialSurface3DHandle {
  return figure(container, options, {
    name: "3D radial surface",
    numbers: ["angle"],
    id: (row) => row.id ?? row.angle,
    accepts: (row) => Array.isArray(row.values),
    build(rows, draw, o) {
      const sorted = [...rows].sort((a, b) => a.angle - b.angle);
      if (sorted.length < 2) return;
      const grid = [...sorted, sorted[0]!].map((row) => row.values.map((value, i): [number, number, number] => {
        const r = ((i + 0.2) / row.values.length) * (o.radius ?? 5), a = (row.angle * Math.PI) / 180;
        return [Math.cos(a) * r, value, -Math.sin(a) * r];
      }));
      const color = valueColor(draw, grid);
      sheet(draw, grid, (p) => color(p[1]), (_, j) => draw.item(sorted[j % sorted.length]!.key, { angle: sorted[j % sorted.length]!.angle }));
    },
  });
}
