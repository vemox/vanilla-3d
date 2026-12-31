import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample, sampledField, streamline, seeds } from "../geometry/field.ts";
import { size } from "../geometry/vec.ts";
import { fade } from "../geometry/draw.ts";

export type VectorField3DRow = Sample;
export type VectorField3DOptions = FigureOptions<readonly VectorField3DRow[]> & { seeds?: number; speed?: number };
export type VectorField3DHandle = FigureHandle<VectorField3DRow, readonly VectorField3DRow[], VectorField3DOptions>;

export function vectorField3D(container: HTMLElement, options: VectorField3DOptions = {}): VectorField3DHandle {
  return figure(container, options, {
    name: "3D animated vector field",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    animated: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const inside = (p: [number, number, number]) => p.every((v, a) => v >= field.min[a]! - 1e-9 && v <= field.max[a]! + 1e-9);
      const max = Math.max(1e-9, ...rows.map((r) => size([r.u, r.v, r.w])));
      seeds(field.min, field.max, o.seeds ?? 4).forEach((start, n) => {
        const path = streamline(field.at, start, field.spacing / 3, 48, inside);
        const item = draw.item(`line ${n}`, { seed: start.map((v) => v.toFixed(2)).join(", "), points: path.length });
        const phase = draw.time * (o.speed ?? 20) + n * 7;
        for (let i = 1; i < path.length; i++) {
          const alpha = 0.15 + 0.85 * ((((i - phase) % 16) + 16) % 16) / 16;
          draw.line(path[i - 1]!, path[i]!, { color: fade(draw.ramp(size(field.at(path[i]!)) / max), alpha), width: 2 }, item);
        }
      });
    },
  });
}
