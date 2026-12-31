import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree } from "../geometry/tree.ts";
import { ellipsoid } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export type CirclePacking3DRow = TreeRow;
export type CirclePacking3DOptions = FigureOptions<readonly CirclePacking3DRow[]>;
export type CirclePacking3DHandle = FigureHandle<CirclePacking3DRow, readonly CirclePacking3DRow[], CirclePacking3DOptions>;

export function circlePacking3D(container: HTMLElement, options: CirclePacking3DOptions = {}): CirclePacking3DHandle {
  return figure(container, options, {
    name: "3D circle packing",
    equal: true,
    build(rows, draw) {
      const { roots } = toTree(rows);
      const place = (node: (typeof roots)[number], center: [number, number, number], radius: number): void => {
        const item = draw.item(node.id, { ...node.row, depth: node.depth, total: node.total });
        const color = draw.series(node.depth);
        ellipsoid(draw, center, [[radius, 0, 0], [0, radius, 0], [0, 0, radius]], node.children.length ? fade(color, 0.12) : color, item, 12);
        draw.label([center[0], center[1] + radius, center[2]], node.row.label ?? node.id, radius, item);
        const sum = node.children.reduce((s, c) => s + Math.cbrt(c.total), 0) || 1;
        const n = node.children.length;
        node.children.forEach((child, i) => {
          const r = n === 1 ? radius * 0.8 : Math.min(radius * 0.48, (radius * 1.5 * Math.cbrt(child.total)) / sum);
          const y = n === 1 ? 0 : 1 - ((i + 0.5) / n) * 2, ring = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
          const reach = n === 1 ? 0 : radius - r;
          place(child, [center[0] + Math.cos(a) * ring * reach, center[1] + y * reach, center[2] + Math.sin(a) * ring * reach], r);
        });
      };
      roots.forEach((root, i) => place(root, [i * 11, 0, 0], 5));
    },
  });
}
