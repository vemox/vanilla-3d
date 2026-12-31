import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface Attractor3DRow {
  x: number;
  y: number;
  z: number;
  sigma?: number;
  rho?: number;
  beta?: number;
  id?: string | number;
}
export type Attractor3DOptions = FigureOptions<readonly Attractor3DRow[]> & { steps?: number; step?: number };
export type Attractor3DHandle = FigureHandle<Attractor3DRow, readonly Attractor3DRow[], Attractor3DOptions>;

export function attractor3D(container: HTMLElement, options: Attractor3DOptions = {}): Attractor3DHandle {
  return figure(container, options, {
    name: "3D strange attractor",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      const dt = o.step ?? 0.005, steps = o.steps ?? 6000;
      for (const row of rows) {
        const item = draw.item(row.key, row);
        let p: [number, number, number] = [row.x, row.y, row.z];
        for (let i = 0; i < steps; i++) {
          const [x, y, z] = p;
          const next: [number, number, number] = [
            x + (row.sigma ?? 10) * (y - x) * dt, y + (x * ((row.rho ?? 28) - z) - y) * dt, z + (x * y - (row.beta ?? 8 / 3) * z) * dt,
          ];
          draw.line(p, next, { color: draw.ramp(i / steps), width: 1 }, item);
          p = next;
        }
      }
    },
  });
}
