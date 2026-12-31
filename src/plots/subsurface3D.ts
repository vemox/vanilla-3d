import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { prism, ring } from "../geometry/shapes.ts";

export interface Subsurface3DRow {
  well: string;
  x: number;
  z: number;
  top: number;
  bottom: number;
  unit: string;
  id?: string | number;
}
export type Subsurface3DOptions = FigureOptions<readonly Subsurface3DRow[]>;
export type Subsurface3DHandle = FigureHandle<Subsurface3DRow, readonly Subsurface3DRow[], Subsurface3DOptions>;

export function subsurface3D(container: HTMLElement, options: Subsurface3DOptions = {}): Subsurface3DHandle {
  return figure(container, options, {
    name: "3D subsurface boreholes",
    numbers: ["x", "z", "top", "bottom"],
    id: (row) => row.id ?? `${row.well}:${row.top}`,
    equal: true,
    build(rows, draw) {
      const units = [...new Set(rows.map((r) => r.unit))];
      const spread = Math.max(1, ...rows.map((r) => Math.max(Math.abs(r.x), Math.abs(r.z))));
      const wells = new Set<string>();
      for (const row of rows) {
        prism(draw, ring(row.x, row.z, spread * 0.04, spread * 0.04, 12), -row.bottom, -row.top, draw.series(units.indexOf(row.unit)), draw.item(row.key, row));
        if (!wells.has(row.well)) draw.label([row.x, spread * 0.08, row.z], row.well, 1);
        wells.add(row.well);
      }
    },
  });
}
