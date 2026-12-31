import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { delaunay } from "../geometry/triangulate.ts";
import { levelsOf, cutTriangle } from "../geometry/surfaceDraw.ts";
import { extent } from "../geometry/stats.ts";

export type Tricontour3DRow = XYZ;
export type Tricontour3DOptions = FigureOptions<readonly Tricontour3DRow[]> & { levels?: number };
export type Tricontour3DHandle = FigureHandle<Tricontour3DRow, readonly Tricontour3DRow[], Tricontour3DOptions>;

export function tricontour3D(container: HTMLElement, options: Tricontour3DOptions = {}): Tricontour3DHandle {
  return figure(container, options, {
    name: "3D triangular contour lines",
    numbers: ["x", "y", "z"],
    build(rows, draw, o) {
      const triangles = delaunay(rows.map((r): [number, number] => [r.x, r.z]));
      const [low, high] = extent(rows.map((r) => r.y));
      levelsOf(rows.map((r) => r.y), o.levels ?? 8).forEach((level, n) => {
        const item = draw.item(`level ${n}`, { level });
        for (const tri of triangles) {
          const corners = tri.map((i): [number, number, number] => [rows[i]!.x, rows[i]!.y, rows[i]!.z]);
          const cut = cutTriangle(corners, level);
          if (cut) draw.line(cut[0], cut[1], { color: draw.ramp((level - low) / (high - low || 1)) }, item);
        }
      });
    },
  });
}
