import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";

export interface ContributionSkyline3DRow {
  week: number;
  day: number;
  count: number;
  id?: string | number;
}
export type ContributionSkyline3DOptions = FigureOptions<readonly ContributionSkyline3DRow[]>;
export type ContributionSkyline3DHandle = FigureHandle<ContributionSkyline3DRow, readonly ContributionSkyline3DRow[], ContributionSkyline3DOptions>;

export function contributionSkyline3D(container: HTMLElement, options: ContributionSkyline3DOptions = {}): ContributionSkyline3DHandle {
  return figure(container, options, {
    name: "3D contribution skyline",
    numbers: ["week", "day", "count"],
    id: (row) => row.id ?? `${row.week}:${row.day}`,
    equal: true,
    build(rows, draw) {
      const [, max] = extent(rows.map((r) => r.count));
      for (const row of rows) {
        const t = row.count / (max || 1);
        box(draw, [row.week + 0.08, 0, row.day + 0.08], [row.week + 0.92, 0.15 + t * 8, row.day + 0.92], row.count ? draw.ramp(t) : draw.style["grid-color"], draw.item(row.key, row));
      }
    },
  });
}
