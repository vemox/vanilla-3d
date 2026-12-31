import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { streamline } from "../geometry/field.ts";
import { size } from "../geometry/vec.ts";

export interface PhasePortrait3DRow {
  start: [number, number, number];
  id?: string | number;
}
export type PhasePortrait3DOptions = FigureOptions<readonly PhasePortrait3DRow[]> & { system?: (p: [number, number, number]) => [number, number, number]; step?: number; steps?: number };
export type PhasePortrait3DHandle = FigureHandle<PhasePortrait3DRow, readonly PhasePortrait3DRow[], PhasePortrait3DOptions>;

export function phasePortrait3D(container: HTMLElement, options: PhasePortrait3DOptions = {}): PhasePortrait3DHandle {
  return figure(container, options, {
    name: "3D phase portrait",
    accepts: (row) => row.start?.every(Number.isFinite),
    equal: true,
    build(rows, draw, o) {
      const system = o.system ?? (([x, y, z]: [number, number, number]): [number, number, number] => [y, z, -x - y * 0.5 - z * 0.6]);
      rows.forEach((row, n) => {
        const item = draw.item(row.key, { start: row.start.join(", ") });
        const path = streamline(system, row.start, o.step ?? 0.08, o.steps ?? 400, (p) => size(p) < 1e3);
        for (let i = 1; i < path.length; i++) draw.line(path[i - 1]!, path[i]!, { color: draw.series(n), width: 1.5 }, item);
        draw.point(row.start, { color: draw.series(n) }, item);
      });
    },
  });
}
