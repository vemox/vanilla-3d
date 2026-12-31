import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { fade } from "../geometry/draw.ts";

export interface Radar3DRow {
  series: string;
  values: number[];
  id?: string | number;
}
export type Radar3DOptions = FigureOptions<readonly Radar3DRow[]> & { axes?: string[]; max?: number };
export type Radar3DHandle = FigureHandle<Radar3DRow, readonly Radar3DRow[], Radar3DOptions>;

export function radar3D(container: HTMLElement, options: Radar3DOptions = {}): Radar3DHandle {
  return figure(container, options, {
    name: "3D radar chart",
    id: (row) => row.id ?? row.series,
    accepts: (row) => Array.isArray(row.values) && row.values.length >= 3 && row.values.every(Number.isFinite),
    equal: true,
    build(rows, draw, o) {
      const count = Math.max(3, ...rows.map((r) => r.values.length));
      const max = o.max ?? Math.max(1e-9, ...rows.flatMap((r) => r.values));
      const at = (i: number, r: number, y: number): [number, number, number] => {
        const a = (i / count) * Math.PI * 2;
        return [Math.sin(a) * r * 4, y, -Math.cos(a) * r * 4];
      };
      const grid = { color: draw.style["grid-color"], width: 1 };
      for (let k = 1; k <= 4; k++) for (let i = 0; i < count; i++) draw.line(at(i, k / 4, 0), at(i + 1, k / 4, 0), grid);
      for (let i = 0; i < count; i++) {
        draw.line([0, 0, 0], at(i, 1, 0), grid);
        draw.label(at(i, 1.15, 0), o.axes?.[i] ?? `axis ${i + 1}`, 1);
      }
      rows.forEach((row, n) => {
        const item = draw.item(row.key, { series: row.series, values: row.values.join(", ") }), color = draw.series(n), y = n * 1.2;
        row.values.forEach((value, i) => {
          const j = (i + 1) % row.values.length, p = at(i, value / max, y), q = at(j, row.values[j]! / max, y);
          draw.line(p, q, { color }, item);
          draw.triangle([0, y, 0], p, q, fade(color, 0.25), item, false);
          draw.point(p, { color }, item);
        });
        draw.label([0, y, 0], row.series, 2, item);
      });
    },
  });
}
