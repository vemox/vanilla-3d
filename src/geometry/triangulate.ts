type Point = readonly [number, number];

const area = (a: Point, b: Point, c: Point): number => (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);

function circle(points: readonly Point[], i: number, j: number, k: number): [number, number, number] {
  const [ax, ay] = points[i]!, [bx, by] = points[j]!, [cx, cy] = points[k]!;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  const x = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
  const y = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  return [x, y, (ax - x) ** 2 + (ay - y) ** 2];
}

export function delaunay(input: readonly Point[]): [number, number, number][] {
  if (input.length < 3) return [];
  const xs = input.map((p) => p[0]), ys = input.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const span = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) || 1;
  const points: Point[] = input.map(([x, y]) => [(x - minX) / span, (y - minY) / span]);
  const n = points.length;
  points.push([-20, -20], [21, -20], [0.5, 30]);
  let triangles = [{ v: [n, n + 1, n + 2] as [number, number, number], c: circle(points, n, n + 1, n + 2) }];
  const seen = new Set<string>();
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    if (seen.has(p.join())) continue;
    seen.add(p.join());
    const edges = new Map<string, [number, number]>();
    triangles = triangles.filter((t) => {
      if ((p[0] - t.c[0]) ** 2 + (p[1] - t.c[1]) ** 2 >= t.c[2] - 1e-12) return true;
      for (let e = 0; e < 3; e++) {
        const a = t.v[e]!, b = t.v[(e + 1) % 3]!;
        const key = a < b ? `${a},${b}` : `${b},${a}`;
        if (!edges.delete(key)) edges.set(key, [a, b]);
      }
      return false;
    });
    for (const [a, b] of edges.values())
      if (Math.abs(area(points[a]!, points[b]!, p)) > 1e-12) triangles.push({ v: [a, b, i], c: circle(points, a, b, i) });
  }
  return triangles.filter((t) => t.v.every((v) => v < n)).map((t) => t.v);
}

export function earClip(polygon: readonly Point[]): [number, number, number][] {
  const index = polygon.map((_, i) => i);
  const signed = polygon.reduce((s, p, i) => {
    const q = polygon[(i + 1) % polygon.length]!;
    return s + p[0] * q[1] - q[0] * p[1];
  }, 0);
  if (signed < 0) index.reverse();
  const out: [number, number, number][] = [];
  let guard = polygon.length * polygon.length;
  while (index.length > 3 && guard-- > 0) {
    for (let i = 0; i < index.length; i++) {
      const a = index[(i + index.length - 1) % index.length]!, b = index[i]!, c = index[(i + 1) % index.length]!;
      if (area(polygon[a]!, polygon[b]!, polygon[c]!) <= 0) continue;
      const blocked = index.some((v) => v !== a && v !== b && v !== c &&
        area(polygon[a]!, polygon[b]!, polygon[v]!) >= 0 && area(polygon[b]!, polygon[c]!, polygon[v]!) >= 0 && area(polygon[c]!, polygon[a]!, polygon[v]!) >= 0);
      if (blocked) continue;
      out.push([a, b, c]);
      index.splice(i, 1);
      break;
    }
  }
  if (index.length === 3) out.push([index[0]!, index[1]!, index[2]!]);
  return out;
}

export function voronoi(sites: readonly Point[], min: Point, max: Point): Point[][] {
  return sites.map((site) => {
    let cell: Point[] = [[min[0], min[1]], [max[0], min[1]], [max[0], max[1]], [min[0], max[1]]];
    for (const other of sites) {
      if (other === site || (other[0] === site[0] && other[1] === site[1]) || !cell.length) continue;
      const nx = other[0] - site[0], ny = other[1] - site[1];
      const limit = (nx * (other[0] + site[0]) + ny * (other[1] + site[1])) / 2;
      const next: Point[] = [];
      cell.forEach((a, i) => {
        const b = cell[(i + 1) % cell.length]!;
        const da = a[0] * nx + a[1] * ny - limit, db = b[0] * nx + b[1] * ny - limit;
        if (da <= 0) next.push(a);
        if (da * db < 0) next.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
      });
      cell = next;
    }
    return cell;
  });
}
