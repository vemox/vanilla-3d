import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sphere } from "../geometry/shapes.ts";

export interface NeuralNet3DRow {
  layer: number;
  units: number;
  label?: string;
  weights?: number[];
  id?: string | number;
}
export type NeuralNet3DOptions = FigureOptions<readonly NeuralNet3DRow[]> & { maxUnits?: number };
export type NeuralNet3DHandle = FigureHandle<NeuralNet3DRow, readonly NeuralNet3DRow[], NeuralNet3DOptions>;

export function neuralNet3D(container: HTMLElement, options: NeuralNet3DOptions = {}): NeuralNet3DHandle {
  return figure(container, options, {
    name: "3D neural network",
    numbers: ["layer", "units"],
    id: (row) => row.id ?? row.layer,
    equal: true,
    build(rows, draw, o) {
      const layers = [...rows].sort((a, b) => a.layer - b.layer);
      let previous: [number, number, number][] = [];
      layers.forEach((row, l) => {
        const shown = Math.max(0, Math.min(o.maxUnits ?? 36, Math.floor(row.units)));
        const side = Math.ceil(Math.sqrt(shown));
        const item = draw.item(row.key, { layer: row.layer, units: row.units, shown });
        const at = Array.from({ length: shown }, (_, i): [number, number, number] => [l * 3, (Math.floor(i / side) - (side - 1) / 2) * 0.6, ((i % side) - (side - 1) / 2) * 0.6]);
        at.forEach((p, i) => {
          sphere(draw, p, 0.18, draw.series(l), item, 8);
          previous.forEach((q, j) => {
            const weight = row.weights?.[j + i * previous.length];
            if (weight === undefined && (i * 7 + j * 13) % Math.max(1, Math.ceil((previous.length * shown) / 200)) !== 0) return;
            const t = weight === undefined ? 0.5 : (Math.max(-1, Math.min(1, weight)) + 1) / 2;
            const color = draw.ramp(t);
            draw.line(q, p, { color: [color[0], color[1], color[2], 0.3], width: 1 }, item);
          });
        });
        draw.label([l * 3, (side / 2) * 0.6 + 0.4, 0], row.label ?? `layer ${row.layer} (${row.units})`, 1, item);
        previous = at;
      });
    },
  });
}
