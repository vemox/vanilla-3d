import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { simulation, forceLayout } from "../geometry/layout.ts";
import { fibonacciSphere } from "../geometry/fibonacci.ts";

export type CodeKnowledgeGraph3DRow = GraphRow;
export type CodeKnowledgeGraph3DOptions = FigureOptions<GraphData> & { kinds?: string[]; focus?: string };
export type CodeKnowledgeGraph3DHandle = FigureHandle<CodeKnowledgeGraph3DRow, GraphData, CodeKnowledgeGraph3DOptions>;

export function codeKnowledgeGraph3D(container: HTMLElement, options: CodeKnowledgeGraph3DOptions = {}): CodeKnowledgeGraph3DHandle {
  const state = simulation();
  return figure(container, options, {
    name: "3D code knowledge graph",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw, o) {
      const shown = o.kinds ? rows.filter((r) => r.source !== undefined || o.kinds!.includes(r.group ?? "")) : rows;
      const graph = toGraph(shown);
      const centers = fibonacciSphere(graph.groups.length, 2);
      const layout = forceLayout(state, graph);
      draw.again = layout.again;
      const at = layout.at.map((p, i) => p.map((v, a) => v * 0.6 + centers[graph.nodes[i]!.group]![a]!) as [number, number, number]);
      const near = new Set(graph.edges.flatMap((e) => (graph.nodes[e.from]!.id === o.focus || graph.nodes[e.to]!.id === o.focus ? [graph.nodes[e.from]!.id, graph.nodes[e.to]!.id] : [])));
      drawGraph(draw, graph, at, {
        directed: true,
        color: (node) => {
          const base = draw.series(node.group);
          return o.focus && !near.has(node.id) ? [base[0], base[1], base[2], draw.style["dim-opacity"]] : base;
        },
      });
      graph.groups.forEach((group, i) => draw.label([centers[i]![0] * 1.3, centers[i]![1] * 1.3, centers[i]![2] * 1.3], group, 1e6));
    },
  });
}
