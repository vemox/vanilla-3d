import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { fade } from "../geometry/draw.ts";
import { dot, times, frameOf, add, sub, unit, cross, size } from "../geometry/vec.ts";

export interface IntersectingPlanes3DRow {
  a: number;
  b: number;
  c: number;
  d: number;
  id?: string | number;
  label?: string;
}
export type IntersectingPlanes3DOptions = FigureOptions<readonly IntersectingPlanes3DRow[]> & { span?: number };
export type IntersectingPlanes3DHandle = FigureHandle<IntersectingPlanes3DRow, readonly IntersectingPlanes3DRow[], IntersectingPlanes3DOptions>;

export function intersectingPlanes3D(container: HTMLElement, options: IntersectingPlanes3DOptions = {}): IntersectingPlanes3DHandle {
  return figure(container, options, {
    name: "3D intersecting planes",
    numbers: ["a", "b", "c", "d"],
    accepts: (row) => Math.hypot(row.a, row.b, row.c) > 0,
    equal: true,
    build(rows, draw, o) {
      const span = o.span ?? 3;
      rows.forEach((row, n) => {
        const normal: [number, number, number] = [row.a, row.b, row.c];
        const center = times(normal, row.d / dot(normal, normal));
        const [u, v] = frameOf(normal);
        const corner = (i: number, j: number) => add(center, add(times(u, i * span), times(v, j * span)));
        const item = draw.item(row.key, row);
        draw.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), fade(draw.series(n), 0.4), item, false);
        if (row.label) draw.label(corner(1, 1), row.label, 1, item);
        for (const other of rows.slice(0, n)) {
          const m: [number, number, number] = [other.a, other.b, other.c];
          const direction = cross(normal, m), length = size(direction);
          if (length < 1e-9) continue;
          const k = dot(normal, m), det = dot(normal, normal) * dot(m, m) - k * k;
          const point = add(times(normal, (row.d * dot(m, m) - other.d * k) / det), times(m, (other.d * dot(normal, normal) - row.d * k) / det));
          const along = times(unit(direction), span);
          draw.line(sub(point, along), add(point, along), { color: draw.style.foreground, width: 2 }, item);
        }
      });
    },
  });
}
