import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample, sampledField, streamline, seeds } from "../geometry/field.ts";
import { size, lerp } from "../geometry/vec.ts";

export type ParticleFlow3DRow = Sample;
export type ParticleFlow3DOptions = FigureOptions<readonly ParticleFlow3DRow[]> & { particles?: number; speed?: number };
export type ParticleFlow3DHandle = FigureHandle<ParticleFlow3DRow, readonly ParticleFlow3DRow[], ParticleFlow3DOptions>;

export function particleFlow3D(container: HTMLElement, options: ParticleFlow3DOptions = {}): ParticleFlow3DHandle {
  return figure(container, options, {
    name: "3D particle flow",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    animated: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const inside = (p: [number, number, number]) => p.every((v, a) => v >= field.min[a]! - 1e-9 && v <= field.max[a]! + 1e-9);
      const max = Math.max(1e-9, ...rows.map((r) => size([r.u, r.v, r.w])));
      const count = o.particles ?? 400, per = Math.max(2, Math.ceil(Math.cbrt(count)));
      seeds(field.min, field.max, per).slice(0, count).forEach((start, n) => {
        const path = streamline(field.at, start, field.spacing / 3, 30, inside);
        if (path.length < 2) return;
        const t = (draw.time * (o.speed ?? 12) + n * 3.7) % (path.length - 1), i = Math.floor(t);
        const at = lerp(path[i]!, path[i + 1]!, t - i);
        draw.point(at, { color: draw.ramp(size(field.at(at)) / max), size: draw.style["point-size"] * 0.7 }, draw.item(`particle ${n}`, { particle: n }));
      });
    },
  });
}
