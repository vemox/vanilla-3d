import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { flat } from "../geometry/geo.ts";
import { extent } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface Trips3DRow {
  id?: string | number;
  path: [number, number, number][];
}
export type Trips3DOptions = FigureOptions<readonly Trips3DRow[]> & { time?: number; trail?: number; speed?: number };
export type Trips3DHandle = FigureHandle<Trips3DRow, readonly Trips3DRow[], Trips3DOptions>;

export function trips3D(container: HTMLElement, options: Trips3DOptions = {}): Trips3DHandle {
  return figure(container, options, {
    name: "3D trips",
    accepts: (row) => Array.isArray(row.path) && row.path.length > 1 && row.path.every((p) => p.every(Number.isFinite)),
    equal: true,
    animated: true,
    build(rows, draw, o) {
      const [from, to] = extent(rows.flatMap((r) => r.path.map((p) => p[2])));
      const trail = o.trail ?? (to - from) * 0.2;
      const now = o.time ?? from + ((draw.time * (o.speed ?? (to - from) / 10) + (to - from) * 0.6) % (to - from || 1));
      rows.forEach((row, n) => {
        const item = draw.item(row.key, { id: row.id ?? row.key, start: row.path[0]![2], end: row.path.at(-1)![2] });
        for (let i = 1; i < row.path.length; i++) {
          const [lon, lat, t] = row.path[i]!, [pLon, pLat] = row.path[i - 1]!;
          const age = now - t;
          draw.line(flat(pLon, pLat), flat(lon, lat), { color: fade(draw.series(n), age >= 0 && age <= trail ? 1 - (age / trail) * 0.8 : 0.1), width: 3 }, item);
        }
      });
    },
  });
}
