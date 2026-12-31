import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample, sampledField, streamline, seeds } from "../geometry/field.ts";
import { size } from "../geometry/vec.ts";

export type Streamline3DRow = Sample;
export type Streamline3DOptions = FigureOptions<readonly Streamline3DRow[]> & { seeds?: number; steps?: number };
export type Streamline3DHandle = FigureHandle<Streamline3DRow, readonly Streamline3DRow[], Streamline3DOptions>;

export function streamline3D(container: HTMLElement, options: Streamline3DOptions = {}): Streamline3DHandle {
  return figure(container, options, {
    name: "3D streamlines",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const inside = (p: [number, number, number]) => p.every((v, a) => v >= field.min[a]! - 1e-9 && v <= field.max[a]! + 1e-9);
      const max = Math.max(1e-9, ...rows.map((r) => size([r.u, r.v, r.w])));
      seeds(field.min, field.max, o.seeds ?? 4).forEach((start, n) => {
        const path = streamline(field.at, start, field.spacing / 3, o.steps ?? 80, inside);
        const item = draw.item(`line ${n}`, { seed: start.map((v) => v.toFixed(2)).join(", "), points: path.length });
        for (let i = 1; i < path.length; i++) draw.line(path[i - 1]!, path[i]!, { color: draw.ramp(size(field.at(path[i]!)) / max), width: 1.5 }, item);
      });
    },
  });
}
