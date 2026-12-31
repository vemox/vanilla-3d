import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { fibonacciSphere } from "../geometry/fibonacci.ts";
import { lerp, add, times } from "../geometry/vec.ts";

export type EdgeBundling3DRow = GraphRow;
export type EdgeBundling3DOptions = FigureOptions<GraphData> & { strength?: number };
export type EdgeBundling3DHandle = FigureHandle<EdgeBundling3DRow, GraphData, EdgeBundling3DOptions>;

export function edgeBundling3D(container: HTMLElement, options: EdgeBundling3DOptions = {}): EdgeBundling3DHandle {
  return figure(container, options, {
    name: "3D edge bundling",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw, o) {
      const graph = toGraph(rows);
      const places = fibonacciSphere(graph.nodes.length, 4);
      const order = [...graph.nodes.keys()].sort((a, b) => graph.nodes[a]!.group - graph.nodes[b]!.group);
      const at = graph.nodes.map((_, i) => places[order.indexOf(i)]!);
      const hubs = graph.groups.map((_, g) => {
        const members = at.filter((_, i) => graph.nodes[i]!.group === g);
        return times(members.reduce((s, p) => add(s, p), [0, 0, 0]), 0.6 / (members.length || 1));
      });
      const strength = o.strength ?? 0.8;
      drawGraph(draw, graph, at, {
        curve: (from, to, edge) => {
          const hub = times(add(hubs[graph.nodes[edge.from]!.group]!, hubs[graph.nodes[edge.to]!.group]!), 0.5);
          return lerp(times(add(from, to), 0.5), hub, strength);
        },
      });
    },
  });
}
