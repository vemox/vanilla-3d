import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type HeightData, type HeightRow, heightRows, heightId, isHeightRow, heightGrid } from "../geometry/heights.ts";
import { cross, sub, unit, dot } from "../geometry/vec.ts";
import { mix } from "../geometry/draw.ts";

export type HillshadeRow = HeightRow;
export type HillshadeOptions = FigureOptions<HeightData> & { azimuth?: number; altitude?: number; exaggeration?: number };
export type HillshadeHandle = FigureHandle<HillshadeRow, HeightData, HillshadeOptions>;

export function hillshade(container: HTMLElement, options: HillshadeOptions = {}): HillshadeHandle {
  return figure(container, options, {
    name: "Hillshaded surface",
    rows: heightRows,
    id: heightId,
    accepts: isHeightRow,
    build(rows, draw, o) {
      const azimuth = ((o.azimuth ?? 315) * Math.PI) / 180, altitude = ((o.altitude ?? 45) * Math.PI) / 180;
      const sun: [number, number, number] = [Math.sin(azimuth) * Math.cos(altitude), Math.sin(altitude), -Math.cos(azimuth) * Math.cos(altitude)];
      const grid = heightGrid(rows), exaggeration = o.exaggeration ?? 1;
      const items = [...rows].sort((a, b) => a.z - b.z).map((r) => draw.item(r.key, { z: r.z }));
      for (let j = 0; j + 1 < grid.length; j++)
        for (let i = 0; i + 1 < grid[j]!.length; i++) {
          const a = grid[j]![i]!, b = grid[j]![i + 1]!, c = grid[j + 1]![i + 1]!, d = grid[j + 1]![i]!;
          const tall = (p: [number, number, number]): [number, number, number] => [p[0], p[1] * exaggeration, p[2]];
          let normal = unit(cross(sub(tall(d), tall(a)), sub(tall(b), tall(a))));
          if (normal[1] < 0) normal = [-normal[0], -normal[1], -normal[2]];
          const light = Math.max(0, dot(normal, sun));
          draw.quad(a, b, c, d, mix(draw.style.background, draw.style.foreground, 0.1 + light * 0.8), items[j]!, false);
        }
    },
  });
}
