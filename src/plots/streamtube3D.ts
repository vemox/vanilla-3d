import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample, sampledField, streamline, seeds } from "../geometry/field.ts";
import { size } from "../geometry/vec.ts";
import { tube } from "../geometry/shapes.ts";

export type Streamtube3DRow = Sample;
export type Streamtube3DOptions = FigureOptions<readonly Streamtube3DRow[]> & { seeds?: number; steps?: number };
export type Streamtube3DHandle = FigureHandle<Streamtube3DRow, readonly Streamtube3DRow[], Streamtube3DOptions>;

export function streamtube3D(container: HTMLElement, options: Streamtube3DOptions = {}): Streamtube3DHandle {
  return figure(container, options, {
    name: "3D streamtubes",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const inside = (p: [number, number, number]) => p.every((v, a) => v >= field.min[a]! - 1e-9 && v <= field.max[a]! + 1e-9);
      const max = Math.max(1e-9, ...rows.map((r) => size([r.u, r.v, r.w])));
      seeds(field.min, field.max, o.seeds ?? 3).forEach((start, n) => {
        const path = streamline(field.at, start, field.spacing / 2, o.steps ?? 40, inside);
        if (path.length < 2) return;
        const speeds = path.map((p) => size(field.at(p)) / max);
        tube(draw, path, (i) => field.spacing * (0.05 + speeds[i]! * 0.15), (i) => draw.ramp(speeds[i]!), draw.item(`tube ${n}`, { seed: start.map((v) => v.toFixed(2)).join(", "), points: path.length }), 8);
      });
    },
  });
}
