import { prng } from "../core/prng.ts";
import type { Draw, Vec } from "./draw.ts";
import { arrow, bezier, sphere } from "./shapes.ts";
import { add, lerp, sub, times, unit } from "./vec.ts";

export interface GraphRow {
  id?: string | number;
  label?: string;
  group?: string;
  layer?: number;
  time?: number;
  x?: number;
  y?: number;
  z?: number;
  size?: number;
  source?: string | number;
  target?: string | number;
  weight?: number;
}

export interface GraphData {
  nodes: readonly GraphRow[];
  edges: readonly GraphRow[];
}

export interface Node {
  id: string;
  row: GraphRow;
  group: number;
  degree: number;
}

export interface Edge {
  row: GraphRow;
  from: number;
  to: number;
}

export interface Graph {
  nodes: Node[];
  edges: Edge[];
  groups: string[];
}

export const graphId = (row: GraphRow): string | number | undefined =>
  row.source === undefined ? row.id : (row.id ?? `${row.source}>${row.target}`);

export const graphRows = (data: GraphData): GraphRow[] => [...data.nodes, ...data.edges];

export function toGraph(rows: readonly GraphRow[]): Graph {
  const nodes: Node[] = [], edges: Edge[] = [], groups: string[] = [];
  const index = new Map<string, number>();
  for (const row of rows) {
    if (row.source !== undefined || row.id === undefined) continue;
    const group = row.group ?? "";
    if (!groups.includes(group)) groups.push(group);
    index.set(String(row.id), nodes.push({ id: String(row.id), row, group: groups.indexOf(group), degree: 0 }) - 1);
  }
  for (const row of rows) {
    if (row.source === undefined) continue;
    const from = index.get(String(row.source)), to = index.get(String(row.target));
    if (from === undefined || to === undefined) continue;
    edges.push({ row, from, to });
    nodes[from]!.degree++;
    nodes[to]!.degree++;
  }
  return { nodes, edges, groups };
}

export function scattered(seed: number): Vec {
  const random = prng(seed);
  return [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1];
}

export interface Drawing {
  directed?: boolean;
  curve?: (from: Vec, to: Vec, edge: Edge) => Vec | null;
  labels?: number;
  color?: (node: Node, i: number) => ReturnType<Draw["series"]>;
  radius?: number;
}

export function drawGraph(draw: Draw, graph: Graph, at: readonly Vec[], look: Drawing = {}): void {
  const span = Math.max(1e-6, ...[0, 1, 2].map((a) => (Math.max(...at.map((p) => p[a]!)) - Math.min(...at.map((p) => p[a]!))) / 2));
  const radius = look.radius ?? span / Math.max(22, Math.sqrt(graph.nodes.length) * 7);
  const small = graph.nodes.length <= 300;
  const color = look.color ?? ((node: Node) => draw.series(node.group));
  for (const edge of graph.edges) {
    const from = at[edge.from]!, to = at[edge.to]!;
    const c = color(graph.nodes[edge.from]!, edge.from);
    const tint: [number, number, number, number] = [c[0], c[1], c[2], c[3] * 0.45];
    const control = look.curve?.(from, to, edge);
    const id = String(graphId(edge.row));
    const item = draw.item(id, { id, source: String(edge.row.source), target: String(edge.row.target), weight: edge.row.weight ?? 1 });
    const width = draw.style["line-width"] * 0.6 * Math.sqrt(edge.row.weight ?? 1);
    if (control) draw.path(bezier(from, control, to, 16), { color: tint, width }, item);
    else draw.line(from, to, { color: tint, width }, item);
    if (look.directed && small) arrow(draw, lerp(from, to, 0.6), add(to, times(unit(sub(from, to)), radius * 1.4)), radius * 0.45, c, item);
  }
  const labelled = new Set([...graph.nodes.keys()].sort((a, b) => graph.nodes[b]!.degree - graph.nodes[a]!.degree).slice(0, look.labels ?? 12));
  graph.nodes.forEach((node, i) => {
    const item = draw.item(node.id, { id: node.id, group: node.row.group ?? "", degree: node.degree });
    const r = radius * (node.row.size ?? 0.7 + Math.min(1.5, Math.sqrt(node.degree) / 3));
    if (small) sphere(draw, at[i]!, r, color(node, i), item, 8);
    else draw.point(at[i]!, { color: color(node, i), size: draw.style["point-size"] * (node.row.size ?? 1) }, item);
    if (labelled.has(i)) draw.label(add(at[i]!, [0, r * 2.2, 0]), node.row.label ?? node.id, node.degree, item);
  });
}
