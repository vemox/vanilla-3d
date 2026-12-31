import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { hull } from "../geometry/hull.ts";
import { groupBy } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export type ConvexHull3DRow = XYZ;
export type ConvexHull3DOptions = FigureOptions<readonly ConvexHull3DRow[]>;
export type ConvexHull3DHandle = FigureHandle<ConvexHull3DRow, readonly ConvexHull3DRow[], ConvexHull3DOptions>;

export function convexHull3D(container: HTMLElement, options: ConvexHull3DOptions = {}): ConvexHull3DHandle {
  return figure(container, options, {
    name: "3D convex hull",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw) {
      for (const [name, list] of groupBy(rows, (r) => String(r.series ?? 0))) {
        const color = draw.series(list[0]!.series), points = list.map((r): [number, number, number] => [r.x, r.y, r.z]);
        list.forEach((row) => draw.point([row.x, row.y, row.z], { color }, draw.item(row.key, row)));
        const faces = hull(points);
        if (!faces.length) continue;
        const item = draw.item(`hull ${name}`, { series: name, faces: faces.length, points: list.length });
        for (const [a, b, c] of faces) {
          draw.triangle(points[a]!, points[b]!, points[c]!, fade(color, 0.3), item);
          draw.path([points[a]!, points[b]!, points[c]!, points[a]!], { color, width: 1 }, item);
        }
      }
    },
  });
}
