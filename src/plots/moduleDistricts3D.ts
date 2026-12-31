import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type CityRow, isBuilding, cityPlan } from "../geometry/city.ts";
import { box } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export type ModuleDistricts3DRow = CityRow;
export type ModuleDistricts3DOptions = FigureOptions<readonly ModuleDistricts3DRow[]>;
export type ModuleDistricts3DHandle = FigureHandle<ModuleDistricts3DRow, readonly ModuleDistricts3DRow[], ModuleDistricts3DOptions>;

export function moduleDistricts3D(container: HTMLElement, options: ModuleDistricts3DOptions = {}): ModuleDistricts3DHandle {
  return figure(container, options, {
    name: "3D module districts",
    accepts: isBuilding,
    equal: true,
    build(rows, draw) {
      cityPlan(rows, 20, 0.4).forEach((plot, d) => {
        const { rect } = plot, color = draw.series(d);
        const total = plot.buildings.reduce((s, b) => s + b.row.area, 0), mean = plot.buildings.reduce((s, b) => s + b.row.height, 0) / (plot.buildings.length || 1);
        const item = draw.item(plot.district || "district", { district: plot.district, modules: plot.buildings.length, area: total });
        box(draw, [rect.x + 0.1, 0, rect.z + 0.1], [rect.x + rect.width - 0.1, 0.3, rect.z + rect.depth - 0.1], fade(color, 0.6), item);
        draw.label([rect.x + rect.width / 2, 1 + mean * 0.02, rect.z + rect.depth / 2], plot.district, 1e6, item);
        for (const { row, rect: r } of plot.buildings)
          box(draw, [r.x + 0.08, 0.3, r.z + 0.08], [r.x + Math.max(0.1, r.width - 0.08), 0.5 + Math.log1p(row.height) * 0.4, r.z + Math.max(0.1, r.depth - 0.08)], color, draw.item(String(row.id), row));
      });
    },
  });
}
