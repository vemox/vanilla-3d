import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { graticule } from "../geometry/geo.ts";
import { groupBy } from "../geometry/stats.ts";
import { size, times } from "../geometry/vec.ts";

export interface PoincareSphereRow {
  s1: number;
  s2: number;
  s3: number;
  series?: number;
  label?: string;
  id?: string | number;
}
export type PoincareSphereOptions = FigureOptions<readonly PoincareSphereRow[]>;
export type PoincareSphereHandle = FigureHandle<PoincareSphereRow, readonly PoincareSphereRow[], PoincareSphereOptions>;

export function poincareSphere(container: HTMLElement, options: PoincareSphereOptions = {}): PoincareSphereHandle {
  return figure(container, options, {
    name: "Poincaré sphere",
    numbers: ["s1", "s2", "s3"],
    equal: true,
    build(rows, draw) {
      for (const line of graticule(30)) draw.path(line, { color: draw.style["grid-color"], width: 1 });
      const axis = { color: draw.style["axis-color"], width: 1 };
      draw.line([0, 0, -1.2], [0, 0, 1.2], axis);
      draw.line([-1.2, 0, 0], [1.2, 0, 0], axis);
      draw.line([0, -1.2, 0], [0, 1.2, 0], axis);
      draw.label([0, 0, 1.3], "S1", 1e6);
      draw.label([1.3, 0, 0], "S2", 1e6);
      draw.label([0, 1.3, 0], "S3", 1e6);
      const at = (r: (typeof rows)[number]): [number, number, number] => [r.s2, r.s3, r.s1];
      for (const list of groupBy(rows, (r) => String(r.series ?? 0)).values())
        list.forEach((row, i) => {
          const item = draw.item(row.key, { ...row, degree: size(at(row)) }), color = draw.series(row.series), p = list[i - 1];
          if (p) draw.line(at(p), at(row), { color }, item);
          draw.point(at(row), { color }, item);
          if (row.label) draw.label(times(at(row), 1.1), row.label, 1, item);
        });
    },
  });
}
