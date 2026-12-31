import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { covarianceAxes, groupBy } from "../geometry/stats.ts";
import { ellipsoid } from "../geometry/shapes.ts";
import { times } from "../geometry/vec.ts";
import { fade } from "../geometry/draw.ts";

export type ConfidenceEllipsoid3DRow = XYZ;
export type ConfidenceEllipsoid3DOptions = FigureOptions<readonly ConfidenceEllipsoid3DRow[]> & { sigma?: number };
export type ConfidenceEllipsoid3DHandle = FigureHandle<ConfidenceEllipsoid3DRow, readonly ConfidenceEllipsoid3DRow[], ConfidenceEllipsoid3DOptions>;

export function confidenceEllipsoid3D(container: HTMLElement, options: ConfidenceEllipsoid3DOptions = {}): ConfidenceEllipsoid3DHandle {
  return figure(container, options, {
    name: "3D confidence ellipsoid",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      for (const [name, list] of groupBy(rows, (r) => String(r.series ?? 0))) {
        const color = draw.series(list[0]!.series);
        for (const row of list) draw.point([row.x, row.y, row.z], { color }, draw.item(row.key, row));
        if (list.length < 4) continue;
        const { center, axes } = covarianceAxes(list.map((r) => [r.x, r.y, r.z]));
        const sigma = o.sigma ?? 2;
        ellipsoid(draw, center, axes.map((a) => times(a, sigma)) as typeof axes, fade(color, 0.2), draw.item(`ellipsoid ${name}`, { series: name, sigma, points: list.length }));
      }
    },
  });
}
