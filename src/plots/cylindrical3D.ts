import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface Cylindrical3DRow {
  angle: number;
  radius: number;
  height: number;
  series?: number;
  id?: string | number;
}
export type Cylindrical3DOptions = FigureOptions<readonly Cylindrical3DRow[]>;
export type Cylindrical3DHandle = FigureHandle<Cylindrical3DRow, readonly Cylindrical3DRow[], Cylindrical3DOptions>;

export function cylindrical3D(container: HTMLElement, options: Cylindrical3DOptions = {}): Cylindrical3DHandle {
  return figure(container, options, {
    name: "3D cylindrical plot",
    numbers: ["angle", "radius", "height"],
    equal: true,
    build(rows, draw) {
      const max = Math.max(1e-9, ...rows.map((r) => Math.abs(r.radius)));
      const heights = rows.map((r) => r.height), low = Math.min(0, ...heights), high = Math.max(0, ...heights);
      const at = (angle: number, r: number, y: number): [number, number, number] => [Math.cos((angle * Math.PI) / 180) * r, y, -Math.sin((angle * Math.PI) / 180) * r];
      const grid = { color: draw.style["grid-color"], width: 1 };
      for (const y of [low, high]) draw.path(Array.from({ length: 73 }, (_, i) => at(i * 5, max, y)), grid);
      for (let a = 0; a < 360; a += 45) {
        draw.line(at(a, max, low), at(a, max, high), grid);
        draw.label(at(a, max * 1.12, low), `${a}°`, 0);
      }
      for (const row of rows) draw.point(at(row.angle, row.radius, row.height), { color: draw.series(row.series) }, draw.item(row.key, row));
    },
  });
}
