import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { extent } from "../geometry/stats.ts";

export interface SplomCubeRow {
  values: number[];
  series?: number;
  id?: string | number;
}
export type SplomCubeOptions = FigureOptions<readonly SplomCubeRow[]> & { dimensions?: string[] };
export type SplomCubeHandle = FigureHandle<SplomCubeRow, readonly SplomCubeRow[], SplomCubeOptions>;

export function splomCube(container: HTMLElement, options: SplomCubeOptions = {}): SplomCubeHandle {
  return figure(container, options, {
    name: "3D scatter plot matrix",
    accepts: (row) => Array.isArray(row.values) && row.values.length >= 3 && row.values.every(Number.isFinite),
    equal: true,
    build(rows, draw, o) {
      const count = Math.min(5, rows[0]?.values.length ?? 0);
      const scales = Array.from({ length: count }, (_, d) => extent(rows.map((r) => r.values[d]!)));
      const norm = (v: number, d: number): number => (v - scales[d]![0]) / (scales[d]![1] - scales[d]![0] || 1);
      let cell = 0;
      for (let a = 0; a < count; a++)
        for (let b = a + 1; b < count; b++)
          for (let c = b + 1; c < count; c++, cell++) {
            const ox = (cell % 4) * 1.5, oz = Math.floor(cell / 4) * 1.5;
            for (const [p, q] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
              const color = draw.style["axis-color"];
              draw.line([ox, p, oz + q], [ox + 1, p, oz + q], { color, width: 1 });
              draw.line([ox + p, 0, oz + q], [ox + p, 1, oz + q], { color, width: 1 });
              draw.line([ox + p, q, oz], [ox + p, q, oz + 1], { color, width: 1 });
            }
            draw.label([ox + 0.5, 1.15, oz + 0.5], [a, b, c].map((d) => o.dimensions?.[d] ?? `d${d}`).join(" · "), 1);
            for (const row of rows)
              draw.point([ox + norm(row.values[a]!, a), norm(row.values[b]!, b), oz + norm(row.values[c]!, c)], { color: draw.series(row.series), size: draw.style["point-size"] * 0.6 }, draw.item(row.key, row));
          }
    },
  });
}
