import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { fade } from "../geometry/draw.ts";

export type Comet3DRow = XYZ;
export type Comet3DOptions = FigureOptions<readonly Comet3DRow[]> & { tail?: number; speed?: number };
export type Comet3DHandle = FigureHandle<Comet3DRow, readonly Comet3DRow[], Comet3DOptions>;

export function comet3D(container: HTMLElement, options: Comet3DOptions = {}): Comet3DHandle {
  return figure(container, options, {
    name: "3D comet plot",
    numbers: ["x", "y", "z"],
    animated: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const tail = o.tail ?? Math.max(2, Math.floor(rows.length / 5));
      const head = draw.time ? Math.floor(draw.time * (o.speed ?? 30)) % rows.length : rows.length - 1;
      rows.forEach((row, i) => {
        const item = draw.item(row.key, row), previous = rows[i - 1];
        if (!previous) return;
        const age = head - i;
        const alpha = age >= 0 && age < tail ? 1 - age / tail : 0.12;
        draw.line([previous.x, previous.y, previous.z], [row.x, row.y, row.z], { color: fade(draw.series(row.series), alpha), width: draw.style["line-width"] * (1 + alpha) }, item);
      });
      const at = rows[head]!;
      draw.point([at.x, at.y, at.z], { size: draw.style["point-size"] * 2 }, draw.item(at.key, at));
    },
  });
}
