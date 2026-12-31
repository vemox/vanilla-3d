import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sphere } from "../geometry/shapes.ts";
import { fibonacciSphere } from "../geometry/fibonacci.ts";
import { hull } from "../geometry/hull.ts";
import { fade } from "../geometry/draw.ts";
import { add, times, sub } from "../geometry/vec.ts";

export interface Hypergraph3DRow {
  id: string | number;
  members: (string | number)[];
  label?: string;
}
export type Hypergraph3DOptions = FigureOptions<readonly Hypergraph3DRow[]>;
export type Hypergraph3DHandle = FigureHandle<Hypergraph3DRow, readonly Hypergraph3DRow[], Hypergraph3DOptions>;

export function hypergraph3D(container: HTMLElement, options: Hypergraph3DOptions = {}): Hypergraph3DHandle {
  return figure(container, options, {
    name: "3D hypergraph",
    accepts: (row) => Array.isArray(row.members) && row.members.length > 0,
    equal: true,
    build(rows, draw) {
      const names = [...new Set(rows.flatMap((r) => r.members.map(String)))];
      const sphere3 = fibonacciSphere(names.length, 3);
      const at = new Map(names.map((name, i) => [name, sphere3[i]!]));
      rows.forEach((row, n) => {
        const item = draw.item(row.key, { id: row.id, members: row.members.join(", ") }), color = fade(draw.series(n), 0.35);
        const points = row.members.map((m) => at.get(String(m))!);
        const center = times(points.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / points.length);
        const grown = points.map((p) => add(p, times(sub(p, center), 0.12)));
        const faces = hull(grown);
        if (faces.length) for (const [a, b, c] of faces) draw.triangle(grown[a]!, grown[b]!, grown[c]!, color, item);
        else for (const p of grown) draw.line(center, p, { color: draw.series(n), width: 3 }, item);
        if (row.label) draw.label(center, row.label, points.length, item);
      });
      for (const [name, p] of at) {
        sphere(draw, p, 0.14, draw.style.foreground, draw.item(name, { node: name }), 8);
        draw.label([p[0], p[1] + 0.35, p[2]], name, 0);
      }
    },
  });
}
