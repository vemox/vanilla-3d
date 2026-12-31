import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { tube } from "../geometry/shapes.ts";

export interface Knot3DRow {
  p: number;
  q: number;
  radius?: number;
  thickness?: number;
  id?: string | number;
}
export type Knot3DOptions = FigureOptions<readonly Knot3DRow[]>;
export type Knot3DHandle = FigureHandle<Knot3DRow, readonly Knot3DRow[], Knot3DOptions>;

export function knot3D(container: HTMLElement, options: Knot3DOptions = {}): Knot3DHandle {
  return figure(container, options, {
    name: "3D knot",
    numbers: ["p", "q"],
    equal: true,
    build(rows, draw) {
      rows.forEach((row, n) => {
        const path = Array.from({ length: 241 }, (_, i): [number, number, number] => {
          const t = (i / 240) * Math.PI * 2, r = (row.radius ?? 1) * (2 + Math.cos(row.q * t));
          return [r * Math.cos(row.p * t) + n * 7, r * Math.sin(row.p * t), (row.radius ?? 1) * Math.sin(row.q * t)];
        });
        tube(draw, path, row.thickness ?? 0.3, (i) => draw.ramp(i / 240), draw.item(row.key, row), 12);
      });
    },
  });
}
