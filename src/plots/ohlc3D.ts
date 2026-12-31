import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";

export interface Ohlc3DRow {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  symbol?: string;
  id?: string | number;
}
export type Ohlc3DOptions = FigureOptions<readonly Ohlc3DRow[]>;
export type Ohlc3DHandle = FigureHandle<Ohlc3DRow, readonly Ohlc3DRow[], Ohlc3DOptions>;

export function ohlc3D(container: HTMLElement, options: Ohlc3DOptions = {}): Ohlc3DHandle {
  return figure(container, options, {
    name: "3D OHLC chart",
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
        const look = { color: row.close >= row.open ? draw.style["series-3"] : draw.style["series-4"], width: 2 };
        draw.line([row.time, row.low, z], [row.time, row.high, z], look, item);
        draw.line([row.time - step * 0.35, row.open, z], [row.time, row.open, z], look, item);
        draw.line([row.time, row.close, z], [row.time + step * 0.35, row.close, z], look, item);
      }
    },
  });
}
