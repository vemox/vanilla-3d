import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";

export type OctreePointCloud3DRow = XYZ;
export type OctreePointCloud3DOptions = FigureOptions<readonly OctreePointCloud3DRow[]> & { budget?: number };
export type OctreePointCloud3DHandle = FigureHandle<OctreePointCloud3DRow, readonly OctreePointCloud3DRow[], OctreePointCloud3DOptions>;

export function octreePointCloud3D(container: HTMLElement, options: OctreePointCloud3DOptions = {}): OctreePointCloud3DHandle {
  return figure(container, options, {
    name: "3D octree point cloud",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw, o) {
      const budget = o.budget ?? 20_000;
      const span = Math.max(1e-9, ...rows.map((r) => Math.max(Math.abs(r.x), Math.abs(r.y), Math.abs(r.z))));
      let cells = new Map<string, typeof rows[number][]>();
      for (let level = 2; level <= 10; level++) {
        const next = new Map<string, typeof rows[number][]>();
        const size = (span * 2) / 2 ** level;
        for (const row of rows) {
          const key = `${Math.floor(row.x / size)},${Math.floor(row.y / size)},${Math.floor(row.z / size)}`;
          const list = next.get(key);
          if (list) list.push(row);
          else next.set(key, [row]);
        }
        if (next.size > budget && cells.size) break;
        cells = next;
      }
      for (const [key, list] of cells) {
        const first = list[0]!;
        const record = list.length === 1 ? first : { x: first.x, y: first.y, z: first.z, count: list.length };
        draw.point([first.x, first.y, first.z], { color: draw.series(first.series), size: draw.style["point-size"] * Math.min(2, 0.5 + Math.log10(list.length) / 2) }, draw.item(list.length === 1 ? first.key : key, record));
      }
    },
  });
}
