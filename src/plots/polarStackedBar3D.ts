import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sector } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface PolarStackedBar3DRow {
  category: string;
  series: string;
  value: number;
  id?: string | number;
}
export type PolarStackedBar3DOptions = FigureOptions<readonly PolarStackedBar3DRow[]>;
export type PolarStackedBar3DHandle = FigureHandle<PolarStackedBar3DRow, readonly PolarStackedBar3DRow[], PolarStackedBar3DOptions>;

export function polarStackedBar3D(container: HTMLElement, options: PolarStackedBar3DOptions = {}): PolarStackedBar3DHandle {
  return figure(container, options, {
    name: "3D polar stacked bar chart",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.category}|${row.series}`,
    equal: true,
    build(rows, draw) {
      const categories = [...groupBy(rows, (r) => r.category)];
      const series = [...groupBy(rows, (r) => r.series).keys()];
      const max = Math.max(1e-9, ...categories.map(([, list]) => list.reduce((s, r) => s + r.value, 0)));
      const step = (Math.PI * 2) / (categories.length || 1);
      categories.forEach(([name, list], i) => {
        let inner = 0.25;
        for (const row of list) {
          const outer = inner + row.value / max;
          sector(draw, [0, 0, 0], inner, outer, i * step + 0.03, (i + 1) * step - 0.03, 0.12, draw.series(series.indexOf(row.series)), draw.item(row.key, row));
          inner = outer;
        }
        const a = (i + 0.5) * step;
        draw.label([Math.cos(a) * 1.45, 0.2, -Math.sin(a) * 1.45], name, 1);
      });
    },
  });
}
