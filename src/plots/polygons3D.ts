import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { earClip } from "../geometry/triangulate.ts";
import { cross, add, times } from "../geometry/vec.ts";

export interface Polygons3DRow {
  points: [number, number, number][];
  series?: number;
  label?: string;
  id?: string | number;
}
export type Polygons3DOptions = FigureOptions<readonly Polygons3DRow[]>;
export type Polygons3DHandle = FigureHandle<Polygons3DRow, readonly Polygons3DRow[], Polygons3DOptions>;

export function polygons3D(container: HTMLElement, options: Polygons3DOptions = {}): Polygons3DHandle {
  return figure(container, options, {
    name: "3D polygons",
    accepts: (row) => Array.isArray(row.points) && row.points.length > 2 && row.points.every((p) => p.every(Number.isFinite)),
    equal: true,
    build(rows, draw) {
      for (const row of rows) {
        const item = draw.item(row.key, { id: row.id ?? row.key, vertices: row.points.length, label: row.label ?? "" });
        const p = row.points;
        const normal = p.reduce<[number, number, number]>((s, a, i) => add(s, cross(a, p[(i + 1) % p.length]!)), [0, 0, 0]);
        const drop = [0, 1, 2].reduce((best, a) => (Math.abs(normal[a]!) > Math.abs(normal[best]!) ? a : best), 0);
        const flat = p.map((q): [number, number] => [q[(drop + 1) % 3]!, q[(drop + 2) % 3]!]);
        for (const [a, b, c] of earClip(flat)) draw.triangle(p[a]!, p[b]!, p[c]!, draw.series(row.series), item);
        p.forEach((a, i) => draw.line(a, p[(i + 1) % p.length]!, { color: draw.style.foreground, width: 1 }, item));
        if (row.label) draw.label(times(p.reduce((s, a) => add(s, a), [0, 0, 0]), 1 / p.length), row.label, 1, item);
      }
    },
  });
}
