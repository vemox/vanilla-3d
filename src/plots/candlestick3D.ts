import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface Candlestick3DRow {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  symbol?: string;
  id?: string | number;
}
export type Candlestick3DOptions = FigureOptions<readonly Candlestick3DRow[]>;
export type Candlestick3DHandle = FigureHandle<Candlestick3DRow, readonly Candlestick3DRow[], Candlestick3DOptions>;

export function candlestick3D(container: HTMLElement, options: Candlestick3DOptions = {}): Candlestick3DHandle {
  return figure(container, options, {
    name: "3D candlestick chart",
    numbers: ["time", "open", "high", "low", "close"],
    id: (row) => row.id ?? `${row.symbol ?? ""}@${row.time}`,
    build(rows, draw) {
      const symbols = [...groupBy(rows, (r) => r.symbol ?? "").keys()];
      const times = [...new Set(rows.map((r) => r.time))].sort((a, b) => a - b);
      const step = times.length > 1 ? (times.at(-1)! - times[0]!) / (times.length - 1) : 1;
      draw.category(2, symbols);
      draw.names = ["time", "price", "symbol"];
      draw.domains[0] = [(times[0] ?? 0) - step, (times.at(-1) ?? 1) + step];
      for (const row of rows) {
        const z = symbols.indexOf(row.symbol ?? "") + 0.5, item = draw.item(row.key, row);
        const color = row.close >= row.open ? draw.style["series-3"] : draw.style["series-4"];
        draw.line([row.time, row.low, z], [row.time, row.high, z], { color, width: 1.5 }, item);
        box(draw, [row.time - step * 0.35, Math.min(row.open, row.close), z - 0.2], [row.time + step * 0.35, Math.max(row.open, row.close), z + 0.2], color, item);
      }
    },
  });
}
