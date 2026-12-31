import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { rings, ranks } from "../geometry/layout.ts";

export type LayeredGraph3DRow = GraphRow;
export type LayeredGraph3DOptions = FigureOptions<GraphData>;
export type LayeredGraph3DHandle = FigureHandle<LayeredGraph3DRow, GraphData, LayeredGraph3DOptions>;

export function layeredGraph3D(container: HTMLElement, options: LayeredGraph3DOptions = {}): LayeredGraph3DHandle {
  return figure(container, options, {
    name: "3D layered graph",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows), auto = ranks(graph);
      drawGraph(draw, graph, rings(graph.nodes.map((n, i) => n.row.layer ?? auto[i]!), 1, 2), { directed: true });
    },
  });
}
