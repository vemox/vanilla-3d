import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { groupBy } from "../geometry/stats.ts";

export type Step3DRow = XYZ;
export type Step3DOptions = FigureOptions<readonly Step3DRow[]>;
export type Step3DHandle = FigureHandle<Step3DRow, readonly Step3DRow[], Step3DOptions>;

export function step3D(container: HTMLElement, options: Step3DOptions = {}): Step3DHandle {
  return figure(container, options, {
    name: "3D step plot",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      for (const list of groupBy(rows, (r) => String(r.series ?? 0)).values())
        list.forEach((row, i) => {
          const item = draw.item(row.key, row), look = { color: draw.series(row.series) }, before = list[i - 1];
          if (before) draw.path([[before.x, before.y, before.z], [row.x, before.y, row.z], [row.x, row.y, row.z]], look, item);
          else draw.point([row.x, row.y, row.z], look, item);
        });
    },
  });
}
