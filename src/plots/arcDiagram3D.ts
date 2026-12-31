import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";

export type ArcDiagram3DRow = GraphRow;
export type ArcDiagram3DOptions = FigureOptions<GraphData>;
export type ArcDiagram3DHandle = FigureHandle<ArcDiagram3DRow, GraphData, ArcDiagram3DOptions>;

export function arcDiagram3D(container: HTMLElement, options: ArcDiagram3DOptions = {}): ArcDiagram3DHandle {
  return figure(container, options, {
    name: "3D arc diagram",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows);
      const at = graph.nodes.map((_, i): [number, number, number] => [i, 0, 0]);
      drawGraph(draw, graph, at, {
        radius: 0.2,
        curve: (from, to, edge) => {
          const lift = Math.abs(to[0] - from[0]) * 0.8, angle = graph.nodes[edge.from]!.group * 0.9;
          return [(from[0] + to[0]) / 2, Math.cos(angle) * lift, Math.sin(angle) * lift];
        },
      });
    },
  });
}
