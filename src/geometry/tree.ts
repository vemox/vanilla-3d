export interface TreeRow {
  id: string | number;
  parent?: string | number;
  value?: number;
  label?: string;
  time?: number;
}

export interface TreeNode {
  id: string;
  row: TreeRow;
  children: TreeNode[];
  depth: number;
  total: number;
  start: number;
  span: number;
  height: number;
}

export function toTree(rows: readonly TreeRow[]): { roots: TreeNode[]; nodes: TreeNode[] } {
  const byId = new Map(rows.map((row) => [String(row.id), { id: String(row.id), row, children: [], depth: 0, total: 0, start: 0, span: 0, height: 0 } as TreeNode]));
  const roots: TreeNode[] = [];
  for (const node of byId.values()) {
    const parent = node.row.parent === undefined ? undefined : byId.get(String(node.row.parent));
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }
  const nodes: TreeNode[] = [];
  const measure = (node: TreeNode, depth: number): void => {
    node.depth = depth;
    nodes.push(node);
    node.total = 0;
    node.height = 0;
    for (const child of node.children) {
      measure(child, depth + 1);
      node.total += child.total;
      node.height = Math.max(node.height, child.height + 1);
    }
    if (!node.children.length) node.total = Math.max(0, node.row.value ?? 1);
    else node.total = Math.max(node.total, node.row.value ?? 0);
  };
  roots.forEach((root) => measure(root, 0));
  const share = (list: TreeNode[], start: number, span: number): void => {
    const sum = list.reduce((s, n) => s + n.total, 0) || 1;
    let at = start;
    for (const node of list) {
      node.start = at;
      node.span = (span * node.total) / sum;
      share(node.children, at, node.span);
      at += node.span;
    }
  };
  share(roots, 0, 1);
  return { roots, nodes };
}

export interface Rect {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export function squarify(values: readonly number[], rect: Rect): Rect[] {
  const out: Rect[] = values.map(() => ({ x: rect.x, z: rect.z, width: 0, depth: 0 }));
  const order = values.map((v, i) => [Math.max(0, v), i] as const).sort((a, b) => b[0] - a[0]);
  let total = order.reduce((s, [v]) => s + v, 0);
  const free = { ...rect };
  let at = 0;
  while (at < order.length && total > 0) {
    const short = Math.min(free.width, free.depth);
    const scale = (free.width * free.depth) / total;
    let end = at + 1, sum = order[at]![0], best = Infinity;
    for (let e = at + 1; e <= order.length; e++) {
      const s = order.slice(at, e).reduce((n, [v]) => n + v, 0) * scale;
      const worst = Math.max(...order.slice(at, e).map(([v]) => Math.max((short * short * v * scale) / (s * s), (s * s) / (short * short * v * scale || 1e-12))));
      if (worst > best) break;
      best = worst;
      end = e;
      sum = s / scale;
    }
    const thick = short ? (sum * scale) / short : 0;
    const wide = free.width >= free.depth;
    let offset = 0;
    for (let k = at; k < end; k++) {
      const [v, i] = order[k]!;
      const length = sum ? (short * v) / sum : 0;
      out[i] = wide ? { x: free.x, z: free.z + offset, width: thick, depth: length } : { x: free.x + offset, z: free.z, width: length, depth: thick };
      offset += length;
    }
    if (wide) {
      free.x += thick;
      free.width -= thick;
    } else {
      free.z += thick;
      free.depth -= thick;
    }
    total -= sum;
    at = end;
  }
  return out;
}
