import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { circle } from "../geometry/layout.ts";

export type BipartiteGraph3DRow = GraphRow;
export type BipartiteGraph3DOptions = FigureOptions<GraphData>;
export type BipartiteGraph3DHandle = FigureHandle<BipartiteGraph3DRow, GraphData, BipartiteGraph3DOptions>;

export function bipartiteGraph3D(container: HTMLElement, options: BipartiteGraph3DOptions = {}): BipartiteGraph3DHandle {
  return figure(container, options, {
    name: "3D bipartite graph",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows);
      const sides = [graph.nodes.filter((n) => n.group === 0), graph.nodes.filter((n) => n.group !== 0)];
      const places = sides.map((side, s) => circle(side.length, Math.max(1, side.length / 6), s ? -1.5 : 1.5));
      drawGraph(draw, graph, graph.nodes.map((n) => places[n.group ? 1 : 0]![sides[n.group ? 1 : 0]!.indexOf(n)]!), {});
    },
  });
}
