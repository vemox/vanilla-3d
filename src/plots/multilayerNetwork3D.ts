import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type GraphData, type GraphRow, graphRows, graphId, toGraph, drawGraph, scattered } from "../geometry/graph.ts";
import { fade } from "../geometry/draw.ts";

export type MultilayerNetwork3DRow = GraphRow;
export type MultilayerNetwork3DOptions = FigureOptions<GraphData>;
export type MultilayerNetwork3DHandle = FigureHandle<MultilayerNetwork3DRow, GraphData, MultilayerNetwork3DOptions>;

export function multilayerNetwork3D(container: HTMLElement, options: MultilayerNetwork3DOptions = {}): MultilayerNetwork3DHandle {
  return figure(container, options, {
    name: "3D multilayer network",
    rows: graphRows,
    id: graphId,
    equal: true,
    build(rows, draw) {
      const graph = toGraph(rows);
      const layers = [...new Set(graph.nodes.map((n) => n.row.layer ?? 0))].sort((a, b) => a - b);
      const at = graph.nodes.map((node, i): [number, number, number] => {
        const p = scattered(i + 1);
        return [node.row.x ?? p[0] * 4, layers.indexOf(node.row.layer ?? 0) * 3, node.row.z ?? p[2] * 4];
      });
      layers.forEach((layer, i) => {
        const y = i * 3 - 0.3;
        draw.quad([-4.5, y, -4.5], [4.5, y, -4.5], [4.5, y, 4.5], [-4.5, y, 4.5], fade(draw.series(i), 0.12), -1, false);
        draw.label([-4.5, y, 4.5], `layer ${layer}`, 1e6);
      });
      drawGraph(draw, graph, at, {});
    },
  });
}
