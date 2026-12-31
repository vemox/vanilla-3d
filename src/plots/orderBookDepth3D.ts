import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { fade } from "../geometry/draw.ts";

export interface OrderBookDepth3DRow {
  time: number;
  bids: [number, number][];
  asks: [number, number][];
}
export type OrderBookDepth3DOptions = FigureOptions<readonly OrderBookDepth3DRow[]>;
export type OrderBookDepth3DHandle = FigureHandle<OrderBookDepth3DRow, readonly OrderBookDepth3DRow[], OrderBookDepth3DOptions>;

export function orderBookDepth3D(container: HTMLElement, options: OrderBookDepth3DOptions = {}): OrderBookDepth3DHandle {
  return figure(container, options, {
    name: "3D order book depth",
    numbers: ["time"],
    id: (row) => row.time,
    accepts: (row) => Array.isArray(row.bids) && Array.isArray(row.asks),
    build(rows, draw) {
      draw.names = ["price", "cumulative size", "time"];
      for (const row of rows) {
        const side = (orders: [number, number][], descending: boolean, color: ReturnType<typeof draw.series>, name: string) => {
          let total = 0;
          const curve = [...orders].sort((a, b) => (descending ? b[0] - a[0] : a[0] - b[0])).map(([price, amount]) => [price, (total += amount)] as const);
          const item = draw.item(`${row.time}:${name}`, { time: row.time, side: name, best: curve[0]?.[0] ?? 0, depth: total });
          for (let i = 1; i < curve.length; i++) {
            const [p, v] = curve[i - 1]!, [q] = curve[i]!;
            draw.quad([p, 0, row.time], [q, 0, row.time], [q, v, row.time], [p, v, row.time], fade(color, 0.45), item, false);
            draw.line([p, v, row.time], [q, v, row.time], { color, width: 1.5 }, item);
            draw.line([q, v, row.time], [q, curve[i]![1], row.time], { color, width: 1.5 }, item);
          }
        };
        side(row.bids, true, draw.style["series-3"], "bids");
        side(row.asks, false, draw.style["series-4"], "asks");
      }
    },
  });
}
