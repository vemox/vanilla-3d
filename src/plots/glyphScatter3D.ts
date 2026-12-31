import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { box, sphere, cone } from "../geometry/shapes.ts";

export type GlyphScatter3DRow = XYZ;
export type GlyphScatter3DOptions = FigureOptions<readonly GlyphScatter3DRow[]> & { radius?: number };
export type GlyphScatter3DHandle = FigureHandle<GlyphScatter3DRow, readonly GlyphScatter3DRow[], GlyphScatter3DOptions>;

export function glyphScatter3D(container: HTMLElement, options: GlyphScatter3DOptions = {}): GlyphScatter3DHandle {
  return figure(container, options, {
    name: "3D glyph scatter plot",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      const radius = o.radius ?? 0.2;
      for (const row of rows) {
        const item = draw.item(row.key, row), color = draw.series(row.series);
        const r = radius * Math.sqrt(row.value ?? 1), kind = Math.abs(row.series ?? 0) % 3;
        if (kind === 0) sphere(draw, [row.x, row.y, row.z], r, color, item, 8);
        else if (kind === 1) box(draw, [row.x - r * 0.8, row.y - r * 0.8, row.z - r * 0.8], [row.x + r * 0.8, row.y + r * 0.8, row.z + r * 0.8], color, item);
        else cone(draw, [row.x, row.y - r, row.z], [row.x, row.y + r, row.z], r, color, item);
      }
    },
  });
}
