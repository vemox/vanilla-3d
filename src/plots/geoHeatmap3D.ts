import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { extent } from "../geometry/stats.ts";
import { sheet } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export interface GeoHeatmap3DRow {
  lon: number;
  lat: number;
  value?: number;
  id?: string | number;
}
export type GeoHeatmap3DOptions = FigureOptions<readonly GeoHeatmap3DRow[]> & { radius?: number; resolution?: number };
export type GeoHeatmap3DHandle = FigureHandle<GeoHeatmap3DRow, readonly GeoHeatmap3DRow[], GeoHeatmap3DOptions>;

export function geoHeatmap3D(container: HTMLElement, options: GeoHeatmap3DOptions = {}): GeoHeatmap3DHandle {
  return figure(container, options, {
    name: "3D geographic heatmap",
    numbers: ["lon", "lat"],
    equal: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const x = extent(rows.map((r) => r.lon)), z = extent(rows.map((r) => r.lat));
      const radius = o.radius ?? (Math.max(x[1] - x[0], z[1] - z[0]) / 15 || 1), n = o.resolution ?? 56;
      const raw = Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => {
        const lon = x[0] - radius * 2 + ((x[1] - x[0] + radius * 4) * i) / (n - 1);
        const lat = z[0] - radius * 2 + ((z[1] - z[0] + radius * 4) * j) / (n - 1);
        let sum = 0;
        for (const r of rows) sum += (r.value ?? 1) * Math.exp(-(((r.lon - lon) ** 2 + (r.lat - lat) ** 2) / (radius * radius)));
        return { lon, lat, sum };
      }));
      const max = Math.max(1e-9, ...raw.flatMap((line) => line.map((c) => c.sum)));
      const tall = (x[1] - x[0] + radius * 4) * 0.2;
      const grid = raw.map((line) => line.map((c): [number, number, number] => [c.lon, (c.sum / max) * tall, -c.lat]));
      const item = draw.item("heat", { points: rows.length, peak: max });
      sheet(draw, grid, (p) => fade(draw.ramp(p[1] / tall), 0.25 + (0.75 * p[1]) / tall), () => item);
      for (const row of rows) draw.point([row.lon, 0, -row.lat], { color: draw.style["axis-color"], size: 3 }, draw.item(row.key, row));
    },
  });
}
