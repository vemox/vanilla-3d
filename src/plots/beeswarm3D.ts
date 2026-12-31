import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy, extent } from "../geometry/stats.ts";

export interface Beeswarm3DRow {
  group: string;
  value: number;
  id?: string | number;
}
export type Beeswarm3DOptions = FigureOptions<readonly Beeswarm3DRow[]>;
export type Beeswarm3DHandle = FigureHandle<Beeswarm3DRow, readonly Beeswarm3DRow[], Beeswarm3DOptions>;

export function beeswarm3D(container: HTMLElement, options: Beeswarm3DOptions = {}): Beeswarm3DHandle {
  return figure(container, options, {
    name: "3D beeswarm plot",
    numbers: ["value"],
    build(rows, draw) {
      const groups = groupBy(rows, (r) => r.group);
      const [low, high] = extent(rows.map((r) => r.value));
      const step = (high - low) / 40 || 1;
      draw.category(0, [...groups.keys()]);
      draw.names = ["group", "value", "spread"];
      [...groups.values()].forEach((list, g) => {
        const taken = new Map<number, number>();
        for (const row of [...list].sort((a, b) => a.value - b.value)) {
          const bin = Math.round(row.value / step), n = taken.get(bin) ?? 0;
          taken.set(bin, n + 1);
          const ring = Math.ceil(Math.sqrt(n / 3)), angle = n * 2.4;
          draw.point([g + 0.5 + Math.cos(angle) * ring * 0.08, row.value, Math.sin(angle) * ring * 0.08], { color: draw.series(g) }, draw.item(row.key, row));
        }
      });
      draw.domains[2] = [-0.5, 0.5];
    },
  });
}
