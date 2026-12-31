import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface Marimekko3DRow {
  x: string;
  series: string;
  value: number;
  z?: string;
  id?: string | number;
}
export type Marimekko3DOptions = FigureOptions<readonly Marimekko3DRow[]>;
export type Marimekko3DHandle = FigureHandle<Marimekko3DRow, readonly Marimekko3DRow[], Marimekko3DOptions>;

export function marimekko3D(container: HTMLElement, options: Marimekko3DOptions = {}): Marimekko3DHandle {
  return figure(container, options, {
    name: "3D Marimekko chart",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.x}|${row.series}|${row.z ?? ""}`,
    build(rows, draw) {
      const total = rows.reduce((s, r) => s + r.value, 0) || 1;
      const series = [...groupBy(rows, (r) => r.series).keys()];
      let left = 0;
      draw.names = ["share of total", "share within column", "value"];
      for (const [name, column] of groupBy(rows, (r) => r.x)) {
        const sum = column.reduce((s, r) => s + r.value, 0), width = sum / total;
        let y = 0;
        for (const row of column) {
          const height = row.value / (sum || 1);
          box(draw, [left + 0.004, y + 0.004, 0], [left + width - 0.004, y + height - 0.004, 0.25], draw.series(series.indexOf(row.series)), draw.item(row.key, row));
          y += height;
        }
        draw.label([left + width / 2, 1.08, 0.25], name, sum);
        left += width;
      }
      draw.domains[2] = [-0.4, 0.6];
    },
  });
}
