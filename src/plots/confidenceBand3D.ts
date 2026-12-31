import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface ConfidenceBand3DRow {
  x: number;
  y: number;
  z: number;
  low: number;
  high: number;
  id?: string | number;
}
export type ConfidenceBand3DOptions = FigureOptions<readonly ConfidenceBand3DRow[]>;
export type ConfidenceBand3DHandle = FigureHandle<ConfidenceBand3DRow, readonly ConfidenceBand3DRow[], ConfidenceBand3DOptions>;

export function confidenceBand3D(container: HTMLElement, options: ConfidenceBand3DOptions = {}): ConfidenceBand3DHandle {
  return figure(container, options, {
    name: "3D confidence band",
    numbers: ["x", "y", "z", "low", "high"],
    build(rows, draw) {
      [...groupBy(rows, (r) => String(r.z)).values()].forEach((list, g) => {
        const sorted = [...list].sort((a, b) => a.x - b.x), color = draw.series(g);
        sorted.forEach((row, i) => {
          const item = draw.item(row.key, row), p = sorted[i - 1];
          if (!p) return draw.point([row.x, row.y, row.z], { color }, item);
          draw.quad([p.x, p.low, p.z], [row.x, row.low, row.z], [row.x, row.high, row.z], [p.x, p.high, p.z], fade(color, 0.3), item, false);
          draw.line([p.x, p.y, p.z], [row.x, row.y, row.z], { color }, item);
        });
      });
    },
  });
}
