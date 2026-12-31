import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface Gantt3DRow {
  task: string;
  start: number;
  end: number;
  lane?: string;
  progress?: number;
  after?: string;
  id?: string | number;
}
export type Gantt3DOptions = FigureOptions<readonly Gantt3DRow[]>;
export type Gantt3DHandle = FigureHandle<Gantt3DRow, readonly Gantt3DRow[], Gantt3DOptions>;

export function gantt3D(container: HTMLElement, options: Gantt3DOptions = {}): Gantt3DHandle {
  return figure(container, options, {
    name: "3D Gantt chart",
    numbers: ["start", "end"],
    id: (row) => row.id ?? row.task,
    accepts: (row) => row.end >= row.start,
    build(rows, draw) {
      const lanes = [...groupBy(rows, (r) => r.lane ?? "").keys()];
      const order = new Map(rows.map((r, i) => [r.task, i]));
      draw.category(2, lanes);
      draw.names = ["time", "task", "lane"];
      rows.forEach((row, i) => {
        const z = lanes.indexOf(row.lane ?? ""), y = rows.length - i - 1, done = row.start + (row.end - row.start) * Math.min(1, Math.max(0, row.progress ?? 1));
        const item = draw.item(row.key, row), color = draw.series(z);
        if (done > row.start) box(draw, [row.start, y + 0.2, z + 0.25], [done, y + 0.8, z + 0.75], color, item);
        if (row.end > done) box(draw, [done, y + 0.2, z + 0.25], [row.end, y + 0.8, z + 0.75], fade(color, 0.35), item);
        draw.label([row.end, y + 0.5, z + 0.75], row.task, rows.length - i, item);
        const before = row.after === undefined ? undefined : order.get(row.after);
        if (before !== undefined) {
          const p = rows[before]!;
          draw.line([p.end, rows.length - before - 0.5, lanes.indexOf(p.lane ?? "") + 0.5], [row.start, y + 0.5, z + 0.5], { color: draw.style.foreground, width: 1 }, item);
        }
      });
    },
  });
}
