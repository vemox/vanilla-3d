import type { Vec } from "./draw.ts";
import { scattered, type Graph } from "./graph.ts";

interface Cell {
  center: Vec;
  mass: number;
  half: number;
  middle: Vec;
  body: number;
  children: (Cell | undefined)[] | null;
}

const cell = (middle: Vec, half: number): Cell => ({ center: [0, 0, 0], mass: 0, half, middle, body: -1, children: null });

function insert(node: Cell, at: readonly Vec[], i: number, depth: number): void {
  const p = at[i]!;
  for (let a = 0; a < 3; a++) node.center[a] = (node.center[a]! * node.mass + p[a]!) / (node.mass + 1);
  node.mass++;
  if (node.mass === 1) {
    node.body = i;
    return;
  }
  if (depth > 20) return;
  const push = (j: number): void => {
    const q = at[j]!;
    const octant = (q[0] > node.middle[0] ? 1 : 0) | (q[1] > node.middle[1] ? 2 : 0) | (q[2] > node.middle[2] ? 4 : 0);
    const half = node.half / 2;
    const child = (node.children![octant] ??= cell(
      [0, 1, 2].map((a) => node.middle[a]! + (octant & (1 << a) ? half : -half)) as Vec, half));
    insert(child, at, j, depth + 1);
  };
  if (!node.children) {
    node.children = new Array(8).fill(undefined);
    push(node.body);
    node.body = -1;
  }
  push(i);
}

function repel(node: Cell, p: Vec, i: number, strength: number, out: Vec): void {
  if (node.body === i) return;
  const dx = p[0] - node.center[0], dy = p[1] - node.center[1], dz = p[2] - node.center[2];
  const d2 = dx * dx + dy * dy + dz * dz + 0.01;
  if (!node.children || (node.half * node.half * 4) / d2 < 0.8) {
    const f = (strength * node.mass) / d2;
    out[0] += dx * f;
    out[1] += dy * f;
    out[2] += dz * f;
    return;
  }
  for (const child of node.children) if (child) repel(child, p, i, strength, out);
}

export interface Simulation {
  positions: Map<string, Vec>;
  heat: number;
  shape: string;
}

export const simulation = (): Simulation => ({ positions: new Map(), heat: 1, shape: "" });

export function forceLayout(state: Simulation, graph: Graph, anchors?: readonly (Vec | null)[]): { at: Vec[]; again: boolean } {
  const shape = `${graph.nodes.length}|${graph.edges.length}`;
  if (shape !== state.shape) {
    state.heat = state.positions.size ? 0.35 : 1;
    state.shape = shape;
  }
  const at = graph.nodes.map((node, i): Vec => state.positions.get(node.id) ?? scattered(i + 1));
  const n = at.length;
  const steps = n <= 400 ? 400 : Math.max(1, Math.floor(4000 / n));
  for (let step = 0; step < steps && state.heat > 0.02; step++) {
    const root = cell([0, 0, 0], Math.max(1, ...at.map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])))));
    for (let i = 0; i < n; i++) insert(root, at, i, 0);
    const force = at.map((p, i): Vec => {
      const out: Vec = [-p[0] * 0.02, -p[1] * 0.02, -p[2] * 0.02];
      repel(root, p, i, 0.02, out);
      return out;
    });
    for (const edge of graph.edges) {
      const a = at[edge.from]!, b = at[edge.to]!;
      const pull = 0.08 / Math.sqrt(Math.max(1, Math.min(graph.nodes[edge.from]!.degree, graph.nodes[edge.to]!.degree)));
      for (let k = 0; k < 3; k++) {
        const d = (b[k]! - a[k]!) * pull;
        force[edge.from]![k]! += d;
        force[edge.to]![k]! -= d;
      }
    }
    for (let i = 0; i < n; i++) {
      const f = force[i]!;
      const length = Math.hypot(f[0], f[1], f[2]);
      const limit = Math.min(1, (0.25 * state.heat) / (length || 1));
      const fixed = anchors?.[i];
      at[i] = [0, 1, 2].map((k) => (fixed ? fixed[k]! : at[i]![k]! + f[k]! * limit)) as Vec;
    }
    state.heat *= 0.985;
  }
  state.positions = new Map(graph.nodes.map((node, i) => [node.id, at[i]!]));
  return { at, again: state.heat > 0.02 };
}

export function circle(count: number, radius = 1, y = 0): Vec[] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / Math.max(1, count)) * Math.PI * 2;
    return [Math.cos(a) * radius, y, -Math.sin(a) * radius];
  });
}

export function ranks(graph: Graph): number[] {
  const out = graph.nodes.map((): number[] => []);
  for (const edge of graph.edges) out[edge.from]!.push(edge.to);
  const state = graph.nodes.map(() => 0);
  const order: number[] = [];
  const forward = graph.nodes.map((): number[] => []);
  const visit = (from: number): void => {
    state[from] = 1;
    for (const to of out[from]!) {
      if (state[to] === 1) continue;
      forward[from]!.push(to);
      if (!state[to]) visit(to);
    }
    state[from] = 2;
    order.push(from);
  };
  graph.nodes.forEach((_, i) => state[i] || visit(i));
  const rank = graph.nodes.map(() => 0);
  for (const from of order.reverse()) for (const to of forward[from]!) rank[to] = Math.max(rank[to]!, rank[from]! + 1);
  return rank;
}

export function rings(levels: readonly number[], spread: number, gap: number): Vec[] {
  const members = new Map<number, number[]>();
  levels.forEach((level, i) => {
    let list = members.get(level);
    if (!list) members.set(level, (list = []));
    list.push(i);
  });
  const out: Vec[] = levels.map(() => [0, 0, 0]);
  for (const [level, list] of members) {
    const radius = list.length === 1 ? 0 : (spread * Math.sqrt(list.length)) / 2;
    circle(list.length, radius, -level * gap).forEach((p, i) => (out[list[i]!] = p));
  }
  return out;
}
