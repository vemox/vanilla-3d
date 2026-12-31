import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { prism } from "../geometry/shapes.ts";

export interface Pyramid3DRow {
  level: string;
  value: number;
  id?: string | number;
}
export type Pyramid3DOptions = FigureOptions<readonly Pyramid3DRow[]>;
export type Pyramid3DHandle = FigureHandle<Pyramid3DRow, readonly Pyramid3DRow[], Pyramid3DOptions>;

export function pyramid3D(container: HTMLElement, options: Pyramid3DOptions = {}): Pyramid3DHandle {
  return figure(container, options, {
    name: "3D pyramid chart",
    numbers: ["value"],
    id: (row) => row.id ?? row.level,
    accepts: (row) => row.value >= 0,
    equal: true,
    build(rows, draw) {
      const total = rows.reduce((s, r) => s + r.value, 0) || 1, height = 6;
      let y = 0;
      rows.forEach((row, i) => {
        const h = (row.value / total) * height, half = 3 * (1 - y / height), top = 3 * (1 - (y + h) / height);
        const item = draw.item(row.key, { ...row, share: row.value / total });
        prism(draw, [[-half, half], [half, half], [half, -half], [-half, -half]], y, y + h * 0.96, draw.series(i), item, half ? top / half : 0);
        draw.label([half + 0.3, y + h / 2, 0], row.level, row.value, item);
        y += h;
      });
    },
  });
}
