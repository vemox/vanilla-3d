import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { fade } from "../geometry/draw.ts";

export interface Attention3DRow {
  head: number;
  weights: number[][];
  tokens?: string[];
}
export type Attention3DOptions = FigureOptions<readonly Attention3DRow[]> & { threshold?: number };
export type Attention3DHandle = FigureHandle<Attention3DRow, readonly Attention3DRow[], Attention3DOptions>;

export function attention3D(container: HTMLElement, options: Attention3DOptions = {}): Attention3DHandle {
  return figure(container, options, {
    name: "3D attention map",
    numbers: ["head"],
    id: (row) => row.head,
    accepts: (row) => Array.isArray(row.weights),
    build(rows, draw, o) {
      const threshold = o.threshold ?? 0.1;
      const tokens = rows[0]?.tokens;
      for (const row of rows) {
        row.weights.forEach((line, i) =>
          line.forEach((weight, j) => {
            if (weight < threshold) return;
            const item = draw.item(`${row.head}:${i}:${j}`, { head: row.head, from: tokens?.[i] ?? i, to: tokens?.[j] ?? j, weight });
            draw.line([0, i, row.head], [1, j, row.head], { color: fade(draw.series(row.head), Math.min(1, weight * 1.5)), width: 1 + weight * 4 }, item);
          }));
      }
      draw.names = ["from → to", "token", "head"];
      tokens?.forEach((token, i) => {
        draw.label([0, i, -0.5], token, 1);
        draw.label([1, i, -0.5], token, 1);
      });
    },
  });
}
