import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { bandwidth, extent } from "../geometry/stats.ts";
import { isosurface } from "../geometry/isosurface.ts";
import { fade } from "../geometry/draw.ts";

export type Kde3DRow = XYZ;
export type Kde3DOptions = FigureOptions<readonly Kde3DRow[]> & { resolution?: number; levels?: number[] };
export type Kde3DHandle = FigureHandle<Kde3DRow, readonly Kde3DRow[], Kde3DOptions>;

export function kde3D(container: HTMLElement, options: Kde3DOptions = {}): Kde3DHandle {
  return figure(container, options, {
    name: "3D density estimate",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) draw.point([row.x, row.y, row.z], { size: draw.style["point-size"] * 0.5 }, draw.item(row.key, row));
      if (rows.length < 4) return;
      const n = o.resolution ?? 24;
      const axes = (["x", "y", "z"] as const).map((k) => {
        const values = rows.map((r) => r[k]), h = bandwidth(values), [low, high] = extent(values);
        return { from: low - h * 2, step: (high - low + h * 4) / (n - 1), h };
      });
      const field = new Float64Array(n * n * n);
      let peak = 0;
      for (let k = 0; k < n; k++)
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            const p = [i, j, k].map((v, a) => axes[a]!.from + v * axes[a]!.step);
            let sum = 0;
            for (const r of rows) sum += Math.exp(-0.5 * (((r.x - p[0]!) / axes[0]!.h) ** 2 + ((r.y - p[1]!) / axes[1]!.h) ** 2 + ((r.z - p[2]!) / axes[2]!.h) ** 2));
            field[i + n * (j + n * k)] = sum;
            peak = Math.max(peak, sum);
          }
      (o.levels ?? [0.2, 0.55]).forEach((level, l) => {
        const item = draw.item(`level ${l}`, { level });
        for (const triangle of isosurface([n, n, n], (i, j, k) => field[i + n * (j + n * k)]!, peak * level)) {
          const [a, b, c] = triangle.map((p) => p.map((v, axis) => axes[axis]!.from + v * axes[axis]!.step) as [number, number, number]);
          draw.triangle(a!, b!, c!, fade(draw.ramp(level), 0.2 + level * 0.5), item);
        }
      });
    },
  });
}
