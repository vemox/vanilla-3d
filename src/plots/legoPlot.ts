import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box, prism, ring } from "../geometry/shapes.ts";

export interface LegoPlotRow {
  x: number;
  z: number;
  value: number;
  id?: string | number;
}
export type LegoPlotOptions = FigureOptions<readonly LegoPlotRow[]>;
export type LegoPlotHandle = FigureHandle<LegoPlotRow, readonly LegoPlotRow[], LegoPlotOptions>;

export function legoPlot(container: HTMLElement, options: LegoPlotOptions = {}): LegoPlotHandle {
  return figure(container, options, {
    name: "3D lego plot",
    numbers: ["x", "z", "value"],
    id: (row) => row.id ?? `${row.x}|${row.z}`,
    equal: true,
    build(rows, draw) {
      const max = Math.max(1e-9, ...rows.map((r) => r.value));
      for (const row of rows) {
        const item = draw.item(row.key, row), color = draw.ramp(row.value / max);
        const height = Math.max(1, Math.round((row.value / max) * 8)) * 0.6;
        box(draw, [row.x + 0.02, 0, row.z + 0.02], [row.x + 0.98, height, row.z + 0.98], color, item);
        for (const dx of [0.28, 0.72])
          for (const dz of [0.28, 0.72]) prism(draw, ring(row.x + dx, row.z + dz, 0.15, 0.15, 10), height, height + 0.14, color, item);
      }
    },
  });
}
