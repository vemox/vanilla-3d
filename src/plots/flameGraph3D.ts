import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type TreeRow, toTree } from "../geometry/tree.ts";
import { box } from "../geometry/shapes.ts";

export type FlameGraph3DRow = TreeRow;
export type FlameGraph3DOptions = FigureOptions<readonly FlameGraph3DRow[]>;
export type FlameGraph3DHandle = FigureHandle<FlameGraph3DRow, readonly FlameGraph3DRow[], FlameGraph3DOptions>;

export function flameGraph3D(container: HTMLElement, options: FlameGraph3DOptions = {}): FlameGraph3DHandle {
  return figure(container, options, {
    name: "3D flame graph",
    equal: true,
    build(rows, draw) {
      for (const node of toTree(rows).nodes) {
        const x = node.start * 14 - 7, width = node.span * 14, y = node.depth * 0.7;
        const self = node.total - node.children.reduce((s, c) => s + c.total, 0);
        const item = draw.item(node.id, { name: node.row.label ?? node.id, total: node.total, self });
        box(draw, [x + 0.01, y, -0.5], [x + width - 0.01, y + 0.66, 0.5], draw.ramp(node.total ? self / node.total : 0), item);
        draw.label([x + width / 2, y + 0.33, 0.6], node.row.label ?? node.id, width, item);
      }
    },
  });
}
