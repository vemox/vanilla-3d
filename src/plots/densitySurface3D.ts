import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { extent, bandwidth } from "../geometry/stats.ts";
import { sheet } from "../geometry/shapes.ts";
import { valueColor } from "../geometry/surfaceDraw.ts";

export interface DensitySurface3DRow {
  x: number;
  z: number;
  id?: string | number;
}
export type DensitySurface3DOptions = FigureOptions<readonly DensitySurface3DRow[]> & { resolution?: number };
export type DensitySurface3DHandle = FigureHandle<DensitySurface3DRow, readonly DensitySurface3DRow[], DensitySurface3DOptions>;

export function densitySurface3D(container: HTMLElement, options: DensitySurface3DOptions = {}): DensitySurface3DHandle {
  return figure(container, options, {
    name: "3D density surface",
    numbers: ["x", "z"],
    build(rows, draw, o) {
      const n = o.resolution ?? 40;
      const xs = rows.map((r) => r.x), zs = rows.map((r) => r.z);
      const bx = bandwidth(xs), bz = bandwidth(zs);
      const x = extent(xs), z = extent(zs);
      const grid = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i): [number, number, number] => {
        const px = x[0] - bx * 2 + ((x[1] - x[0] + bx * 4) * i) / (n - 1);
        const pz = z[0] - bz * 2 + ((z[1] - z[0] + bz * 4) * j) / (n - 1);
        let sum = 0;
        for (const r of rows) sum += Math.exp(-0.5 * (((r.x - px) / bx) ** 2 + ((r.z - pz) / bz) ** 2));
        return [px, sum / (rows.length * 2 * Math.PI * bx * bz || 1), pz];
      }));
      draw.names = ["x", "density", "z"];
      const color = valueColor(draw, grid), item = draw.item("density", { points: rows.length });
      sheet(draw, grid, (p) => color(p[1]), () => item);
    },
  });
}
