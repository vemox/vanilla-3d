import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph } from "../geometry/graph.ts";
import { simulation, forceLayout } from "../geometry/layout.ts";

export type TemporalGraph3DRow = GraphRow;
export type TemporalGraph3DOptions = FigureOptions<GraphData> & { time?: number };
export type TemporalGraph3DHandle = FigureHandle<TemporalGraph3DRow, GraphData, TemporalGraph3DOptions>;

export function temporalGraph3D(container: HTMLElement, options: TemporalGraph3DOptions = {}): TemporalGraph3DHandle {
  const state = simulation();
  return figure(container, options, {
    name: "3D temporal graph",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw, o) {
      const graph = toGraph(rows.filter((r) => o.time === undefined || (r.time ?? 0) <= o.time));
      const layout = forceLayout(state, graph);
      draw.again = layout.again;
      drawGraph(draw, graph, layout.at.map((p, i) => [p[0], (graph.nodes[i]!.row.time ?? 0) * 0.5, p[2]]), {});
    },
  });
}
