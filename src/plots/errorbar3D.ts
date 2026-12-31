import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface Errorbar3DRow {
  x: number;
  y: number;
  z: number;
  ex?: number;
  ey?: number;
  ez?: number;
  series?: number;
  id?: string | number;
}
export type Errorbar3DOptions = FigureOptions<readonly Errorbar3DRow[]>;
export type Errorbar3DHandle = FigureHandle<Errorbar3DRow, readonly Errorbar3DRow[], Errorbar3DOptions>;

export function errorbar3D(container: HTMLElement, options: Errorbar3DOptions = {}): Errorbar3DHandle {
  return figure(container, options, {
    name: "3D error bars",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      for (const row of rows) {
        const item = draw.item(row.key, row), color = draw.series(row.series);
        draw.point([row.x, row.y, row.z], { color }, item);
        const center = [row.x, row.y, row.z] as const;
        [row.ex, row.ey, row.ez].forEach((error, axis) => {
          if (!error) return;
          const end = (s: number): [number, number, number] => center.map((v, a) => (a === axis ? v + s * error : v)) as [number, number, number];
          draw.line(end(-1), end(1), { color, width: 1 }, item);
          draw.point(end(-1), { color, size: 4, shape: "square" }, item);
          draw.point(end(1), { color, size: 4, shape: "square" }, item);
        });
      }
    },
  });
}
