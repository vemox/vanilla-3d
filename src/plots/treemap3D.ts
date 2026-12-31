import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree, squarify } from "../geometry/tree.ts";
import { box } from "../geometry/shapes.ts";

export type Treemap3DRow = TreeRow;
export type Treemap3DOptions = FigureOptions<readonly Treemap3DRow[]>;
export type Treemap3DHandle = FigureHandle<Treemap3DRow, readonly Treemap3DRow[], Treemap3DOptions>;

export function treemap3D(container: HTMLElement, options: Treemap3DOptions = {}): Treemap3DHandle {
  return figure(container, options, {
    name: "3D treemap",
    equal: true,
    build(rows, draw) {
      const { roots, nodes } = toTree(rows);
      const lay = (list: typeof nodes, rect: { x: number; z: number; width: number; depth: number }): void => {
        squarify(list.map((n) => n.total), rect).forEach((r, i) => {
          const node = list[i]!, gap = Math.min(r.width, r.depth) * 0.04, y = node.depth * 0.5;
          const item = draw.item(node.id, { ...node.row, depth: node.depth, total: node.total });
          box(draw, [r.x + gap, y, r.z + gap], [r.x + r.width - gap, y + 0.45, r.z + r.depth - gap], draw.series(node.depth), item);
          draw.label([r.x + r.width / 2, y + 0.55, r.z + r.depth / 2], node.row.label ?? node.id, node.total - node.depth, item);
          if (node.children.length) lay(node.children, { x: r.x + gap, z: r.z + gap, width: r.width - gap * 2, depth: r.depth - gap * 2 });
        });
      };
      lay(roots, { x: -5, z: -5, width: 10, depth: 10 });
    },
  });
}
