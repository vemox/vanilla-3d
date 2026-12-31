import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type HeightData, type HeightRow, heightRows, heightId, isHeightRow, heightGrid } from "../geometry/heights.ts";
import { valueColor } from "../geometry/surfaceDraw.ts";
import { sheet } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export type Terrain3DRow = HeightRow;
export type Terrain3DOptions = FigureOptions<HeightData> & { water?: number; exaggeration?: number };
export type Terrain3DHandle = FigureHandle<Terrain3DRow, HeightData, Terrain3DOptions>;

export function terrain3D(container: HTMLElement, options: Terrain3DOptions = {}): Terrain3DHandle {
  return figure(container, options, {
    name: "3D terrain",
    rows: heightRows,
    id: heightId,
    accepts: isHeightRow,
    equal: true,
    build(rows, draw, o) {
      const k = o.exaggeration ?? 1;
      const grid = heightGrid(rows).map((line) => line.map(([x, y, z]): [number, number, number] => [x, y * k, z]));
      const color = valueColor(draw, grid), sorted = [...rows].sort((a, b) => a.z - b.z);
      sheet(draw, grid, (p) => color(p[1]), (_, j) => draw.item(sorted[j]!.key, { z: sorted[j]!.z }));
      const first = grid[0], last = grid.at(-1);
      if (o.water !== undefined && first && last) {
        const y = o.water * k;
        draw.quad([first[0]![0], y, first[0]![2]], [first.at(-1)![0], y, first[0]![2]], [last.at(-1)![0], y, last[0]![2]], [last[0]![0], y, last[0]![2]], fade(draw.series(0), 0.55), -1, false);
      }
    },
  });
}
