import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { prism, ring } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface CylinderBar3DRow {
  x: string;
  z: string;
  value: number;
  series?: number;
  id?: string | number;
}
export type CylinderBar3DOptions = FigureOptions<readonly CylinderBar3DRow[]>;
export type CylinderBar3DHandle = FigureHandle<CylinderBar3DRow, readonly CylinderBar3DRow[], CylinderBar3DOptions>;

export function cylinderBar3D(container: HTMLElement, options: CylinderBar3DOptions = {}): CylinderBar3DHandle {
  return figure(container, options, {
    name: "3D cylinder bar chart",
    numbers: ["value"],
    id: (row) => row.id ?? `${row.x}|${row.z}`,
    build(rows, draw) {
      const x = [...groupBy(rows, (r) => r.x).keys()], z = [...groupBy(rows, (r) => r.z).keys()];
      draw.category(0, x);
      draw.category(2, z);
      draw.names = ["x", "value", "z"];
      for (const row of rows)
        prism(draw, ring(x.indexOf(row.x) + 0.5, z.indexOf(row.z) + 0.5, 0.35, 0.35, 20), 0, row.value, draw.series(row.series ?? z.indexOf(row.z)), draw.item(row.key, row));
    },
  });
}
