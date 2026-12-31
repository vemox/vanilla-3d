import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";

export interface Histogram3DRow {
  x: number;
  z: number;
  id?: string | number;
}
export type Histogram3DOptions = FigureOptions<readonly Histogram3DRow[]> & { bins?: number };
export type Histogram3DHandle = FigureHandle<Histogram3DRow, readonly Histogram3DRow[], Histogram3DOptions>;

export function histogram3D(container: HTMLElement, options: Histogram3DOptions = {}): Histogram3DHandle {
  return figure(container, options, {
    name: "3D histogram",
    numbers: ["x", "z"],
    build(rows, draw, o) {
      const bins = o.bins ?? 12;
      const x = extent(rows.map((r) => r.x)), z = extent(rows.map((r) => r.z));
      const wx = (x[1] - x[0]) / bins || 1, wz = (z[1] - z[0]) / bins || 1;
      const counts = new Map<number, number>();
      for (const row of rows) {
        const key = Math.min(bins - 1, Math.floor((row.x - x[0]) / wx)) + bins * Math.min(bins - 1, Math.floor((row.z - z[0]) / wz));
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const max = Math.max(1, ...counts.values());
      draw.names = ["x", "count", "z"];
      for (const [key, count] of counts) {
        const x0 = x[0] + (key % bins) * wx, z0 = z[0] + Math.floor(key / bins) * wz;
        box(draw, [x0 + wx * 0.05, 0, z0 + wz * 0.05], [x0 + wx * 0.95, count, z0 + wz * 0.95], draw.ramp(count / max), draw.item(`bin ${key}`, { x: x0, z: z0, count }));
      }
    },
  });
}
