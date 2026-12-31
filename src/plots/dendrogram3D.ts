import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sphere } from "../geometry/shapes.ts";

export interface Dendrogram3DRow {
  id: string | number;
  x: number;
  y: number;
  z?: number;
  label?: string;
}
export type Dendrogram3DOptions = FigureOptions<readonly Dendrogram3DRow[]>;
export type Dendrogram3DHandle = FigureHandle<Dendrogram3DRow, readonly Dendrogram3DRow[], Dendrogram3DOptions>;

export function dendrogram3D(container: HTMLElement, options: Dendrogram3DOptions = {}): Dendrogram3DHandle {
  return figure(container, options, {
    name: "3D dendrogram",
    numbers: ["x", "y"],
    equal: true,
    build(rows, draw) {
      let clusters = rows.map((row) => ({ at: [row.x, 0, row.y] as [number, number, number], point: [row.x, row.z ?? 0, row.y], size: 1 }));
      for (const row of rows) {
        const item = draw.item(row.key, row);
        sphere(draw, [row.x, 0, row.y], 0.15, draw.series(0), item, 8);
        draw.label([row.x, -0.4, row.y], row.label ?? row.key, 0, item);
      }
      let merge = 0;
      while (clusters.length > 1) {
        let best = [0, 1], distance = Infinity;
        for (let i = 0; i < clusters.length; i++)
          for (let j = i + 1; j < clusters.length; j++) {
            const d = Math.hypot(...clusters[i]!.point.map((v, k) => v - clusters[j]!.point[k]!));
            if (d < distance) [best, distance] = [[i, j], d];
          }
        const a = clusters[best[0]!]!, b = clusters[best[1]!]!, size = a.size + b.size;
        const height = Math.max(a.at[1], b.at[1]) + distance * 0.6;
        const item = draw.item(`merge ${merge}`, { merge: merge++, distance, size });
        const color = draw.style["axis-color"];
        draw.line(a.at, [a.at[0], height, a.at[2]], { color }, item);
        draw.line(b.at, [b.at[0], height, b.at[2]], { color }, item);
        draw.line([a.at[0], height, a.at[2]], [b.at[0], height, b.at[2]], { color }, item);
        clusters = clusters.filter((c) => c !== a && c !== b);
        clusters.push({
          at: [(a.at[0] * a.size + b.at[0] * b.size) / size, height, (a.at[2] * a.size + b.at[2] * b.size) / size],
          point: a.point.map((v, k) => (v * a.size + b.point[k]! * b.size) / size),
          size,
        });
      }
    },
  });
}
