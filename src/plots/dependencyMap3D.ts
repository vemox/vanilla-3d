import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { circle, ranks } from "../geometry/layout.ts";

export type DependencyMap3DRow = GraphRow;
export type DependencyMap3DOptions = FigureOptions<GraphData>;
export type DependencyMap3DHandle = FigureHandle<DependencyMap3DRow, GraphData, DependencyMap3DOptions>;

export function dependencyMap3D(container: HTMLElement, options: DependencyMap3DOptions = {}): DependencyMap3DHandle {
  return figure(container, options, {
    name: "3D dependency map",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows), rank = ranks(graph);
      const cyclic = new Set<number>();
      for (const edge of graph.edges) if (rank[edge.to]! <= rank[edge.from]!) cyclic.add(edge.from).add(edge.to);
      const centers = circle(graph.groups.length, graph.groups.length > 1 ? 4 : 0);
      const used = graph.groups.map(() => 0);
      const counts = graph.groups.map((_, g) => graph.nodes.filter((n) => n.group === g).length);
      const at = graph.nodes.map((node, i): [number, number, number] => {
        const k = used[node.group]!++, p = circle(counts[node.group]!, 0.4 + counts[node.group]! / 8)[k]!;
        return [centers[node.group]![0] + p[0], rank[i]! * 1.2, centers[node.group]![2] + p[2]];
      });
      drawGraph(draw, graph, at, { directed: true, color: (node, i) => (cyclic.has(i) ? draw.style["colormap-high"] : draw.series(node.group)) });
      graph.groups.forEach((group, g) => draw.label([centers[g]![0], -0.8, centers[g]![2]], group, 1e6));
    },
  });
}
