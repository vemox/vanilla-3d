import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sector } from "../geometry/shapes.ts";

export interface Donut3DRow {
  label: string;
  value: number;
  id?: string | number;
}
export type Donut3DOptions = FigureOptions<readonly Donut3DRow[]> & { inner?: number };
export type Donut3DHandle = FigureHandle<Donut3DRow, readonly Donut3DRow[], Donut3DOptions>;

export function donut3D(container: HTMLElement, options: Donut3DOptions = {}): Donut3DHandle {
  return figure(container, options, {
    name: "3D donut chart",
    numbers: ["value"],
    id: (row) => row.id ?? row.label,
    accepts: (row) => row.value >= 0,
    equal: true,
    build(rows, draw, o) {
      const total = rows.reduce((s, r) => s + r.value, 0) || 1;
      let angle = Math.PI / 2;
      rows.forEach((row, i) => {
        const span = (row.value / total) * Math.PI * 2, mid = angle + span / 2;
        if (span > 0) sector(draw, [0, 0, 0], 3 * Math.min(0.95, o.inner ?? 0.55), 3, angle, angle + span, 0.6, draw.series(i), draw.item(row.key, { ...row, share: row.value / total }));
        draw.label([Math.cos(mid) * 3.5, 0.6, -Math.sin(mid) * 3.5], row.label, row.value, draw.indexOf(row.key));
        angle += span;
      });
    },
  });
}
