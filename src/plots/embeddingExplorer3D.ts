import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { fade } from "../geometry/draw.ts";

export interface EmbeddingExplorer3DRow {
  x: number;
  y: number;
  z: number;
  label: string;
  group?: number;
  id?: string | number;
}
export type EmbeddingExplorer3DOptions = FigureOptions<readonly EmbeddingExplorer3DRow[]> & { query?: string; focus?: string | number; neighbours?: number };
export type EmbeddingExplorer3DHandle = FigureHandle<EmbeddingExplorer3DRow, readonly EmbeddingExplorer3DRow[], EmbeddingExplorer3DOptions>;

export function embeddingExplorer3D(container: HTMLElement, options: EmbeddingExplorer3DOptions = {}): EmbeddingExplorer3DHandle {
  return figure(container, options, {
    name: "3D embedding explorer",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      const query = o.query?.toLowerCase() ?? "";
      const focus = rows.find((r) => r.id === o.focus || r.key === String(o.focus));
      const near = focus
        ? [...rows].filter((r) => r !== focus).sort((a, b) => Math.hypot(a.x - focus.x, a.y - focus.y, a.z - focus.z) - Math.hypot(b.x - focus.x, b.y - focus.y, b.z - focus.z)).slice(0, o.neighbours ?? 8)
        : [];
      const chosen = new Set(focus ? [focus, ...near] : []);
      for (const row of rows) {
        const match = (!query || row.label.toLowerCase().includes(query)) && (!focus || chosen.has(row));
        const item = draw.item(row.key, row), color = draw.series(row.group);
        draw.point([row.x, row.y, row.z], { color: match ? color : fade(color, draw.style["dim-opacity"]) }, item);
        if (match) draw.label([row.x, row.y, row.z], row.label, chosen.has(row) ? 2 : 0, item);
        if (focus && near.includes(row)) draw.line([focus.x, focus.y, focus.z], [row.x, row.y, row.z], { color: draw.style["axis-color"], width: 1 }, item);
      }
    },
  });
}
