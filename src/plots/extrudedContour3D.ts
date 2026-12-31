import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type HeightData, type HeightRow, heightRows, heightId, isHeightRow, heightGrid } from "../geometry/heights.ts";
import { levelsOf, cutTriangle } from "../geometry/surfaceDraw.ts";
import { extent } from "../geometry/stats.ts";

export type ExtrudedContour3DRow = HeightRow;
export type ExtrudedContour3DOptions = FigureOptions<HeightData> & { levels?: number };
export type ExtrudedContour3DHandle = FigureHandle<ExtrudedContour3DRow, HeightData, ExtrudedContour3DOptions>;

export function extrudedContour3D(container: HTMLElement, options: ExtrudedContour3DOptions = {}): ExtrudedContour3DHandle {
  return figure(container, options, {
    name: "3D extruded contours",
    rows: heightRows,
    id: heightId,
    accepts: isHeightRow,
    build(rows, draw, o) {
      const grid = heightGrid(rows);
      const values = rows.flatMap((r) => r.values).filter(Number.isFinite);
      const [low, high] = extent(values);
      const levels = levelsOf(values, o.levels ?? 8), rise = (high - low) / (levels.length + 1);
      levels.forEach((level) => {
        const item = draw.item(`level ${level}`, { level }), color = draw.ramp((level - low) / (high - low || 1));
        for (let j = 0; j + 1 < grid.length; j++)
          for (let i = 0; i + 1 < grid[j]!.length; i++) {
            const a = grid[j]![i]!, b = grid[j]![i + 1]!, c = grid[j + 1]![i + 1]!, d = grid[j + 1]![i]!;
            for (const corners of [[a, b, c], [a, c, d]]) {
              const cut = cutTriangle(corners, level);
              if (!cut) continue;
              const [p, q] = cut;
              draw.quad([p[0], level - rise, p[2]], [q[0], level - rise, q[2]], q, p, color, item);
            }
          }
      });
    },
  });
}
