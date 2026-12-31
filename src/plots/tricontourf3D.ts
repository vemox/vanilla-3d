import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { delaunay } from "../geometry/triangulate.ts";
import { levelsOf, bandTriangle } from "../geometry/surfaceDraw.ts";
import { extent } from "../geometry/stats.ts";

export type Tricontourf3DRow = XYZ;
export type Tricontourf3DOptions = FigureOptions<readonly Tricontourf3DRow[]> & { levels?: number };
export type Tricontourf3DHandle = FigureHandle<Tricontourf3DRow, readonly Tricontourf3DRow[], Tricontourf3DOptions>;

export function tricontourf3D(container: HTMLElement, options: Tricontourf3DOptions = {}): Tricontourf3DHandle {
  return figure(container, options, {
    name: "3D filled triangular contours",
    numbers: ["x", "y", "z"],
    build(rows, draw, o) {
      const triangles = delaunay(rows.map((r): [number, number] => [r.x, r.z]));
      const [low, high] = extent(rows.map((r) => r.y));
      const edges = [low, ...levelsOf(rows.map((r) => r.y), o.levels ?? 8), high];
      for (let n = 0; n + 1 < edges.length; n++) {
        const item = draw.item(`band ${n}`, { from: edges[n]!, to: edges[n + 1]! });
        const color = draw.ramp((n + 0.5) / (edges.length - 1));
        for (const tri of triangles)
          for (const part of bandTriangle(tri.map((i): [number, number, number] => [rows[i]!.x, rows[i]!.y, rows[i]!.z]), edges[n]!, edges[n + 1]!))
            draw.triangle(part[0]!, part[1]!, part[2]!, color, item);
      }
    },
  });
}
