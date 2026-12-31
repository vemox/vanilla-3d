import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { extent } from "../geometry/stats.ts";

export type PointCloud3DRow = XYZ;
export type PointCloud3DOptions = FigureOptions<readonly PointCloud3DRow[]>;
export type PointCloud3DHandle = FigureHandle<PointCloud3DRow, readonly PointCloud3DRow[], PointCloud3DOptions>;

export function pointCloud3D(container: HTMLElement, options: PointCloud3DOptions = {}): PointCloud3DHandle {
  return figure(container, options, {
    name: "3D point cloud",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw) {
      const [low, high] = extent(rows.map((r) => r.value ?? r.y));
      for (const row of rows)
        draw.point([row.x, row.y, row.z], { color: draw.ramp(((row.value ?? row.y) - low) / (high - low || 1)), size: draw.style["point-size"] * 0.5 }, draw.item(row.key, row));
    },
  });
}
