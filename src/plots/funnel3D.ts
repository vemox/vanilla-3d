import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { prism, ring } from "../geometry/shapes.ts";

export interface Funnel3DRow {
  stage: string;
  value: number;
  id?: string | number;
}
export type Funnel3DOptions = FigureOptions<readonly Funnel3DRow[]>;
export type Funnel3DHandle = FigureHandle<Funnel3DRow, readonly Funnel3DRow[], Funnel3DOptions>;

export function funnel3D(container: HTMLElement, options: Funnel3DOptions = {}): Funnel3DHandle {
  return figure(container, options, {
    name: "3D funnel chart",
    numbers: ["value"],
    id: (row) => row.id ?? row.stage,
    accepts: (row) => row.value >= 0,
    equal: true,
    build(rows, draw) {
      const max = Math.max(1e-9, ...rows.map((r) => r.value));
      rows.forEach((row, i) => {
        const next = rows[i + 1] ?? row, radius = Math.max(0.05, (row.value / max) * 3), below = Math.max(0.05, (next.value / max) * 3);
        const item = draw.item(row.key, { ...row, ofFirst: row.value / (rows[0]!.value || 1) }), y = -i;
        prism(draw, ring(0, 0, below, below, 32), y, y + 0.92, draw.series(i), item, radius / below);
        draw.label([radius + 0.4, y + 0.5, 0], `${row.stage}`, rows.length - i, item);
      });
    },
  });
}
