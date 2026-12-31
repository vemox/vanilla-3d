import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy, extent } from "../geometry/stats.ts";

export interface Trajectory3DRow {
  x: number;
  y: number;
  z: number;
  time: number;
  track?: string;
  id?: string | number;
}
export type Trajectory3DOptions = FigureOptions<readonly Trajectory3DRow[]> & { time?: number; speed?: number };
export type Trajectory3DHandle = FigureHandle<Trajectory3DRow, readonly Trajectory3DRow[], Trajectory3DOptions>;

export function trajectory3D(container: HTMLElement, options: Trajectory3DOptions = {}): Trajectory3DHandle {
  return figure(container, options, {
    name: "3D trajectory",
    numbers: ["x", "y", "z", "time"],
    id: (row) => row.id ?? `${row.track ?? ""}@${row.time}`,
    animated: true,
    build(rows, draw, o) {
      const [from, to] = extent(rows.map((r) => r.time));
      const now = o.time ?? (draw.time ? from + ((draw.time * (o.speed ?? (to - from) / 10)) % (to - from || 1)) : to);
      [...groupBy(rows, (r) => r.track ?? "").values()].forEach((list, n) => {
        const sorted = [...list].sort((a, b) => a.time - b.time), color = draw.series(n);
        let head = sorted[0]!;
        sorted.forEach((row, i) => {
          const item = draw.item(row.key, row), p = sorted[i - 1];
          if (row.time <= now) head = row;
          if (p) draw.line([p.x, p.y, p.z], [row.x, row.y, row.z], { color: [color[0], color[1], color[2], row.time <= now ? 1 : 0.2] }, item);
        });
        draw.point([head.x, head.y, head.z], { color, size: draw.style["point-size"] * 2 }, draw.item(head.key, head));
      });
    },
  });
}
