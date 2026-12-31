import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree } from "../geometry/tree.ts";
import { sector } from "../geometry/shapes.ts";

export type Sunburst3DRow = TreeRow;
export type Sunburst3DOptions = FigureOptions<readonly Sunburst3DRow[]>;
export type Sunburst3DHandle = FigureHandle<Sunburst3DRow, readonly Sunburst3DRow[], Sunburst3DOptions>;

export function sunburst3D(container: HTMLElement, options: Sunburst3DOptions = {}): Sunburst3DHandle {
  return figure(container, options, {
    name: "3D sunburst",
    equal: true,
    build(rows, draw) {
      for (const node of toTree(rows).nodes) {
        const from = node.start * Math.PI * 2, to = from + node.span * Math.PI * 2, inner = node.depth;
        const item = draw.item(node.id, { ...node.row, depth: node.depth, total: node.total });
        sector(draw, [0, 0, 0], inner * 1.02, inner + 0.98, from + 0.004, to - 0.004, 0.3 + node.height * 0.35, draw.series(node.depth), item);
        const a = (from + to) / 2;
        draw.label([Math.cos(a) * (inner + 0.5), 0.4 + node.height * 0.35, -Math.sin(a) * (inner + 0.5)], node.row.label ?? node.id, node.span, item);
      }
    },
  });
}
