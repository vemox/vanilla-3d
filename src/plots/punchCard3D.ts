import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sphere } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface PunchCard3DRow {
  x: string;
  z: string;
  value: number;
  id?: string | number;
}
export type PunchCard3DOptions = FigureOptions<readonly PunchCard3DRow[]>;
export type PunchCard3DHandle = FigureHandle<PunchCard3DRow, readonly PunchCard3DRow[], PunchCard3DOptions>;

export function punchCard3D(container: HTMLElement, options: PunchCard3DOptions = {}): PunchCard3DHandle {
  return figure(container, options, {
    name: "3D punch card",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.x}|${row.z}`,
    equal: true,
    build(rows, draw) {
      const x = [...groupBy(rows, (r) => r.x).keys()], z = [...groupBy(rows, (r) => r.z).keys()];
      const max = Math.max(1e-9, ...rows.map((r) => r.value));
      x.forEach((name, i) => draw.label([i, -0.6, z.length], name, 1));
      z.forEach((name, j) => draw.label([-1, -0.6, j], name, 1));
      for (const row of rows) {
        const i = x.indexOf(row.x), j = z.indexOf(row.z), r = Math.cbrt(row.value / max) * 0.48;
        if (row.value > 0) sphere(draw, [i, 0, j], r, draw.ramp(row.value / max), draw.item(row.key, row), 10);
      }
    },
  });
}
