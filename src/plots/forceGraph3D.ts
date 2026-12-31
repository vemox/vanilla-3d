import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { simulation, forceLayout } from "../geometry/layout.ts";

export type ForceGraph3DRow = GraphRow;
export type ForceGraph3DOptions = FigureOptions<GraphData> & { directed?: boolean; labelCount?: number };
export type ForceGraph3DHandle = FigureHandle<ForceGraph3DRow, GraphData, ForceGraph3DOptions>;

export function forceGraph3D(container: HTMLElement, options: ForceGraph3DOptions = {}): ForceGraph3DHandle {
  const state = simulation();
  return figure(container, options, {
    name: "3D force-directed graph",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw, o) {
      const graph = toGraph(rows);
      const layout = forceLayout(state, graph);
      draw.again = layout.again;
      drawGraph(draw, graph, layout.at, { directed: o.directed ?? false, labels: o.labelCount ?? 12 });
    },
  });
}
