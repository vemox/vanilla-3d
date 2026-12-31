import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { groupBy } from "../geometry/stats.ts";

export type Ribbon3DRow = XYZ;
export type Ribbon3DOptions = FigureOptions<readonly Ribbon3DRow[]> & { width?: number };
export type Ribbon3DHandle = FigureHandle<Ribbon3DRow, readonly Ribbon3DRow[], Ribbon3DOptions>;

export function ribbon3D(container: HTMLElement, options: Ribbon3DOptions = {}): Ribbon3DHandle {
  return figure(container, options, {
    name: "3D ribbon plot",
    numbers: ["x", "y", "z"],
    build(rows, draw, o) {
      const half = (o.width ?? 0.6) / 2;
      for (const list of groupBy(rows, (r) => String(r.z)).values()) {
        const sorted = [...list].sort((a, b) => a.x - b.x);
        sorted.forEach((row, i) => {
          const before = sorted[i - 1], item = draw.item(row.key, row);
          if (before)
            draw.quad([before.x, before.y, before.z - half], [before.x, before.y, before.z + half], [row.x, row.y, row.z + half], [row.x, row.y, row.z - half], draw.series(row.series), item);
        });
      }
    },
  });
}
