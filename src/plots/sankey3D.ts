import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph } from "../geometry/graph.ts";
import { ranks } from "../geometry/layout.ts";
import { box } from "../geometry/shapes.ts";
import { fade } from "../geometry/draw.ts";

export type Sankey3DRow = GraphRow;
export type Sankey3DOptions = FigureOptions<GraphData>;
export type Sankey3DHandle = FigureHandle<Sankey3DRow, GraphData, Sankey3DOptions>;

export function sankey3D(container: HTMLElement, options: Sankey3DOptions = {}): Sankey3DHandle {
  return figure(container, options, {
    name: "3D Sankey diagram",
    rows: graphRows,
    id: graphId,
    build(rows, draw) {
      const graph = toGraph(rows), rank = ranks(graph);
      const flow = graph.nodes.map((_, i) => Math.max(
        graph.edges.reduce((s, e) => s + (e.to === i ? e.row.weight ?? 1 : 0), 0),
        graph.edges.reduce((s, e) => s + (e.from === i ? e.row.weight ?? 1 : 0), 0)));
      const total = Math.max(1e-9, ...[...new Set(rank)].map((r) => flow.reduce((s, v, i) => s + (rank[i] === r ? v : 0), 0)));
      const floor = new Map<number, number>();
      const at = graph.nodes.map((node, i) => {
        const y = floor.get(rank[i]!) ?? 0, height = flow[i]! / total;
        floor.set(rank[i]!, y + height + 0.04);
        const x = rank[i]!;
        box(draw, [x - 0.06, y, -0.1], [x + 0.06, y + height, 0.1], draw.series(i), draw.item(node.id, { id: node.id, flow: flow[i]! }));
        draw.label([x, y + height + 0.02, 0.15], node.row.label ?? node.id, flow[i]!);
        return { x, out: y, in: y };
      });
      draw.names = ["stage", "share", ""];
      for (const edge of graph.edges) {
        const a = at[edge.from]!, b = at[edge.to]!, height = (edge.row.weight ?? 1) / total;
        const item = draw.item(String(graphId(edge.row)), { source: String(edge.row.source), target: String(edge.row.target), weight: edge.row.weight ?? 1 });
        const y0 = a.out, y1 = b.in, color = fade(draw.series(edge.from), 0.5);
        a.out += height;
        b.in += height;
        const ease = (t: number) => t * t * (3 - 2 * t);
        for (let k = 0; k < 16; k++) {
          const p = k / 16, q = (k + 1) / 16;
          const x = (t: number) => a.x + 0.06 + (b.x - a.x - 0.12) * t;
          const y = (t: number) => y0 + (y1 - y0) * ease(t);
          draw.quad([x(p), y(p), 0], [x(q), y(q), 0], [x(q), y(q) + height, 0], [x(p), y(p) + height, 0], color, item, false);
        }
      }
      draw.domains[2] = [-1, 1];
    },
  });
}
