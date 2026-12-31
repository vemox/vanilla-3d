import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";

export interface SpaceTimeCube3DRow {
  lon: number;
  lat: number;
  time: number;
  track?: string;
  id?: string | number;
}
export type SpaceTimeCube3DOptions = FigureOptions<readonly SpaceTimeCube3DRow[]>;
export type SpaceTimeCube3DHandle = FigureHandle<SpaceTimeCube3DRow, readonly SpaceTimeCube3DRow[], SpaceTimeCube3DOptions>;

export function spaceTimeCube3D(container: HTMLElement, options: SpaceTimeCube3DOptions = {}): SpaceTimeCube3DHandle {
  return figure(container, options, {
    name: "3D space-time cube",
    numbers: ["lon", "lat", "time"],
    id: (row) => row.id ?? `${row.track ?? ""}@${row.time}`,
    build(rows, draw) {
      draw.names = ["longitude", "time", "latitude"];
      [...groupBy(rows, (r) => r.track ?? "").values()].forEach((list, n) => {
        const sorted = [...list].sort((a, b) => a.time - b.time), color = draw.series(n);
        const base = Math.min(...rows.map((r) => r.time));
        sorted.forEach((row, i) => {
          const item = draw.item(row.key, row), p = sorted[i - 1];
          if (p) {
            draw.line([p.lon, p.time, p.lat], [row.lon, row.time, row.lat], { color }, item);
            draw.line([p.lon, base, p.lat], [row.lon, base, row.lat], { color: [color[0], color[1], color[2], 0.3], width: 1 }, item);
          }
          draw.point([row.lon, row.time, row.lat], { color }, item);
        });
      });
    },
  });
}
