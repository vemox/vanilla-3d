import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample, sampledField, streamline } from "../geometry/field.ts";
import { mix } from "../geometry/draw.ts";
import { prng } from "../core/prng.ts";

export type Lic3DRow = Sample;
export type Lic3DOptions = FigureOptions<readonly Lic3DRow[]> & { slice?: number; resolution?: number };
export type Lic3DHandle = FigureHandle<Lic3DRow, readonly Lic3DRow[], Lic3DOptions>;

export function lic3D(container: HTMLElement, options: Lic3DOptions = {}): Lic3DHandle {
  return figure(container, options, {
    name: "3D line integral convolution",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const { min, max } = field;
      const n = o.resolution ?? 64, y = min[1] + (max[1] - min[1]) * (o.slice ?? 0.5);
      const random = prng(7), noise = Array.from({ length: n * n }, () => random());
      const cell = (p: [number, number, number]): number => {
        const i = Math.floor(((p[0] - min[0]) / (max[0] - min[0] || 1)) * n), j = Math.floor(((p[2] - min[2]) / (max[2] - min[2] || 1)) * n);
        return noise[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]!;
      };
      const step = (max[0] - min[0]) / n;
      const along = (sign: number) => (p: [number, number, number]): [number, number, number] => {
        const v = field.at(p);
        return [v[0] * sign, 0, v[2] * sign];
      };
      const inside = (p: [number, number, number]) => p[0] >= min[0] && p[0] <= max[0] && p[2] >= min[2] && p[2] <= max[2];
      const item = draw.item("slice", { height: y });
      const corner = (i: number, j: number): [number, number, number] => [min[0] + (i / n) * (max[0] - min[0]), y, min[2] + (j / n) * (max[2] - min[2])];
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const start = corner(i + 0.5, j + 0.5);
          const path = [...streamline(along(1), start, step, 8, inside), ...streamline(along(-1), start, step, 8, inside).slice(1)];
          const value = path.reduce((s, p) => s + cell(p), 0) / path.length;
          draw.quad(corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1), mix(draw.style.background, draw.style.foreground, Math.min(1, Math.max(0, (value - 0.5) * 2.4 + 0.5))), item, false);
        }
    },
  });
}
