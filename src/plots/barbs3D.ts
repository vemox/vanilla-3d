import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample } from "../geometry/field.ts";
import { add, times, size, unit, frameOf } from "../geometry/vec.ts";
import { extent } from "../geometry/stats.ts";

export type Barbs3DRow = Sample;
export type Barbs3DOptions = FigureOptions<readonly Barbs3DRow[]>;
export type Barbs3DHandle = FigureHandle<Barbs3DRow, readonly Barbs3DRow[], Barbs3DOptions>;

export function barbs3D(container: HTMLElement, options: Barbs3DOptions = {}): Barbs3DHandle {
  return figure(container, options, {
    name: "3D wind barbs",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw) {
      const span = Math.max(1e-9, ...[0, 1, 2].map((a) => {
        const [low, high] = extent(rows.map((r) => [r.x, r.y, r.z][a]!));
        return high - low;
      }));
      const length = span / (Math.cbrt(rows.length) || 1) * 0.8;
      for (const row of rows) {
        const speed = size([row.u, row.v, row.w]), item = draw.item(row.key, { ...row, speed });
        const at: [number, number, number] = [row.x, row.y, row.z], look = { color: draw.series(0), width: 1.5 };
        if (speed < 2.5) {
          draw.point(at, { size: 5 }, item);
          continue;
        }
        const tail = unit([-row.u, -row.v, -row.w]), [side] = frameOf(tail);
        const end = add(at, times(tail, length));
        draw.line(at, end, look, item);
        let rest = Math.round(speed / 5) * 5, offset = 0;
        const along = (d: number) => add(end, times(tail, -d * length));
        const feather = (d: number, size_: number) => add(along(d), add(times(side, size_ * length), times(tail, size_ * length * 0.35)));
        while (rest >= 50) {
          draw.triangle(along(offset), feather(offset, 0.35), along(offset + 0.14), look.color, item, false);
          rest -= 50;
          offset += 0.18;
        }
        while (rest >= 10) {
          draw.line(along(offset), feather(offset, 0.35), look, item);
          rest -= 10;
          offset += 0.12;
        }
        if (rest >= 5) draw.line(along(offset || 0.12), feather(offset || 0.12, 0.18), look, item);
      }
    },
  });
}
