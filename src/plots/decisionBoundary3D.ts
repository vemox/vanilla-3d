import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { isosurface } from "../geometry/isosurface.ts";
import { extent } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface DecisionBoundary3DRow {
  x: number;
  y: number;
  z: number;
  label: number;
  id?: string | number;
}
export type DecisionBoundary3DOptions = FigureOptions<readonly DecisionBoundary3DRow[]> & { resolution?: number };
export type DecisionBoundary3DHandle = FigureHandle<DecisionBoundary3DRow, readonly DecisionBoundary3DRow[], DecisionBoundary3DOptions>;

export function decisionBoundary3D(container: HTMLElement, options: DecisionBoundary3DOptions = {}): DecisionBoundary3DHandle {
  return figure(container, options, {
    name: "3D decision boundary",
    numbers: ["x", "y", "z", "label"],
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) draw.point([row.x, row.y, row.z], { color: draw.series(row.label > 0 ? 1 : 0) }, draw.item(row.key, row));
      if (!rows.some((r) => r.label > 0) || !rows.some((r) => r.label <= 0)) return;
      const n = o.resolution ?? 20;
      const axes = (["x", "y", "z"] as const).map((k) => extent(rows.map((r) => r[k])));
      const world = (p: readonly number[]) => p.map((v, a) => axes[a]![0] + (v / (n - 1)) * (axes[a]![1] - axes[a]![0])) as [number, number, number];
      const value = (i: number, j: number, k: number): number => {
        const [x, y, z] = world([i, j, k]);
        let sum = 0, weight = 0;
        for (const row of rows) {
          const w = 1 / (((row.x - x) ** 2 + (row.y - y) ** 2 + (row.z - z) ** 2) ** 2 + 1e-9);
          sum += (row.label > 0 ? 1 : 0) * w;
          weight += w;
        }
        return sum / weight;
      };
      const item = draw.item("boundary", { level: 0.5 });
      for (const [a, b, c] of isosurface([n, n, n], value, 0.5)) draw.triangle(world(a), world(b), world(c), fade(draw.style["series-3"], 0.6), item);
    },
  });
}
