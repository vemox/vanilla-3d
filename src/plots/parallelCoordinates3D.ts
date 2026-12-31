import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { extent } from "../geometry/stats.ts";

export interface ParallelCoordinates3DRow {
  values: number[];
  group?: number;
  id?: string | number;
}
export type ParallelCoordinates3DOptions = FigureOptions<readonly ParallelCoordinates3DRow[]> & { axes?: string[] };
export type ParallelCoordinates3DHandle = FigureHandle<ParallelCoordinates3DRow, readonly ParallelCoordinates3DRow[], ParallelCoordinates3DOptions>;

export function parallelCoordinates3D(container: HTMLElement, options: ParallelCoordinates3DOptions = {}): ParallelCoordinates3DHandle {
  return figure(container, options, {
    name: "3D parallel coordinates",
    accepts: (row) => Array.isArray(row.values) && row.values.length > 1 && row.values.every(Number.isFinite),
    build(rows, draw, o) {
      const count = Math.max(2, ...rows.map((r) => r.values.length));
      const scales = Array.from({ length: count }, (_, d) => extent(rows.map((r) => r.values[d]!).filter(Number.isFinite)));
      draw.category(0, Array.from({ length: count }, (_, d) => o.axes?.[d] ?? `dim ${d + 1}`));
      draw.names = ["dimension", "normalized", "group"];
      draw.domains[1] = [0, 1];
      for (let d = 0; d < count; d++) draw.line([d + 0.5, 0, 0], [d + 0.5, 1, 0], { color: draw.style["axis-color"], width: 1 });
      for (const row of rows) {
        const item = draw.item(row.key, { values: row.values.join(", "), group: row.group ?? 0 });
        const points = row.values.map((v, d): [number, number, number] => [d + 0.5, (v - scales[d]![0]) / (scales[d]![1] - scales[d]![0] || 1), row.group ?? 0]);
        draw.path(points, { color: draw.series(row.group), width: 1 }, item);
      }
    },
  });
}
