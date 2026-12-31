import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { toTree } from "../geometry/tree.ts";
import { sphere } from "../geometry/shapes.ts";

export interface Phylogeny3DRow {
  id: string | number;
  parent?: string | number;
  length?: number;
  label?: string;
}
export type Phylogeny3DOptions = FigureOptions<readonly Phylogeny3DRow[]>;
export type Phylogeny3DHandle = FigureHandle<Phylogeny3DRow, readonly Phylogeny3DRow[], Phylogeny3DOptions>;

export function phylogeny3D(container: HTMLElement, options: Phylogeny3DOptions = {}): Phylogeny3DHandle {
  return figure(container, options, {
    name: "3D phylogenetic tree",
    equal: true,
    build(rows, draw) {
      const { roots, nodes } = toTree(rows);
      const lengths = new Map(rows.map((r) => [String(r.id), r.length ?? 1]));
      const place = (node: (typeof nodes)[number], distance: number, from?: [number, number, number]): void => {
        const a = (node.start + node.span / 2) * Math.PI * 2, r = 0.6 + distance;
        const p: [number, number, number] = [Math.cos(a) * r, distance * 0.3, -Math.sin(a) * r];
        const item = draw.item(node.id, { id: node.id, branch: lengths.get(node.id)!, distance });
        if (from) {
          const turn: [number, number, number] = [Math.cos(a) * Math.hypot(from[0], from[2]), from[1], -Math.sin(a) * Math.hypot(from[0], from[2])];
          draw.line(from, turn, { color: draw.series(node.depth), width: 1 }, item);
          draw.line(turn, p, { color: draw.series(node.depth) }, item);
        }
        sphere(draw, p, 0.1, draw.series(node.depth), item, 6);
        if (!node.children.length) draw.label([p[0] * 1.08, p[1] + 0.2, p[2] * 1.08], node.row.id.toString(), 1, item);
        for (const child of node.children) place(child, distance + lengths.get(child.id)!, p);
      };
      roots.forEach((root) => place(root, 0));
    },
  });
}
