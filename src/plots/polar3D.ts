import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";

export interface Polar3DRow {
  angle: number;
  radius: number;
  height?: number;
  series?: number;
  id?: string | number;
}
export type Polar3DOptions = FigureOptions<readonly Polar3DRow[]>;
export type Polar3DHandle = FigureHandle<Polar3DRow, readonly Polar3DRow[], Polar3DOptions>;

export function polar3D(container: HTMLElement, options: Polar3DOptions = {}): Polar3DHandle {
  return figure(container, options, {
    name: "3D polar plot",
    numbers: ["angle", "radius"],
    equal: true,
    build(rows, draw) {
      const max = Math.max(1e-9, ...rows.map((r) => Math.abs(r.radius)));
      const at = (angle: number, r: number, y: number): [number, number, number] => [Math.cos((angle * Math.PI) / 180) * r, y, -Math.sin((angle * Math.PI) / 180) * r];
      const grid = { color: draw.style["grid-color"], width: 1 };
      for (let k = 1; k <= 4; k++) draw.path(Array.from({ length: 73 }, (_, i) => at(i * 5, (max * k) / 4, 0)), grid);
      for (let a = 0; a < 360; a += 30) {
        draw.line([0, 0, 0], at(a, max, 0), grid);
        draw.label(at(a, max * 1.1, 0), `${a}°`, 0);
      }
      for (const list of groupBy(rows, (r) => String(r.series ?? 0)).values())
        list.forEach((row, i) => {
          const item = draw.item(row.key, row), color = draw.series(row.series), p = list[i - 1];
          const here = at(row.angle, row.radius, row.height ?? 0);
          if (p) draw.line(at(p.angle, p.radius, p.height ?? 0), here, { color }, item);
          draw.point(here, { color }, item);
        });
    },
  });
}
