import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree } from "../geometry/tree.ts";
import { box } from "../geometry/shapes.ts";

export type Icicle3DRow = TreeRow;
export type Icicle3DOptions = FigureOptions<readonly Icicle3DRow[]>;
export type Icicle3DHandle = FigureHandle<Icicle3DRow, readonly Icicle3DRow[], Icicle3DOptions>;

export function icicle3D(container: HTMLElement, options: Icicle3DOptions = {}): Icicle3DHandle {
  return figure(container, options, {
    name: "3D icicle chart",
    equal: true,
    build(rows, draw) {
      for (const node of toTree(rows).nodes) {
        const x = node.start * 12 - 6, width = node.span * 12, y = -node.depth;
        const item = draw.item(node.id, { ...node.row, depth: node.depth, total: node.total });
        box(draw, [x + 0.02, y, -0.5], [x + width - 0.02, y + 0.94, 0.5 + node.height * 0.2], draw.series(node.depth), item);
        draw.label([x + width / 2, y + 0.5, 0.6 + node.height * 0.2], node.row.label ?? node.id, width, item);
      }
    },
  });
}
