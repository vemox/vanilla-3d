import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy, extent, kde, bandwidth } from "../geometry/stats.ts";

export interface Ridgeline3DRow {
  group: string;
  value: number;
  id?: string | number;
}
export type Ridgeline3DOptions = FigureOptions<readonly Ridgeline3DRow[]>;
export type Ridgeline3DHandle = FigureHandle<Ridgeline3DRow, readonly Ridgeline3DRow[], Ridgeline3DOptions>;

export function ridgeline3D(container: HTMLElement, options: Ridgeline3DOptions = {}): Ridgeline3DHandle {
  return figure(container, options, {
    name: "3D ridgeline plot",
    numbers: ["value"],
    build(rows, draw) {
      const groups = groupBy(rows, (r) => r.group);
      const [low, high] = extent(rows.map((r) => r.value));
      draw.category(2, [...groups.keys()]);
      draw.names = ["value", "density", "group"];
      [...groups].forEach(([name, list], g) => {
        const values = list.map((r) => r.value), width = bandwidth(values), color = draw.series(g);
        const item = draw.item(name, { group: name, count: values.length });
        const curve = Array.from({ length: 81 }, (_, i): [number, number, number] => {
          const x = low - width * 2 + ((high - low + width * 4) * i) / 80;
          return [x, kde(values, x, width), g + 0.5];
        });
        curve.forEach((p, i) => {
          const q = curve[i - 1];
          if (q) draw.quad([q[0], 0, q[2]], [p[0], 0, p[2]], p, q, [color[0], color[1], color[2], 0.45], item, false);
        });
        draw.path(curve, { color }, item);
      });
    },
  });
}
