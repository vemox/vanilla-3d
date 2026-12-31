import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sampledField, streamline } from "../geometry/field.ts";
import { size } from "../geometry/vec.ts";
import { extent } from "../geometry/stats.ts";

export interface Cfd3DRow {
  x: number;
  y: number;
  z: number;
  u: number;
  v: number;
  w: number;
  pressure: number;
  id?: string | number;
}
export type Cfd3DOptions = FigureOptions<readonly Cfd3DRow[]> & { slice?: number; seeds?: number };
export type Cfd3DHandle = FigureHandle<Cfd3DRow, readonly Cfd3DRow[], Cfd3DOptions>;

export function cfd3D(container: HTMLElement, options: Cfd3DOptions = {}): Cfd3DHandle {
  return figure(container, options, {
    name: "3D flow simulation view",
    numbers: ["x", "y", "z", "u", "v", "w", "pressure"],
    equal: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const [low, high] = extent(rows.map((r) => r.pressure));
      const pressure = sampledField(rows.map((r) => ({ ...r, u: r.pressure, v: 0, w: 0 })));
      const z = field.min[2] + (field.max[2] - field.min[2]) * (o.slice ?? 0.5);
      const n = 24, item = draw.item("pressure slice", { depth: z, min: low, max: high });
      const at = (i: number, j: number): [number, number, number] => [field.min[0] + (i / n) * (field.max[0] - field.min[0]), field.min[1] + (j / n) * (field.max[1] - field.min[1]), z];
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const value = pressure.at(at(i + 0.5, j + 0.5))[0];
          draw.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), draw.ramp((value - low) / (high - low || 1)), item, false);
        }
      const max = Math.max(1e-9, ...rows.map((r) => size([r.u, r.v, r.w])));
      const count = o.seeds ?? 6;
      for (let k = 0; k < count; k++) {
        const start: [number, number, number] = [field.min[0], field.min[1] + ((k + 0.5) / count) * (field.max[1] - field.min[1]), z];
        const path = streamline(field.at, start, field.spacing / 3, 120, (p) => p.every((v, a) => v >= field.min[a]! - 1e-9 && v <= field.max[a]! + 1e-9));
        const line = draw.item(`line ${k}`, { points: path.length });
        for (let i = 1; i < path.length; i++) draw.line(path[i - 1]!, path[i]!, { color: size(field.at(path[i]!)) > max / 2 ? draw.style.foreground : draw.style["axis-color"], width: 2 }, line);
      }
    },
  });
}
