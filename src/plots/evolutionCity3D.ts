import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type CityRow, isBuilding, cityPlan } from "../geometry/city.ts";
import { box } from "../geometry/shapes.ts";
import { extent, groupBy } from "../geometry/stats.ts";

export type EvolutionCity3DRow = CityRow;
export type EvolutionCity3DOptions = FigureOptions<readonly EvolutionCity3DRow[]> & { time?: number };
export type EvolutionCity3DHandle = FigureHandle<EvolutionCity3DRow, readonly EvolutionCity3DRow[], EvolutionCity3DOptions>;

export function evolutionCity3D(container: HTMLElement, options: EvolutionCity3DOptions = {}): EvolutionCity3DHandle {
  return figure(container, options, {
    name: "3D evolving code city",
    id: (row) => `${row.id}@${row.time ?? 0}`,
    accepts: isBuilding,
    equal: true,
    build(rows, draw, o) {
      const times = extent(rows.map((r) => r.time ?? 0));
      const now = o.time ?? times[1];
      const latest = [...groupBy(rows, (r) => String(r.id)).values()].map((list) => {
        const sorted = [...list].sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
        const past = sorted.filter((r) => (r.time ?? 0) <= now);
        return { born: sorted[0]!.time ?? 0, row: past.at(-1) ?? sorted[0]!, alive: past.length > 0, area: Math.max(...list.map((r) => r.area)) };
      });
      const [, tallest] = extent(rows.map((r) => r.height));
      const state = new Map(latest.map((entry) => [String(entry.row.id), entry]));
      for (const plot of cityPlan(latest.map((e) => ({ ...e.row, area: e.area })))) {
        draw.label([plot.rect.x + plot.rect.width / 2, 0, plot.rect.z + plot.rect.depth], plot.district, 1e6);
        for (const { row, rect: r } of plot.buildings) {
          const entry = state.get(String(row.id))!;
          if (!entry.alive) continue;
          const inset = Math.min(r.width, r.depth) * 0.12, age = (now - entry.born) / (times[1] - times[0] || 1);
          box(draw, [r.x + inset, 0, r.z + inset], [r.x + r.width - inset, (entry.row.height / (tallest || 1)) * 8, r.z + r.depth - inset], draw.ramp(1 - age), draw.item(String(row.id), entry.row));
        }
      }
    },
  });
}
