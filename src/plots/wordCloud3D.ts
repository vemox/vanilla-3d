import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { fibonacciSphere } from "../geometry/fibonacci.ts";

export interface WordCloud3DRow {
  word: string;
  weight: number;
  id?: string | number;
}
export type WordCloud3DOptions = FigureOptions<readonly WordCloud3DRow[]>;
export type WordCloud3DHandle = FigureHandle<WordCloud3DRow, readonly WordCloud3DRow[], WordCloud3DOptions>;

export function wordCloud3D(container: HTMLElement, options: WordCloud3DOptions = {}): WordCloud3DHandle {
  return figure(container, options, {
    name: "3D word cloud",
    numbers: ["weight"],
    id: (row) => row.id ?? row.word,
    equal: true,
    build(rows, draw) {
      const sorted = [...rows].sort((a, b) => b.weight - a.weight);
      const places = fibonacciSphere(sorted.length, 3);
      const high = sorted[0]?.weight ?? 0, low = sorted.at(-1)?.weight ?? 0;
      sorted.forEach((row, i) => {
        const t = (row.weight - low) / (high - low || 1), item = draw.item(row.key, row);
        draw.point(places[i]!, { color: draw.ramp(t), size: 3 + t * 9 }, item);
        draw.label(places[i]!, row.word, row.weight, item);
      });
    },
  });
}
