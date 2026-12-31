import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph } from "../geometry/graph.ts";
import { box } from "../geometry/shapes.ts";

export type AdjacencyCube3DRow = GraphRow;
export type AdjacencyCube3DOptions = FigureOptions<GraphData>;
export type AdjacencyCube3DHandle = FigureHandle<AdjacencyCube3DRow, GraphData, AdjacencyCube3DOptions>;

export function adjacencyCube3D(container: HTMLElement, options: AdjacencyCube3DOptions = {}): AdjacencyCube3DHandle {
  return figure(container, options, {
    name: "3D adjacency cube",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows);
      const times = [...new Set(graph.edges.map((e) => e.row.time ?? 0))].sort((a, b) => a - b);
      const max = Math.max(1e-9, ...graph.edges.map((e) => e.row.weight ?? 1));
      for (const edge of graph.edges) {
        const t = times.indexOf(edge.row.time ?? 0), w = (edge.row.weight ?? 1) / max;
        box(draw, [edge.from + 0.05, t + 0.05, edge.to + 0.05], [edge.from + 0.95, t + 0.95, edge.to + 0.95], draw.ramp(w),
          draw.item(`${graphId(edge.row)}@${t}`, { source: String(edge.row.source), target: String(edge.row.target), time: edge.row.time ?? 0, weight: edge.row.weight ?? 1 }));
      }
      const n = graph.nodes.length;
      graph.nodes.forEach((node, i) => {
        draw.label([i + 0.5, -0.4, n + 0.4], node.id, 1);
        draw.label([-0.4, -0.4, i + 0.5], node.id, 1);
      });
      for (let i = 0; i <= n; i++) {
        draw.line([i, 0, 0], [i, 0, n], { color: draw.style["grid-color"], width: 1 });
        draw.line([0, 0, i], [n, 0, i], { color: draw.style["grid-color"], width: 1 });
      }
    },
  });
}
