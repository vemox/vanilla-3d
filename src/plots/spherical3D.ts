import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { onSphere, graticule } from "../geometry/geo.ts";

export interface Spherical3DRow {
  theta: number;
  phi: number;
  radius: number;
  series?: number;
  id?: string | number;
}
export type Spherical3DOptions = FigureOptions<readonly Spherical3DRow[]>;
export type Spherical3DHandle = FigureHandle<Spherical3DRow, readonly Spherical3DRow[], Spherical3DOptions>;

export function spherical3D(container: HTMLElement, options: Spherical3DOptions = {}): Spherical3DHandle {
  return figure(container, options, {
    name: "3D spherical plot",
    numbers: ["theta", "phi", "radius"],
    equal: true,
    build(rows, draw) {
      const max = Math.max(1e-9, ...rows.map((r) => Math.abs(r.radius)));
      for (const line of graticule(30, max)) draw.path(line, { color: draw.style["grid-color"], width: 1 });
      for (const row of rows) {
        const at = onSphere(row.theta, row.phi, row.radius), item = draw.item(row.key, row), color = draw.series(row.series);
        draw.line([0, 0, 0], at, { color: [color[0], color[1], color[2], 0.35], width: 1 }, item);
        draw.point(at, { color }, item);
      }
    },
  });
}
