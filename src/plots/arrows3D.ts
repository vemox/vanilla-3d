import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { arrow } from "../geometry/shapes.ts";
import { size, sub } from "../geometry/vec.ts";

export interface Arrows3DRow {
  from: [number, number, number];
  to: [number, number, number];
  series?: number;
  label?: string;
  id?: string | number;
}
export type Arrows3DOptions = FigureOptions<readonly Arrows3DRow[]> & { radius?: number };
export type Arrows3DHandle = FigureHandle<Arrows3DRow, readonly Arrows3DRow[], Arrows3DOptions>;

export function arrows3D(container: HTMLElement, options: Arrows3DOptions = {}): Arrows3DHandle {
  return figure(container, options, {
    name: "3D arrows",
    accepts: (row) => row.from?.every(Number.isFinite) && row.to?.every(Number.isFinite),
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const item = draw.item(row.key, { from: row.from.join(", "), to: row.to.join(", "), length: size(sub(row.to, row.from)) });
        arrow(draw, row.from, row.to, o.radius ?? size(sub(row.to, row.from)) * 0.06, draw.series(row.series), item);
        if (row.label) draw.label(row.to, row.label, 1, item);
      }
    },
  });
}
