import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface FillBetween3DRow {
  from: [number, number, number];
  to: [number, number, number];
  series?: number;
  id?: string | number;
}
export type FillBetween3DOptions = FigureOptions<readonly FillBetween3DRow[]>;
export type FillBetween3DHandle = FigureHandle<FillBetween3DRow, readonly FillBetween3DRow[], FillBetween3DOptions>;

export function fillBetween3D(container: HTMLElement, options: FillBetween3DOptions = {}): FillBetween3DHandle {
  return figure(container, options, {
    name: "3D filled area between lines",
    accepts: (row) => row.from?.every(Number.isFinite) && row.to?.every(Number.isFinite),
    build(rows, draw) {
      for (const list of groupBy(rows, (r) => String(r.series ?? 0)).values())
        list.forEach((row, i) => {
          const item = draw.item(row.key, row), color = draw.series(row.series), before = list[i - 1];
          draw.line(row.from, row.to, { color: fade(color, 0.4), width: 1 }, item);
          if (!before) return;
          draw.quad(before.from, row.from, row.to, before.to, fade(color, 0.45), item, false);
          draw.line(before.from, row.from, { color }, item);
          draw.line(before.to, row.to, { color }, item);
        });
    },
  });
}
