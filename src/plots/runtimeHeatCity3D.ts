import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type CityRow, isBuilding, cityPlan } from "../geometry/city.ts";
import { box } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";
import { mix } from "../geometry/draw.ts";

export type RuntimeHeatCity3DRow = CityRow;
export type RuntimeHeatCity3DOptions = FigureOptions<readonly RuntimeHeatCity3DRow[]>;
export type RuntimeHeatCity3DHandle = FigureHandle<RuntimeHeatCity3DRow, readonly RuntimeHeatCity3DRow[], RuntimeHeatCity3DOptions>;

export function runtimeHeatCity3D(container: HTMLElement, options: RuntimeHeatCity3DOptions = {}): RuntimeHeatCity3DHandle {
  return figure(container, options, {
    name: "3D runtime heat city",
    accepts: isBuilding,
    equal: true,
    animated: true,
    build(rows, draw) {
      const [, tallest] = extent(rows.map((r) => r.height));
      const [, hottest] = extent(rows.map((r) => r.heat ?? 0));
      for (const plot of cityPlan(rows)) {
        draw.label([plot.rect.x + plot.rect.width / 2, 0, plot.rect.z + plot.rect.depth], plot.district, 1e6);
        for (const { row, rect: r } of plot.buildings) {
          const heat = (row.heat ?? 0) / (hottest || 1), inset = Math.min(r.width, r.depth) * 0.12;
          const pulse = heat > 0.66 ? (Math.sin(draw.time * 6) + 1) * 0.15 : 0;
          box(draw, [r.x + inset, 0, r.z + inset], [r.x + r.width - inset, (row.height / (tallest || 1)) * 8, r.z + r.depth - inset], mix(draw.ramp(heat), draw.style.foreground, pulse), draw.item(String(row.id), row));
        }
      }
    },
  });
}
