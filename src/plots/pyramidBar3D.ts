import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { prism } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface PyramidBar3DRow {
  x: string;
  z: string;
  value: number;
  series?: number;
  id?: string | number;
}
export type PyramidBar3DOptions = FigureOptions<readonly PyramidBar3DRow[]>;
export type PyramidBar3DHandle = FigureHandle<PyramidBar3DRow, readonly PyramidBar3DRow[], PyramidBar3DOptions>;

export function pyramidBar3D(container: HTMLElement, options: PyramidBar3DOptions = {}): PyramidBar3DHandle {
  return figure(container, options, {
    name: "3D pyramid bar chart",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.x}|${row.z}`,
    build(rows, draw) {
      const x = [...groupBy(rows, (r) => r.x).keys()], z = [...groupBy(rows, (r) => r.z).keys()];
      draw.category(0, x);
      draw.category(2, z);
      draw.names = ["x", "value", "z"];
      for (const row of rows) {
        const i = x.indexOf(row.x), j = z.indexOf(row.z);
        prism(draw, [[i + 0.15, j + 0.85], [i + 0.85, j + 0.85], [i + 0.85, j + 0.15], [i + 0.15, j + 0.15]], 0, row.value, draw.series(row.series ?? j), draw.item(row.key, row), 0);
      }
    },
  });
}
