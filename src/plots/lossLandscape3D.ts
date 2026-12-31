import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { delaunay } from "../geometry/triangulate.ts";
import { extent } from "../geometry/stats.ts";

export interface LossLandscape3DRow {
  x: number;
  z: number;
  loss: number;
  step?: number;
  id?: string | number;
}
export type LossLandscape3DOptions = FigureOptions<readonly LossLandscape3DRow[]>;
export type LossLandscape3DHandle = FigureHandle<LossLandscape3DRow, readonly LossLandscape3DRow[], LossLandscape3DOptions>;

export function lossLandscape3D(container: HTMLElement, options: LossLandscape3DOptions = {}): LossLandscape3DHandle {
  return figure(container, options, {
    name: "3D loss landscape",
    numbers: ["x", "z", "loss"],
    build(rows, draw) {
      const surface = rows.filter((r) => r.step === undefined), path = rows.filter((r) => r.step !== undefined).sort((a, b) => a.step! - b.step!);
      const [low, high] = extent(surface.map((r) => r.loss));
      const color = (v: number) => draw.ramp((v - low) / (high - low || 1));
      draw.names = ["x", "loss", "z"];
      for (const tri of delaunay(surface.map((r): [number, number] => [r.x, r.z]))) {
        const [a, b, c] = tri.map((i) => surface[i]!) as [typeof rows[number], typeof rows[number], typeof rows[number]];
        draw.triangle([a.x, a.loss, a.z], [b.x, b.loss, b.z], [c.x, c.loss, c.z], [color(a.loss), color(b.loss), color(c.loss)], draw.item(a.key, a));
      }
      path.forEach((row, i) => {
        const item = draw.item(row.key, row), before = path[i - 1], lift = (high - low) * 0.02;
        if (before) draw.line([before.x, before.loss + lift, before.z], [row.x, row.loss + lift, row.z], { color: draw.style.foreground }, item);
        draw.point([row.x, row.loss + lift, row.z], { color: draw.style.foreground }, item);
      });
    },
  });
}
