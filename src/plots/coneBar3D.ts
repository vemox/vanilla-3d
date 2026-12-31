import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { prism, ring } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface ConeBar3DRow {
  x: string;
  z: string;
  value: number;
  series?: number;
  id?: string | number;
}
export type ConeBar3DOptions = FigureOptions<readonly ConeBar3DRow[]>;
export type ConeBar3DHandle = FigureHandle<ConeBar3DRow, readonly ConeBar3DRow[], ConeBar3DOptions>;

export function coneBar3D(container: HTMLElement, options: ConeBar3DOptions = {}): ConeBar3DHandle {
  return figure(container, options, {
    name: "3D cone bar chart",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.x}|${row.z}`,
    build(rows, draw) {
      const x = [...groupBy(rows, (r) => r.x).keys()], z = [...groupBy(rows, (r) => r.z).keys()];
      draw.category(0, x);
      draw.category(2, z);
      draw.names = ["x", "value", "z"];
      for (const row of rows)
        prism(draw, ring(x.indexOf(row.x) + 0.5, z.indexOf(row.z) + 0.5, 0.38, 0.38, 20), 0, row.value, draw.series(row.series ?? z.indexOf(row.z)), draw.item(row.key, row), 0);
    },
  });
}
