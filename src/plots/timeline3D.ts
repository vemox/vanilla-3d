import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";

export interface Timeline3DRow {
  time: number;
  label: string;
  lane?: string;
  value?: number;
  id?: string | number;
}
export type Timeline3DOptions = FigureOptions<readonly Timeline3DRow[]>;
export type Timeline3DHandle = FigureHandle<Timeline3DRow, readonly Timeline3DRow[], Timeline3DOptions>;

export function timeline3D(container: HTMLElement, options: Timeline3DOptions = {}): Timeline3DHandle {
  return figure(container, options, {
    name: "3D timeline",
    numbers: ["time"],
    build(rows, draw) {
      const lanes = [...groupBy(rows, (r) => r.lane ?? "").keys()];
      draw.category(2, lanes);
      draw.names = ["time", "", "lane"];
      const times = rows.map((r) => r.time), from = Math.min(...times), to = Math.max(...times);
      lanes.forEach((lane, i) => draw.line([from, 0, i + 0.5], [to, 0, i + 0.5], { color: draw.style["axis-color"], width: 2 }));
      [...rows].sort((a, b) => a.time - b.time).forEach((row, i) => {
        const z = lanes.indexOf(row.lane ?? "") + 0.5, y = row.value ?? (i % 3) + 1, item = draw.item(row.key, row);
        draw.line([row.time, 0, z], [row.time, y, z], { color: draw.series(lanes.indexOf(row.lane ?? "")), width: 1 }, item);
        draw.point([row.time, y, z], { color: draw.series(lanes.indexOf(row.lane ?? "")), size: draw.style["point-size"] * 1.6 }, item);
        draw.label([row.time, y + 0.25, z], row.label, 1, item);
      });
    },
  });
}
