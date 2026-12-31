import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { bins } from "../geometry/bins.ts";
import { box } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";

export interface GridColumnMap3DRow {
  lon: number;
  lat: number;
  value?: number;
  id?: string | number;
}
export type GridColumnMap3DOptions = FigureOptions<readonly GridColumnMap3DRow[]> & { cell?: number; height?: number };
export type GridColumnMap3DHandle = FigureHandle<GridColumnMap3DRow, readonly GridColumnMap3DRow[], GridColumnMap3DOptions>;

export function gridColumnMap3D(container: HTMLElement, options: GridColumnMap3DOptions = {}): GridColumnMap3DHandle {
  return figure(container, options, {
    name: "3D grid column map",
    numbers: ["lon", "lat"],
    equal: true,
    build(rows, draw, o) {
      const x = extent(rows.map((r) => r.lon)), size = o.cell ?? ((x[1] - x[0]) / 20 || 1);
      const cells = bins(rows.map((r) => ({ x: r.lon, z: -r.lat, value: r.value ?? 1 })), size / 2, false);
      const [, max] = extent([...cells.values()].map((c) => c.total));
      for (const [key, cell] of cells) {
        const t = cell.total / (max || 1), half = size * 0.45;
        box(draw, [cell.x - half, 0, cell.z - half], [cell.x + half, t * (o.height ?? (x[1] - x[0]) * 0.25 + 1), cell.z + half], draw.ramp(t), draw.item(key, { lon: cell.x, lat: -cell.z, count: cell.count, total: cell.total }));
      }
    },
  });
}
