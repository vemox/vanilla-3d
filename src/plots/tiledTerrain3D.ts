import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sheet } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";

export interface TiledTerrain3DRow {
  tx: number;
  tz: number;
  size: number;
  values: number[];
  id?: string | number;
}
export type TiledTerrain3DOptions = FigureOptions<readonly TiledTerrain3DRow[]> & { detail?: number };
export type TiledTerrain3DHandle = FigureHandle<TiledTerrain3DRow, readonly TiledTerrain3DRow[], TiledTerrain3DOptions>;

export function tiledTerrain3D(container: HTMLElement, options: TiledTerrain3DOptions = {}): TiledTerrain3DHandle {
  return figure(container, options, {
    name: "3D tiled terrain",
    numbers: ["tx", "tz", "size"],
    id: (row) => row.id ?? `${row.tx}/${row.tz}`,
    accepts: (row) => Array.isArray(row.values) && row.size > 1 && row.values.length === row.size * row.size,
    equal: true,
    build(rows, draw, o) {
      const [low, high] = extent(rows.flatMap((r) => r.values));
      const color = (y: number) => draw.ramp((y - low) / (high - low || 1));
      const vertices = rows.reduce((s, r) => s + r.values.length, 0);
      const skip = o.detail ?? Math.max(1, Math.ceil(Math.sqrt(vertices / 40_000)));
      for (const row of rows) {
        const steps: number[] = [];
        for (let i = 0; i < row.size - 1; i += skip) steps.push(i);
        steps.push(row.size - 1);
        const span = row.size - 1;
        const grid = steps.map((j) => steps.map((i): [number, number, number] => [row.tx * span + i, row.values[j * row.size + i]!, row.tz * span + j]));
        const item = draw.item(row.key, { tile: `${row.tx}/${row.tz}`, size: row.size, step: skip });
        sheet(draw, grid, (p) => color(p[1]), () => item);
      }
    },
  });
}
