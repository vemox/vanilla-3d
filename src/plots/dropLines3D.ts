import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { fade } from "../geometry/draw.ts";

export type DropLines3DRow = XYZ;
export type DropLines3DOptions = FigureOptions<readonly DropLines3DRow[]>;
export type DropLines3DHandle = FigureHandle<DropLines3DRow, readonly DropLines3DRow[], DropLines3DOptions>;

export function dropLines3D(container: HTMLElement, options: DropLines3DOptions = {}): DropLines3DHandle {
  return figure(container, options, {
    name: "3D scatter with drop lines",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      const floor = Math.min(0, ...rows.map((r) => r.y));
      for (const row of rows) {
        const item = draw.item(row.key, row), color = draw.series(row.series);
        draw.line([row.x, floor, row.z], [row.x, row.y, row.z], { color: fade(color, 0.5), width: 1 }, item);
        draw.point([row.x, floor, row.z], { color: fade(color, 0.5), size: draw.style["point-size"] * 0.6, shape: "square" }, item);
        draw.point([row.x, row.y, row.z], { color }, item);
      }
    },
  });
}
