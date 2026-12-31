import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { earClip } from "../geometry/triangulate.ts";
import { flat } from "../geometry/geo.ts";
import { extent } from "../geometry/stats.ts";

export interface PrismMap3DRow {
  name: string;
  polygon: [number, number][];
  value: number;
  id?: string | number;
}
export type PrismMap3DOptions = FigureOptions<readonly PrismMap3DRow[]> & { height?: number };
export type PrismMap3DHandle = FigureHandle<PrismMap3DRow, readonly PrismMap3DRow[], PrismMap3DOptions>;

export function prismMap3D(container: HTMLElement, options: PrismMap3DOptions = {}): PrismMap3DHandle {
  return figure(container, options, {
    name: "3D prism map",
    numbers: ["value"],
    id: (row) => row.id ?? row.name,
    accepts: (row) => Array.isArray(row.polygon) && row.polygon.length > 2 && row.polygon.every((p) => p.every(Number.isFinite)),
    equal: true,
    build(rows, draw, o) {
      const [low, high] = extent(rows.map((r) => r.value));
      const lons = extent(rows.flatMap((r) => r.polygon.map((p) => p[0])));
      const tall = o.height ?? (lons[1] - lons[0]) * 0.25;
      for (const row of rows) {
        const y = (Math.max(0, row.value) / (high || 1)) * tall, item = draw.item(row.key, { name: row.name, value: row.value });
        const color = draw.ramp((row.value - low) / (high - low || 1));
        row.polygon.forEach(([lon, lat], i) => {
          const [nextLon, nextLat] = row.polygon[(i + 1) % row.polygon.length]!;
          draw.quad(flat(lon, lat), flat(nextLon, nextLat), flat(nextLon, nextLat, y), flat(lon, lat, y), color, item);
          draw.line(flat(lon, lat, y), flat(nextLon, nextLat, y), { color: draw.style.background, width: 1 }, item);
        });
        for (const triangle of earClip(row.polygon)) {
          const [a, b, c] = triangle.map((i) => flat(row.polygon[i]![0], row.polygon[i]![1], y));
          draw.triangle(a!, b!, c!, color, item);
        }
      }
    },
  });
}
