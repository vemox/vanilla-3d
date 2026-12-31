import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree } from "../geometry/tree.ts";
import { sphere } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export type ConeTree3DRow = TreeRow;
export type ConeTree3DOptions = FigureOptions<readonly ConeTree3DRow[]>;
export type ConeTree3DHandle = FigureHandle<ConeTree3DRow, readonly ConeTree3DRow[], ConeTree3DOptions>;

export function coneTree3D(container: HTMLElement, options: ConeTree3DOptions = {}): ConeTree3DHandle {
  return figure(container, options, {
    name: "3D cone tree",
    equal: true,
    build(rows, draw) {
      const { roots, nodes } = toTree(rows);
      const leaves = new Map<string, number>();
      const count = (node: (typeof nodes)[number]): number => {
        const n = node.children.reduce((s, c) => s + count(c), 0) || 1;
        leaves.set(node.id, n);
        return n;
      };
      roots.forEach(count);
      const place = (node: (typeof nodes)[number], p: [number, number, number]): void => {
        const item = draw.item(node.id, { ...node.row, depth: node.depth, total: node.total });
        sphere(draw, p, 0.22, draw.series(node.depth), item, 8);
        draw.label([p[0], p[1] + 0.4, p[2]], node.row.label ?? node.id, node.height, item);
        if (!node.children.length) return;
        const radius = node.children.length > 1 ? 0.3 * leaves.get(node.id)! ** 0.8 + 0.4 : 0;
        const circle = node.children.map((_, i): [number, number, number] => {
          const a = (i / node.children.length) * Math.PI * 2 + node.depth;
          return [p[0] + Math.cos(a) * radius, p[1] - 2, p[2] - Math.sin(a) * radius];
        });
        circle.forEach((q, i) => {
          draw.line(p, q, { color: draw.style["axis-color"], width: 1 }, item);
          draw.triangle(p, q, circle[(i + 1) % circle.length]!, fade(draw.series(node.depth), 0.14), item, false);
          place(node.children[i]!, q);
        });
      };
      roots.forEach((root, i) => place(root, [i * 8, 0, 0]));
    },
  });
}
