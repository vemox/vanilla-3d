import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree } from "../geometry/tree.ts";
import { sphere } from "../geometry/shapes.ts";

export type Tree3DRow = TreeRow;
export type Tree3DOptions = FigureOptions<readonly Tree3DRow[]>;
export type Tree3DHandle = FigureHandle<Tree3DRow, readonly Tree3DRow[], Tree3DOptions>;

export function tree3D(container: HTMLElement, options: Tree3DOptions = {}): Tree3DHandle {
  return figure(container, options, {
    name: "3D tree",
    equal: true,
    build(rows, draw) {
      const { roots, nodes } = toTree(rows);
      const at = new Map<string, [number, number, number]>();
      let leaf = 0;
      const place = (node: (typeof nodes)[number]): number => {
        const x = node.children.length ? node.children.reduce((s, c) => s + place(c), 0) / node.children.length : leaf++;
        at.set(node.id, [x, -node.depth * 1.5, (node.depth % 2) * 0.5]);
        return x;
      };
      roots.forEach(place);
      for (const node of nodes) {
        const item = draw.item(node.id, { ...node.row, depth: node.depth, total: node.total }), p = at.get(node.id)!;
        sphere(draw, p, 0.2, draw.series(node.depth), item, 8);
        draw.label([p[0], p[1] + 0.35, p[2]], node.row.label ?? node.id, node.height, item);
        for (const child of node.children) draw.line(p, at.get(child.id)!, { color: draw.style["axis-color"], width: 1 }, item);
      }
    },
  });
}
