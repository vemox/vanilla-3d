import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { ranks } from "../geometry/layout.ts";

export type DagGraph3DRow = GraphRow;
export type DagGraph3DOptions = FigureOptions<GraphData>;
export type DagGraph3DHandle = FigureHandle<DagGraph3DRow, GraphData, DagGraph3DOptions>;

export function dagGraph3D(container: HTMLElement, options: DagGraph3DOptions = {}): DagGraph3DHandle {
  return figure(container, options, {
    name: "3D directed acyclic graph",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows), rank = ranks(graph);
      const lanes = new Map<number, number>();
      const at = graph.nodes.map((node, i): [number, number, number] => {
        const n = lanes.get(rank[i]!) ?? 0;
        lanes.set(rank[i]!, n + 1);
        return [rank[i]! * 2, node.group * 1.5, n * 1.2];
      });
      drawGraph(draw, graph, at, { directed: true });
    },
  });
}
