import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree } from "../geometry/tree.ts";
import { sphere, bezier } from "../geometry/shapes.ts";

export type RadialTree3DRow = TreeRow;
export type RadialTree3DOptions = FigureOptions<readonly RadialTree3DRow[]>;
export type RadialTree3DHandle = FigureHandle<RadialTree3DRow, readonly RadialTree3DRow[], RadialTree3DOptions>;

export function radialTree3D(container: HTMLElement, options: RadialTree3DOptions = {}): RadialTree3DHandle {
  return figure(container, options, {
    name: "3D radial tree",
    equal: true,
    build(rows, draw) {
      const { nodes } = toTree(rows);
      const at = (node: (typeof nodes)[number]): [number, number, number] => {
        const a = (node.start + node.span / 2) * Math.PI * 2, r = node.depth * 2;
        return [Math.cos(a) * r, node.height * 0.6, -Math.sin(a) * r];
      };
      for (const node of nodes) {
        const item = draw.item(node.id, { ...node.row, depth: node.depth, total: node.total }), p = at(node);
        sphere(draw, p, 0.2, draw.series(node.depth), item, 8);
        draw.label([p[0], p[1] + 0.35, p[2]], node.row.label ?? node.id, node.total, item);
        for (const child of node.children) {
          const q = at(child);
          draw.path(bezier(p, [p[0], q[1], p[2]], q, 12), { color: draw.style["axis-color"], width: 1 }, item);
        }
      }
    },
  });
}
