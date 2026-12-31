import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { delaunay } from "../geometry/triangulate.ts";
import { extent } from "../geometry/stats.ts";

export type Trisurf3DRow = XYZ;
export type Trisurf3DOptions = FigureOptions<readonly Trisurf3DRow[]>;
export type Trisurf3DHandle = FigureHandle<Trisurf3DRow, readonly Trisurf3DRow[], Trisurf3DOptions>;

export function trisurf3D(container: HTMLElement, options: Trisurf3DOptions = {}): Trisurf3DHandle {
  return figure(container, options, {
    name: "3D triangular surface",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      const [low, high] = extent(rows.map((r) => r.y));
      const color = (y: number) => draw.ramp((y - low) / (high - low || 1));
      for (const tri of delaunay(rows.map((r): [number, number] => [r.x, r.z]))) {
        const [a, b, c] = tri.map((i) => rows[i]!) as [typeof rows[number], typeof rows[number], typeof rows[number]];
        draw.triangle([a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z], [color(a.y), color(b.y), color(c.y)], draw.item(a.key, a));
      }
    },
  });
}
