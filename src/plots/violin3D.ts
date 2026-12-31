import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy, extent, kde, bandwidth, quantile } from "../geometry/stats.ts";
import { ring } from "../geometry/shapes.ts";

export interface Violin3DRow {
  group: string;
  value: number;
  id?: string | number;
}
export type Violin3DOptions = FigureOptions<readonly Violin3DRow[]>;
export type Violin3DHandle = FigureHandle<Violin3DRow, readonly Violin3DRow[], Violin3DOptions>;

export function violin3D(container: HTMLElement, options: Violin3DOptions = {}): Violin3DHandle {
  return figure(container, options, {
    name: "3D violin plot",
    numbers: ["value"],
    build(rows, draw) {
      const groups = groupBy(rows, (r) => r.group);
      draw.category(0, [...groups.keys()]);
      draw.names = ["group", "value", "density"];
      [...groups].forEach(([name, list], g) => {
        const values = list.map((r) => r.value), width = bandwidth(values), [low, high] = extent(values);
        const levels = Array.from({ length: 33 }, (_, i) => low - width + ((high - low + width * 2) * i) / 32);
        const density = levels.map((v) => kde(values, v, width)), peak = Math.max(...density);
        const sorted = [...values].sort((a, b) => a - b);
        const item = draw.item(name, { group: name, median: quantile(sorted, 0.5), count: values.length });
        const rings = levels.map((v, i) => ring(g + 0.5, 0, (density[i]! / peak) * 0.42, (density[i]! / peak) * 0.42, 20).map(([x, z]): [number, number, number] => [x, v, z]));
        for (let i = 1; i < rings.length; i++)
          for (let k = 0; k < 20; k++) draw.quad(rings[i - 1]![k]!, rings[i - 1]![(k + 1) % 20]!, rings[i]![(k + 1) % 20]!, rings[i]![k]!, draw.series(g), item);
      });
      draw.domains[2] = [-0.6, 0.6];
    },
  });
}
