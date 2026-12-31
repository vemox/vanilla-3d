import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sphere } from "../geometry/shapes.ts";

export interface PackedSphere3DRow {
  value: number;
  group?: string;
  label?: string;
  id?: string | number;
}
export type PackedSphere3DOptions = FigureOptions<readonly PackedSphere3DRow[]>;
export type PackedSphere3DHandle = FigureHandle<PackedSphere3DRow, readonly PackedSphere3DRow[], PackedSphere3DOptions>;

export function packedSphere3D(container: HTMLElement, options: PackedSphere3DOptions = {}): PackedSphere3DHandle {
  return figure(container, options, {
    name: "3D packed spheres",
    numbers: ["value"],
    accepts: (row) => row.value > 0,
    equal: true,
    build(rows, draw) {
      const groups = [...new Set(rows.map((r) => r.group ?? ""))];
      const placed: { at: [number, number, number]; r: number }[] = [];
      for (const row of [...rows].sort((a, b) => b.value - a.value)) {
        const r = Math.cbrt(row.value);
        let at: [number, number, number] = [0, 0, 0];
        for (let step = 0; placed.some((p) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1], p.at[2] - at[2]) < p.r + r); step++) {
          const d = r * 0.2 * Math.sqrt(step), y = 1 - ((step % 64) + 0.5) / 32, ring = Math.sqrt(Math.max(0, 1 - y * y)), a = step * 2.399963;
          at = [Math.cos(a) * ring * d, y * d, Math.sin(a) * ring * d];
        }
        placed.push({ at, r });
        const item = draw.item(row.key, row);
        sphere(draw, at, r, draw.series(groups.indexOf(row.group ?? "")), item, 12);
        if (row.label) draw.label([at[0], at[1] + r, at[2]], row.label, row.value, item);
      }
    },
  });
}
