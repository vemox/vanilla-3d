import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sector } from "../geometry/shapes.ts";

export interface Pie3DRow {
  label: string;
  value: number;
  id?: string | number;
}
export type Pie3DOptions = FigureOptions<readonly Pie3DRow[]>;
export type Pie3DHandle = FigureHandle<Pie3DRow, readonly Pie3DRow[], Pie3DOptions>;

export function pie3D(container: HTMLElement, options: Pie3DOptions = {}): Pie3DHandle {
  return figure(container, options, {
    name: "3D pie chart",
    numbers: ["value"],
    id: (row) => row.id ?? row.label,
    accepts: (row) => row.value >= 0,
    equal: true,
    build(rows, draw) {
      const total = rows.reduce((s, r) => s + r.value, 0) || 1;
      let angle = Math.PI / 2;
      rows.forEach((row, i) => {
        const span = (row.value / total) * Math.PI * 2, mid = angle + span / 2;
        if (span > 0) sector(draw, [0, 0, 0], 0, 3, angle, angle + span, 0.6, draw.series(i), draw.item(row.key, { ...row, share: row.value / total }));
        draw.label([Math.cos(mid) * 3.5, 0.6, -Math.sin(mid) * 3.5], row.label, row.value, draw.indexOf(row.key));
        angle += span;
      });
    },
  });
}
