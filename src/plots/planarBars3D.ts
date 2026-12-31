import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface PlanarBars3DRow {
  x: string;
  z: string;
  value: number;
  series?: number;
  id?: string | number;
}
export type PlanarBars3DOptions = FigureOptions<readonly PlanarBars3DRow[]>;
export type PlanarBars3DHandle = FigureHandle<PlanarBars3DRow, readonly PlanarBars3DRow[], PlanarBars3DOptions>;

export function planarBars3D(container: HTMLElement, options: PlanarBars3DOptions = {}): PlanarBars3DHandle {
  return figure(container, options, {
    name: "3D planar bar chart",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.x}|${row.z}`,
    build(rows, draw) {
      const x = [...groupBy(rows, (r) => r.x).keys()], z = [...groupBy(rows, (r) => r.z).keys()];
      draw.category(0, x);
      draw.category(2, z);
      draw.names = ["x", "value", "z"];
      for (const row of rows) {
        const i = x.indexOf(row.x), j = z.indexOf(row.z);
        draw.quad([i + 0.1, 0, j + 0.5], [i + 0.9, 0, j + 0.5], [i + 0.9, row.value, j + 0.5], [i + 0.1, row.value, j + 0.5], fade(draw.series(row.series ?? j), 0.8), draw.item(row.key, row), false);
      }
    },
  });
}
