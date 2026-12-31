import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { arrow, ellipsoid } from "../geometry/shapes.ts";
import { graticule } from "../geometry/geo.ts";
import { fade } from "../geometry/draw.ts";

export interface BlochSphereRow {
  theta: number;
  phi: number;
  label?: string;
  series?: number;
  id?: string | number;
}
export type BlochSphereOptions = FigureOptions<readonly BlochSphereRow[]>;
export type BlochSphereHandle = FigureHandle<BlochSphereRow, readonly BlochSphereRow[], BlochSphereOptions>;

export function blochSphere(container: HTMLElement, options: BlochSphereOptions = {}): BlochSphereHandle {
  return figure(container, options, {
    name: "Bloch sphere",
    numbers: ["theta", "phi"],
    equal: true,
    build(rows, draw) {
      const axis = { color: draw.style["axis-color"], width: 1 };
      for (const line of graticule(45)) draw.path(line, { color: draw.style["grid-color"], width: 1 });
      draw.line([-1.2, 0, 0], [1.2, 0, 0], axis);
      draw.line([0, -1.2, 0], [0, 1.2, 0], axis);
      draw.line([0, 0, -1.2], [0, 0, 1.2], axis);
      draw.label([0, 1.3, 0], "|0⟩", 1e6);
      draw.label([0, -1.3, 0], "|1⟩", 1e6);
      draw.label([0, 0, 1.3], "x", 1e5);
      draw.label([1.3, 0, 0], "y", 1e5);
      ellipsoid(draw, [0, 0, 0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], fade(draw.series(0), 0.08), -1, 20);
      for (const row of rows) {
        const t = (row.theta * Math.PI) / 180, p = (row.phi * Math.PI) / 180;
        const to: [number, number, number] = [Math.sin(t) * Math.sin(p), Math.cos(t), Math.sin(t) * Math.cos(p)];
        const item = draw.item(row.key, { ...row, p0: Math.cos(t / 2) ** 2 });
        arrow(draw, [0, 0, 0], to, 0.06, draw.series(row.series ?? 1), item);
        if (row.label) draw.label([to[0] * 1.12, to[1] * 1.12, to[2] * 1.12], row.label, 1, item);
      }
    },
  });
}
