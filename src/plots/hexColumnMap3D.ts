import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { bins } from "../geometry/bins.ts";
import { prism, ring } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";

export interface HexColumnMap3DRow {
  lon: number;
  lat: number;
  value?: number;
  id?: string | number;
}
export type HexColumnMap3DOptions = FigureOptions<readonly HexColumnMap3DRow[]> & { radius?: number; height?: number };
export type HexColumnMap3DHandle = FigureHandle<HexColumnMap3DRow, readonly HexColumnMap3DRow[], HexColumnMap3DOptions>;

export function hexColumnMap3D(container: HTMLElement, options: HexColumnMap3DOptions = {}): HexColumnMap3DHandle {
  return figure(container, options, {
    name: "3D hexagonal column map",
    numbers: ["lon", "lat"],
    equal: true,
    build(rows, draw, o) {
      const x = extent(rows.map((r) => r.lon)), radius = o.radius ?? ((x[1] - x[0]) / 24 || 1);
      const cells = bins(rows.map((r) => ({ x: r.lon, z: -r.lat, value: r.value ?? 1 })), radius, true);
      const [, max] = extent([...cells.values()].map((c) => c.total));
      for (const [key, cell] of cells) {
        const corners = ring(0, 0, radius * 0.95, radius * 0.95, 6).map(([a, b]): [number, number] => [cell.x + b, cell.z + a]).reverse();
        const t = cell.total / (max || 1);
        prism(draw, corners, 0, t * (o.height ?? (x[1] - x[0]) * 0.25 + 1), draw.ramp(t), draw.item(key, { lon: cell.x, lat: -cell.z, count: cell.count, total: cell.total }));
      }
    },
  });
}
