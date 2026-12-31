import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { graticule } from "../geometry/geo.ts";
import { groupBy } from "../geometry/stats.ts";
import { times } from "../geometry/vec.ts";

export interface SmithSphereRow {
  r: number;
  x: number;
  series?: number;
  label?: string;
  id?: string | number;
}
export type SmithSphereOptions = FigureOptions<readonly SmithSphereRow[]>;
export type SmithSphereHandle = FigureHandle<SmithSphereRow, readonly SmithSphereRow[], SmithSphereOptions>;

export function smithSphere(container: HTMLElement, options: SmithSphereOptions = {}): SmithSphereHandle {
  return figure(container, options, {
    name: "Smith sphere",
    numbers: ["r", "x"],
    equal: true,
    build(rows, draw) {
      for (const line of graticule(30)) draw.path(line, { color: draw.style["grid-color"], width: 1 });
      const reflect = (r: number, x: number): [number, number, number] => {
        const d = (r + 1) ** 2 + x * x || 1e-12;
        const u = (r * r - 1 + x * x) / d, v = (2 * x) / d, k = 1 + u * u + v * v;
        return [(2 * u) / k, (1 - u * u - v * v) / k, (-2 * v) / k];
      };
      const sweep = [...Array.from({ length: 81 }, (_, i) => Math.tan(((i - 40) / 41) * (Math.PI / 2)) * 2)];
      const look = { color: draw.style["axis-color"], width: 1 };
      for (const r of [0, 0.5, 1, 2]) draw.path(sweep.map((x) => reflect(r, x)), look);
      for (const x of [-2, -1, -0.5, 0, 0.5, 1, 2]) draw.path(sweep.filter((r) => r >= 0).map((r) => reflect(r, x)), look);
      draw.label(times(reflect(1, 0), 1.15), "matched", 1e6);
      draw.label(times(reflect(0, 0), 1.15), "short", 1e6);
      draw.label(times(reflect(1e6, 0), 1.15), "open", 1e6);
      for (const list of groupBy(rows, (r) => String(r.series ?? 0)).values())
        list.forEach((row, i) => {
          const item = draw.item(row.key, row), color = draw.series(row.series), p = list[i - 1];
          if (p) draw.line(reflect(p.r, p.x), reflect(row.r, row.x), { color }, item);
          draw.point(reflect(row.r, row.x), { color }, item);
          if (row.label) draw.label(times(reflect(row.r, row.x), 1.12), row.label, 1, item);
        });
    },
  });
}
