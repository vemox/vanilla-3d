import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sector, bezier } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export interface Chord3DRow {
  source: string;
  target: string;
  value: number;
  id?: string | number;
}
export type Chord3DOptions = FigureOptions<readonly Chord3DRow[]>;
export type Chord3DHandle = FigureHandle<Chord3DRow, readonly Chord3DRow[], Chord3DOptions>;

export function chord3D(container: HTMLElement, options: Chord3DOptions = {}): Chord3DHandle {
  return figure(container, options, {
    name: "3D chord diagram",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.source}>${row.target}`,
    equal: true,
    build(rows, draw) {
      const names = [...new Set(rows.flatMap((r) => [r.source, r.target]))];
      const totals = names.map((n) => rows.reduce((s, r) => s + (r.source === n ? r.value : 0) + (r.target === n ? r.value : 0), 0));
      const sum = totals.reduce((s, v) => s + v, 0) || 1;
      const gap = 0.04, usable = Math.PI * 2 - gap * names.length;
      const cursor: number[] = [];
      let angle = 0;
      names.forEach((name, i) => {
        const span = (totals[i]! / sum) * usable;
        cursor.push(angle);
        sector(draw, [0, 0, 0], 3, 3.3, angle, angle + span, 0.25, draw.series(i), draw.item(name, { group: name, total: totals[i]! }));
        draw.label([Math.cos(angle + span / 2) * 3.8, 0.4, -Math.sin(angle + span / 2) * 3.8], name, totals[i]!);
        angle += span + gap;
      });
      for (const row of rows) {
        const item = draw.item(row.key, row), color = fade(draw.series(names.indexOf(row.source)), 0.55);
        const take = (name: string): [number, number] => {
          const i = names.indexOf(name), from = cursor[i]!, to = from + (row.value / sum) * usable;
          cursor[i] = to;
          return [from, to];
        };
        const a = take(row.source), b = take(row.target);
        const at = (t: number): [number, number, number] => [Math.cos(t) * 3, 0.12, -Math.sin(t) * 3];
        const height = 0.4 + row.value / sum * 6;
        const one = bezier(at(a[0]), [0, height, 0], at(b[1]), 20), two = bezier(at(a[1]), [0, height, 0], at(b[0]), 20);
        for (let k = 0; k < 20; k++) draw.quad(one[k]!, one[k + 1]!, two[k + 1]!, two[k]!, color, item, false);
      }
    },
  });
}
