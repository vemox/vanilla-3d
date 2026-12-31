import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";

export type HiveGraph3DRow = GraphRow;
export type HiveGraph3DOptions = FigureOptions<GraphData>;
export type HiveGraph3DHandle = FigureHandle<HiveGraph3DRow, GraphData, HiveGraph3DOptions>;

export function hiveGraph3D(container: HTMLElement, options: HiveGraph3DOptions = {}): HiveGraph3DHandle {
  return figure(container, options, {
    name: "3D hive plot",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows);
      const axes = Math.max(2, graph.groups.length);
      const max = Math.max(1, ...graph.nodes.map((n) => n.degree));
      const used = new Map<string, number>();
      const at = graph.nodes.map((node): [number, number, number] => {
        const key = `${node.group}:${node.degree}`, n = used.get(key) ?? 0;
        used.set(key, n + 1);
        const angle = (node.group / axes) * Math.PI * 2, r = 1 + (node.degree / max) * 5 + n * 0.25;
        return [Math.cos(angle) * r, 0, Math.sin(angle) * r];
      });
      for (let g = 0; g < axes; g++) {
        const angle = (g / axes) * Math.PI * 2;
        draw.line([Math.cos(angle), 0, Math.sin(angle)], [Math.cos(angle) * 6.5, 0, Math.sin(angle) * 6.5], { color: draw.style["axis-color"], width: 2 });
      }
      drawGraph(draw, graph, at, { curve: (from, to) => [(from[0] + to[0]) * 0.35, 1.5, (from[2] + to[2]) * 0.35] });
    },
  });
}
