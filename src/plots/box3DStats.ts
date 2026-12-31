import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy, boxStats } from "../geometry/stats.ts";
import { box } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export interface Box3DStatsRow {
  group: string;
  value: number;
  series?: string;
  id?: string | number;
}
export type Box3DStatsOptions = FigureOptions<readonly Box3DStatsRow[]>;
export type Box3DStatsHandle = FigureHandle<Box3DStatsRow, readonly Box3DStatsRow[], Box3DStatsOptions>;

export function box3DStats(container: HTMLElement, options: Box3DStatsOptions = {}): Box3DStatsHandle {
  return figure(container, options, {
    name: "3D box plot",
    numbers: ["value"],
    build(rows, draw) {
      const groups = [...groupBy(rows, (r) => r.group).keys()], series = [...groupBy(rows, (r) => r.series ?? "").keys()];
      draw.category(0, groups);
      draw.category(2, series);
      draw.names = ["group", "value", "series"];
      for (const [key, list] of groupBy(rows, (r) => `${r.group}|${r.series ?? ""}`)) {
        const x = groups.indexOf(list[0]!.group) + 0.5, z = series.indexOf(list[0]!.series ?? "") + 0.5;
        const s = boxStats(list.map((r) => r.value)), color = draw.series(series.indexOf(list[0]!.series ?? ""));
        const item = draw.item(key, { group: list[0]!.group, min: s.min, q1: s.q1, median: s.median, q3: s.q3, max: s.max, count: list.length });
        box(draw, [x - 0.3, s.q1, z - 0.3], [x + 0.3, s.q3, z + 0.3], fade(color, 0.75), item);
        for (const dz of [-0.31, 0.31]) draw.line([x - 0.3, s.median, z + dz], [x + 0.3, s.median, z + dz], { color: draw.style.foreground, width: 3 }, item);
        for (const [from, to] of [[s.q3, s.max], [s.q1, s.min]] as const) {
          draw.line([x, from, z], [x, to, z], { color, width: 1.5 }, item);
          draw.line([x - 0.15, to, z], [x + 0.15, to, z], { color, width: 1.5 }, item);
        }
        for (const value of s.outliers) draw.point([x, value, z], { color }, item);
      }
    },
  });
}
