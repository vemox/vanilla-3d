import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";

export interface TraceSequence3DRow {
  id: string | number;
  parent?: string | number;
  service: string;
  start: number;
  duration: number;
  name?: string;
}
export type TraceSequence3DOptions = FigureOptions<readonly TraceSequence3DRow[]>;
export type TraceSequence3DHandle = FigureHandle<TraceSequence3DRow, readonly TraceSequence3DRow[], TraceSequence3DOptions>;

export function traceSequence3D(container: HTMLElement, options: TraceSequence3DOptions = {}): TraceSequence3DHandle {
  return figure(container, options, {
    name: "3D trace sequence",
    numbers: ["start", "duration"],
    build(rows, draw) {
      const services = [...new Set(rows.map((r) => r.service))];
      const sorted = [...rows].sort((a, b) => a.start - b.start);
      const byId = new Map(sorted.map((r, i) => [String(r.id), { row: r, lane: i }]));
      draw.category(2, services);
      draw.names = ["time", "order", "service"];
      sorted.forEach((row, i) => {
        const z = services.indexOf(row.service), item = draw.item(row.key, row), y = -i;
        box(draw, [row.start, y, z + 0.3], [row.start + Math.max(row.duration, 0.001), y + 0.7, z + 0.7], draw.series(z), item);
        const parent = row.parent === undefined ? undefined : byId.get(String(row.parent));
        if (parent) draw.line([row.start, -parent.lane, services.indexOf(parent.row.service) + 0.5], [row.start, y + 0.7, z + 0.5], { color: draw.style["axis-color"], width: 1 }, item);
      });
    },
  });
}
