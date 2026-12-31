import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { eigen } from "../geometry/stats.ts";

export interface Embedding3DRow {
  vector: number[];
  label?: string;
  group?: number;
  id?: string | number;
}
export type Embedding3DOptions = FigureOptions<readonly Embedding3DRow[]>;
export type Embedding3DHandle = FigureHandle<Embedding3DRow, readonly Embedding3DRow[], Embedding3DOptions>;

export function embedding3D(container: HTMLElement, options: Embedding3DOptions = {}): Embedding3DHandle {
  return figure(container, options, {
    name: "3D embedding",
    accepts: (row) => Array.isArray(row.vector) && row.vector.length >= 3 && row.vector.every(Number.isFinite),
    equal: true,
    build(rows, draw) {
      if (!rows.length) return;
      const d = Math.min(64, ...rows.map((r) => r.vector.length));
      const mean = Array.from({ length: d }, (_, a) => rows.reduce((s, r) => s + r.vector[a]!, 0) / rows.length);
      const covariance = Array.from({ length: d }, (_, a) => Array.from({ length: d }, (_, b) => rows.reduce((s, r) => s + (r.vector[a]! - mean[a]!) * (r.vector[b]! - mean[b]!), 0) / Math.max(1, rows.length - 1)));
      const { values, vectors } = eigen(covariance);
      const order = [...values.keys()].sort((a, b) => values[b]! - values[a]!).slice(0, 3);
      for (const row of rows) {
        const at = order.map((i) => vectors[i]!.reduce((s, c, a) => s + c * (row.vector[a]! - mean[a]!), 0)) as [number, number, number];
        const item = draw.item(row.key, { label: row.label ?? row.key, group: row.group ?? 0 });
        draw.point(at, { color: draw.series(row.group) }, item);
        if (row.label) draw.label(at, row.label, 0, item);
      }
    },
  });
}
