import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type HeightData, type HeightRow, heightRows, heightId, isHeightRow, heightGrid } from "../geometry/heights.ts";
import { levelsOf, bandTriangle } from "../geometry/surfaceDraw.ts";
import { extent } from "../geometry/stats.ts";

export type Contourf3DRow = HeightRow;
export type Contourf3DOptions = FigureOptions<HeightData> & { levels?: number };
export type Contourf3DHandle = FigureHandle<Contourf3DRow, HeightData, Contourf3DOptions>;

export function contourf3D(container: HTMLElement, options: Contourf3DOptions = {}): Contourf3DHandle {
  return figure(container, options, {
    name: "3D filled contours",
    rows: heightRows,
    id: heightId,
    accepts: isHeightRow,
    build(rows, draw, o) {
      const grid = heightGrid(rows);
      const values = rows.flatMap((r) => r.values).filter(Number.isFinite);
      const [low, high] = extent(values);
      const edges = [low, ...levelsOf(values, o.levels ?? 8), high];
      for (let n = 0; n + 1 < edges.length; n++) {
        const item = draw.item(`band ${n}`, { from: edges[n]!, to: edges[n + 1]! });
        const color = draw.ramp((n + 0.5) / (edges.length - 1));
        for (let j = 0; j + 1 < grid.length; j++)
          for (let i = 0; i + 1 < grid[j]!.length; i++) {
            const a = grid[j]![i]!, b = grid[j]![i + 1]!, c = grid[j + 1]![i + 1]!, d = grid[j + 1]![i]!;
            for (const corners of [[a, b, c], [a, c, d]])
              if (corners.every((p) => Number.isFinite(p[1])))
                for (const part of bandTriangle(corners, edges[n]!, edges[n + 1]!)) draw.triangle(part[0]!, part[1]!, part[2]!, color, item);
          }
      }
    },
  });
}
