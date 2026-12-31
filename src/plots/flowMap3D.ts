import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { bezier } from "../geometry/shapes.ts";
import { flat } from "../geometry/geo.ts";
import { extent } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface FlowMap3DRow {
  from: [number, number];
  to: [number, number];
  value: number;
  label?: string;
  id?: string | number;
}
export type FlowMap3DOptions = FigureOptions<readonly FlowMap3DRow[]>;
export type FlowMap3DHandle = FigureHandle<FlowMap3DRow, readonly FlowMap3DRow[], FlowMap3DOptions>;

export function flowMap3D(container: HTMLElement, options: FlowMap3DOptions = {}): FlowMap3DHandle {
  return figure(container, options, {
    name: "3D flow map",
    numbers: ["value"],
    accepts: (row) => row.from?.every(Number.isFinite) && row.to?.every(Number.isFinite),
    equal: true,
    build(rows, draw) {
      const [, max] = extent(rows.map((r) => r.value));
      for (const row of rows) {
        const a = flat(...row.from), b = flat(...row.to), item = draw.item(row.key, row);
        const reach = Math.hypot(b[0] - a[0], b[2] - a[2]), t = row.value / (max || 1);
        const path = bezier(a, [(a[0] + b[0]) / 2, reach * 0.5, (a[2] + b[2]) / 2], b, 32);
        for (let i = 1; i < path.length; i++) draw.line(path[i - 1]!, path[i]!, { color: fade(draw.ramp(t), 0.3 + (0.7 * i) / path.length), width: 1 + t * 5 }, item);
        draw.point(a, { color: draw.style["axis-color"] }, item);
        draw.point(b, { color: draw.ramp(t), size: draw.style["point-size"] * 1.5 }, item);
        if (row.label) draw.label(path[16]!, row.label, row.value, item);
      }
    },
  });
}
