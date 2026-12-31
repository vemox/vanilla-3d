import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { prism, ring } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";

export interface Hexbin3DRow {
  x: number;
  z: number;
  id?: string | number;
}
export type Hexbin3DOptions = FigureOptions<readonly Hexbin3DRow[]> & { radius?: number };
export type Hexbin3DHandle = FigureHandle<Hexbin3DRow, readonly Hexbin3DRow[], Hexbin3DOptions>;

export function hexbin3D(container: HTMLElement, options: Hexbin3DOptions = {}): Hexbin3DHandle {
  return figure(container, options, {
    name: "3D hexagonal binning",
    numbers: ["x", "z"],
    build(rows, draw, o) {
      const x = extent(rows.map((r) => r.x));
      const radius = o.radius ?? ((x[1] - x[0]) / 20 || 1);
      const width = radius * Math.sqrt(3), height = radius * 1.5;
      const bins = new Map<string, { x: number; z: number; count: number }>();
      for (const row of rows) {
        const j = Math.round(row.z / height);
        const i = Math.round(row.x / width - (Math.abs(j) % 2) / 2);
        const candidates = [[i, j], [i, j - 1], [i, j + 1], [i - 1, j], [i + 1, j]].map(([a, b]) => ({ x: (a! + (Math.abs(b!) % 2) / 2) * width, z: b! * height }));
        const best = candidates.reduce((p, q) => (Math.hypot(q.x - row.x, q.z - row.z) < Math.hypot(p.x - row.x, p.z - row.z) ? q : p));
        const key = `${best.x.toFixed(6)},${best.z.toFixed(6)}`;
        const bin = bins.get(key) ?? { ...best, count: 0 };
        bin.count++;
        bins.set(key, bin);
      }
      const max = Math.max(1, ...[...bins.values()].map((b) => b.count));
      draw.names = ["x", "count", "z"];
      for (const [key, bin] of bins) {
        const hexagon = ring(0, 0, radius * 0.95, radius * 0.95, 6).map(([a, b]): [number, number] => [bin.x + b, bin.z + a]).reverse();
        prism(draw, hexagon, 0, bin.count, draw.ramp(bin.count / max), draw.item(key, bin));
      }
    },
  });
}
