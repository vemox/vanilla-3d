import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample, sampledField, streamline, seeds } from "../geometry/field.ts";
import { size, add, times, sub, unit, frameOf } from "../geometry/vec.ts";

export type Streamribbon3DRow = Sample;
export type Streamribbon3DOptions = FigureOptions<readonly Streamribbon3DRow[]> & { seeds?: number; steps?: number };
export type Streamribbon3DHandle = FigureHandle<Streamribbon3DRow, readonly Streamribbon3DRow[], Streamribbon3DOptions>;

export function streamribbon3D(container: HTMLElement, options: Streamribbon3DOptions = {}): Streamribbon3DHandle {
  return figure(container, options, {
    name: "3D streamribbons",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const inside = (p: [number, number, number]) => p.every((v, a) => v >= field.min[a]! - 1e-9 && v <= field.max[a]! + 1e-9);
      const max = Math.max(1e-9, ...rows.map((r) => size([r.u, r.v, r.w])));
      seeds(field.min, field.max, o.seeds ?? 3).forEach((start, n) => {
        const path = streamline(field.at, start, field.spacing / 2, o.steps ?? 40, inside);
        const item = draw.item(`ribbon ${n}`, { seed: start.map((v) => v.toFixed(2)).join(", "), points: path.length });
        let twist = 0;
        const edges = path.map((p, i) => {
          const forward = unit(sub(path[Math.min(path.length - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
          const [a, b] = frameOf(forward), v = field.at(p);
          twist += size(v) / max * 0.15;
          const side = times(add(times(a, Math.cos(twist)), times(b, Math.sin(twist))), field.spacing * 0.2);
          return [add(p, side), sub(p, side), size(v) / max] as const;
        });
        for (let i = 1; i < edges.length; i++) draw.quad(edges[i - 1]![0], edges[i]![0], edges[i]![1], edges[i - 1]![1], draw.ramp(edges[i]![2]), item);
      });
    },
  });
}
