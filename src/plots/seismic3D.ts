import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { extent } from "../geometry/stats.ts";

export interface Seismic3DRow {
  lon: number;
  lat: number;
  depth: number;
  magnitude: number;
  time?: number;
  id?: string | number;
}
export type Seismic3DOptions = FigureOptions<readonly Seismic3DRow[]>;
export type Seismic3DHandle = FigureHandle<Seismic3DRow, readonly Seismic3DRow[], Seismic3DOptions>;

export function seismic3D(container: HTMLElement, options: Seismic3DOptions = {}): Seismic3DHandle {
  return figure(container, options, {
    name: "3D seismic events",
    numbers: ["lon", "lat", "depth", "magnitude"],
    build(rows, draw) {
      const [from, to] = extent(rows.map((r) => r.time ?? 0));
      draw.names = ["longitude", "depth (down)", "latitude"];
      for (const row of rows) {
        const recent = to > from ? ((row.time ?? from) - from) / (to - from) : 1;
        const color = draw.ramp(recent), item = draw.item(row.key, row);
        draw.point([row.lon, -row.depth, row.lat], { color: [color[0], color[1], color[2], 0.85], size: 3 + Math.max(0, row.magnitude) ** 2 * 0.6 }, item);
        draw.line([row.lon, 0, row.lat], [row.lon, -row.depth, row.lat], { color: [color[0], color[1], color[2], 0.15], width: 1 }, item);
      }
    },
  });
}
