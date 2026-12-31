import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { groupBy } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export type Area3DRow = XYZ;
export type Area3DOptions = FigureOptions<readonly Area3DRow[]>;
export type Area3DHandle = FigureHandle<Area3DRow, readonly Area3DRow[], Area3DOptions>;

export function area3D(container: HTMLElement, options: Area3DOptions = {}): Area3DHandle {
  return figure(container, options, {
    name: "3D area plot",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      [...groupBy(rows, (r) => String(r.z)).values()].forEach((list, g) => {
        const sorted = [...list].sort((a, b) => a.x - b.x), color = draw.series(g);
        sorted.forEach((row, i) => {
          const before = sorted[i - 1], item = draw.item(row.key, row);
          if (!before) return;
          draw.quad([before.x, 0, before.z], [row.x, 0, row.z], [row.x, row.y, row.z], [before.x, before.y, before.z], fade(color, 0.4), item, false);
          draw.line([before.x, before.y, before.z], [row.x, row.y, row.z], { color }, item);
        });
      });
    },
  });
}
