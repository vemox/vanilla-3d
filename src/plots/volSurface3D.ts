import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type HeightData, type HeightRow, heightRows, heightId, isHeightRow, heightGrid } from "../geometry/heights.ts";
import { valueColor } from "../geometry/surfaceDraw.ts";
import { sheet } from "../geometry/shapes.ts";

export type VolSurface3DRow = HeightRow;
export type VolSurface3DOptions = FigureOptions<HeightData>;
export type VolSurface3DHandle = FigureHandle<VolSurface3DRow, HeightData, VolSurface3DOptions>;

export function volSurface3D(container: HTMLElement, options: VolSurface3DOptions = {}): VolSurface3DHandle {
  return figure(container, options, {
    name: "3D volatility surface",
    rows: heightRows,
    id: heightId,
    accepts: isHeightRow,
    build(rows, draw) {
      const grid = heightGrid(rows), color = valueColor(draw, grid);
      const sorted = [...rows].sort((a, b) => a.z - b.z);
      draw.names = ["strike", "implied volatility", "expiry"];
      sheet(draw, grid, (p) => color(p[1]), (_, j) => draw.item(sorted[j]!.key, { expiry: sorted[j]!.z }));
      for (const line of grid) draw.path(line, { color: draw.style.foreground, width: 1 });
    },
  });
}
