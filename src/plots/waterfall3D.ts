import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface Waterfall3DRow {
  label: string;
  value: number;
  total?: boolean;
  series?: string;
  id?: string | number;
}
export type Waterfall3DOptions = FigureOptions<readonly Waterfall3DRow[]>;
export type Waterfall3DHandle = FigureHandle<Waterfall3DRow, readonly Waterfall3DRow[], Waterfall3DOptions>;

export function waterfall3D(container: HTMLElement, options: Waterfall3DOptions = {}): Waterfall3DHandle {
  return figure(container, options, {
    name: "3D waterfall chart",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.series ?? ""}|${row.label}`,
    build(rows, draw) {
      const labels = [...groupBy(rows, (r) => r.label).keys()], series = [...groupBy(rows, (r) => r.series ?? "").keys()];
      draw.category(0, labels);
      draw.category(2, series);
      draw.names = ["step", "value", "series"];
      series.forEach((name, z) => {
        let sum = 0;
        for (const row of rows.filter((r) => (r.series ?? "") === name)) {
          const x = labels.indexOf(row.label), from = row.total ? 0 : sum, to = row.total ? row.value : sum + row.value;
          sum = to;
          const color = row.total ? draw.series(0) : row.value >= 0 ? draw.style["series-3"] : draw.style["series-4"];
          box(draw, [x + 0.15, Math.min(from, to), z + 0.2], [x + 0.85, Math.max(from, to), z + 0.8], color, draw.item(row.key, { ...row, running: sum }));
        }
      });
    },
  });
}
