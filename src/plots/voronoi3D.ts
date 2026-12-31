import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { voronoi } from "../geometry/triangulate.ts";
import { prism } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";

export interface Voronoi3DRow {
  x: number;
  z: number;
  value: number;
  label?: string;
  id?: string | number;
}
export type Voronoi3DOptions = FigureOptions<readonly Voronoi3DRow[]>;
export type Voronoi3DHandle = FigureHandle<Voronoi3DRow, readonly Voronoi3DRow[], Voronoi3DOptions>;

export function voronoi3D(container: HTMLElement, options: Voronoi3DOptions = {}): Voronoi3DHandle {
  return figure(container, options, {
    name: "3D Voronoi prisms",
    numbers: ["x", "z", "value"],
    equal: true,
    build(rows, draw) {
      if (!rows.length) return;
      const x = extent(rows.map((r) => r.x)), z = extent(rows.map((r) => r.z));
      const pad = Math.max(x[1] - x[0], z[1] - z[0]) * 0.08 || 1;
      const [low, high] = extent(rows.map((r) => r.value));
      const cells = voronoi(rows.map((r): [number, number] => [r.x, r.z]), [x[0] - pad, z[0] - pad], [x[1] + pad, z[1] + pad]);
      const tall = Math.max(x[1] - x[0], z[1] - z[0]) * 0.3 || 1;
      rows.forEach((row, i) => {
        if (cells[i]!.length < 3) return;
        const t = (row.value - low) / (high - low || 1), item = draw.item(row.key, row);
        const top = tall * (0.1 + t * 0.9);
        prism(draw, [...cells[i]!].reverse(), 0, top, draw.ramp(t), item, 0.94);
        if (row.label) draw.label([row.x, top, row.z], row.label, row.value, item);
      });
    },
  });
}
