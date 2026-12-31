import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { sector } from "../geometry/shapes.ts";

export type SunburstNetwork3DRow = GraphRow;
export type SunburstNetwork3DOptions = FigureOptions<GraphData>;
export type SunburstNetwork3DHandle = FigureHandle<SunburstNetwork3DRow, GraphData, SunburstNetwork3DOptions>;

export function sunburstNetwork3D(container: HTMLElement, options: SunburstNetwork3DOptions = {}): SunburstNetwork3DHandle {
  return figure(container, options, {
    name: "3D sunburst network",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows);
      const order = [...graph.nodes.keys()].sort((a, b) => graph.nodes[a]!.group - graph.nodes[b]!.group);
      const step = (Math.PI * 2) / (graph.nodes.length || 1);
      const at = graph.nodes.map((_, i): [number, number, number] => {
        const a = (order.indexOf(i) + 0.5) * step;
        return [Math.cos(a) * 3, 0.2, -Math.sin(a) * 3];
      });
      graph.groups.forEach((group, g) => {
        const members = order.filter((i) => graph.nodes[i]!.group === g);
        const from = order.indexOf(members[0]!) * step, to = from + members.length * step;
        sector(draw, [0, 0, 0], 3.2, 3.6, from + 0.01, to - 0.01, 0.2, draw.series(g), draw.item(`group ${group}`, { group, nodes: members.length }));
        draw.label([Math.cos((from + to) / 2) * 4.1, 0.3, -Math.sin((from + to) / 2) * 4.1], group, 1e6);
      });
      drawGraph(draw, graph, at, { curve: (from, to) => [(from[0] + to[0]) * 0.15, 2, (from[2] + to[2]) * 0.15] });
    },
  });
}
