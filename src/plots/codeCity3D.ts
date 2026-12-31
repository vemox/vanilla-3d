import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type CityRow, isBuilding, cityPlan } from "../geometry/city.ts";
import { box } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export type CodeCity3DRow = CityRow;
export type CodeCity3DOptions = FigureOptions<readonly CodeCity3DRow[]>;
export type CodeCity3DHandle = FigureHandle<CodeCity3DRow, readonly CodeCity3DRow[], CodeCity3DOptions>;

export function codeCity3D(container: HTMLElement, options: CodeCity3DOptions = {}): CodeCity3DHandle {
  return figure(container, options, {
    name: "3D code city",
    accepts: isBuilding,
    equal: true,
    build(rows, draw) {
      const [, tallest] = extent(rows.map((r) => r.height));
      const [low, high] = extent(rows.map((r) => r.heat ?? r.height));
      cityPlan(rows).forEach((plot, d) => {
        const { rect } = plot;
        box(draw, [rect.x + 0.05, -0.2, rect.z + 0.05], [rect.x + rect.width - 0.05, 0, rect.z + rect.depth - 0.05], fade(draw.series(d), 0.35));
        draw.label([rect.x + rect.width / 2, 0, rect.z + rect.depth], plot.district, 1e6);
        for (const { row, rect: r } of plot.buildings) {
          const inset = Math.min(r.width, r.depth) * 0.12, height = (row.height / (tallest || 1)) * 8;
          box(draw, [r.x + inset, 0, r.z + inset], [r.x + r.width - inset, height, r.z + r.depth - inset], draw.ramp(((row.heat ?? row.height) - low) / (high - low || 1)), draw.item(String(row.id), row));
        }
      });
    },
  });
}
