import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { regression, extent } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export type RegressionPlane3DRow = XYZ;
export type RegressionPlane3DOptions = FigureOptions<readonly RegressionPlane3DRow[]>;
export type RegressionPlane3DHandle = FigureHandle<RegressionPlane3DRow, readonly RegressionPlane3DRow[], RegressionPlane3DOptions>;

export function regressionPlane3D(container: HTMLElement, options: RegressionPlane3DOptions = {}): RegressionPlane3DHandle {
  return figure(container, options, {
    name: "3D regression plane",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      if (rows.length < 3) {
        for (const row of rows) draw.point([row.x, row.y, row.z], {}, draw.item(row.key, row));
        return;
      }
      const [a, b, c] = regression(rows.map((r) => [r.x, r.y, r.z]));
      for (const row of rows) {
        const fitted = a * row.x + b * row.z + c, item = draw.item(row.key, { ...row, residual: row.y - fitted });
        draw.line([row.x, fitted, row.z], [row.x, row.y, row.z], { color: fade(draw.series(1), 0.6), width: 1 }, item);
        draw.point([row.x, row.y, row.z], { color: draw.series(row.series) }, item);
      }
      const x = extent(rows.map((r) => r.x)), z = extent(rows.map((r) => r.z));
      const corner = (px: number, pz: number): [number, number, number] => [px, a * px + b * pz + c, pz];
      draw.quad(corner(x[0], z[0]), corner(x[1], z[0]), corner(x[1], z[1]), corner(x[0], z[1]), fade(draw.series(0), 0.35), draw.item("plane", { slopeX: a, slopeZ: b, intercept: c }), false);
    },
  });
}
