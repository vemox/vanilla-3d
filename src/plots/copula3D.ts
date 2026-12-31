import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";

export interface Copula3DRow {
  u: number;
  v: number;
  id?: string | number;
}
export type Copula3DOptions = FigureOptions<readonly Copula3DRow[]> & { bins?: number };
export type Copula3DHandle = FigureHandle<Copula3DRow, readonly Copula3DRow[], Copula3DOptions>;

export function copula3D(container: HTMLElement, options: Copula3DOptions = {}): Copula3DHandle {
  return figure(container, options, {
    name: "3D copula density",
    numbers: ["u", "v"],
    build(rows, draw, o) {
      const bins = o.bins ?? 12;
      const rank = (values: number[]) => {
        const order = [...values.keys()].sort((a, b) => values[a]! - values[b]!);
        const out: number[] = new Array(values.length);
        order.forEach((index, i) => (out[index] = (i + 0.5) / values.length));
        return out;
      };
      const u = rank(rows.map((r) => r.u)), v = rank(rows.map((r) => r.v));
      const counts = new Array<number>(bins * bins).fill(0);
      rows.forEach((_, i) => counts[Math.floor(u[i]! * bins) + bins * Math.floor(v[i]! * bins)]!++);
      const max = Math.max(1, ...counts) * (bins * bins) / (rows.length || 1);
      draw.names = ["rank u", "density", "rank v"];
      counts.forEach((count, k) => {
        const i = k % bins, j = Math.floor(k / bins), density = (count * bins * bins) / (rows.length || 1);
        box(draw, [i / bins, 0, j / bins], [(i + 0.96) / bins, density, (j + 0.96) / bins], draw.ramp(density / max), draw.item(`cell ${i},${j}`, { u: (i + 0.5) / bins, v: (j + 0.5) / bins, density }));
      });
    },
  });
}
