import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface StarMap3DRow {
  x: number;
  y: number;
  z: number;
  magnitude: number;
  name?: string;
  id?: string | number;
}
export type StarMap3DOptions = FigureOptions<readonly StarMap3DRow[]>;
export type StarMap3DHandle = FigureHandle<StarMap3DRow, readonly StarMap3DRow[], StarMap3DOptions>;

export function starMap3D(container: HTMLElement, options: StarMap3DOptions = {}): StarMap3DHandle {
  return figure(container, options, {
    name: "3D star map",
    numbers: ["x", "y", "z", "magnitude"],
    equal: true,
    build(rows, draw) {
      for (const row of rows) {
        const item = draw.item(row.key, row), size = Math.max(1.5, 9 - row.magnitude * 1.4);
        draw.point([row.x, row.y, row.z], { color: draw.style.foreground, size }, item);
        if (row.name) draw.label([row.x, row.y, row.z], row.name, -row.magnitude, item);
      }
    },
  });
}
