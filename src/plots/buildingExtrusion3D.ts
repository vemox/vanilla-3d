import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { earClip } from "../geometry/triangulate.ts";
import { extent } from "../geometry/stats.ts";

export interface BuildingExtrusion3DRow {
  footprint: [number, number][];
  height: number;
  base?: number;
  name?: string;
  id?: string | number;
}
export type BuildingExtrusion3DOptions = FigureOptions<readonly BuildingExtrusion3DRow[]>;
export type BuildingExtrusion3DHandle = FigureHandle<BuildingExtrusion3DRow, readonly BuildingExtrusion3DRow[], BuildingExtrusion3DOptions>;

export function buildingExtrusion3D(container: HTMLElement, options: BuildingExtrusion3DOptions = {}): BuildingExtrusion3DHandle {
  return figure(container, options, {
    name: "3D building extrusion",
    numbers: ["height"],
    accepts: (row) => Array.isArray(row.footprint) && row.footprint.length > 2 && row.footprint.every((p) => p.every(Number.isFinite)),
    equal: true,
    build(rows, draw) {
      const [low, high] = extent(rows.map((r) => r.height));
      for (const row of rows) {
        const item = draw.item(row.key, { name: row.name ?? row.key, height: row.height });
        const color = draw.ramp((row.height - low) / (high - low || 1)), y0 = row.base ?? 0, y1 = y0 + row.height;
        row.footprint.forEach(([x, z], i) => {
          const [nx, nz] = row.footprint[(i + 1) % row.footprint.length]!;
          draw.quad([x, y0, z], [nx, y0, nz], [nx, y1, nz], [x, y1, z], color, item);
          draw.line([x, y1, z], [nx, y1, nz], { color: draw.style.foreground, width: 1 }, item);
        });
        for (const [a, b, c] of earClip(row.footprint)) {
          const p = (i: number): [number, number, number] => [row.footprint[i]![0], y1, row.footprint[i]![1]];
          draw.triangle(p(a), p(b), p(c), color, item);
        }
      }
    },
  });
}
