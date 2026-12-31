import type { Vec } from "./draw.ts";
import { cross, dot, sub } from "./vec.ts";

type Face = [number, number, number];

export function hull(points: readonly Vec[]): Face[] {
  if (points.length < 4) return points.length === 3 ? [[0, 1, 2]] : [];
  const normal = ([a, b, c]: Face): Vec => cross(sub(points[b]!, points[a]!), sub(points[c]!, points[a]!));
  const above = (face: Face, p: Vec): number => dot(normal(face), sub(p, points[face[0]]!));
  const far = (score: (p: Vec) => number): number => points.reduce((best, p, i) => (score(p) > score(points[best]!) ? i : best), 0);
  const a = far((p) => -p[0]);
  const b = far((p) => dot(sub(p, points[a]!), sub(p, points[a]!)));
  const c = far((p) => {
    const n = cross(sub(points[b]!, points[a]!), sub(p, points[a]!));
    return dot(n, n);
  });
  const d = far((p) => Math.abs(above([a, b, c], p)));
  if (Math.abs(above([a, b, c], points[d]!)) < 1e-10) return [];
  const [p, q] = above([a, b, c], points[d]!) > 0 ? [c, b] : [b, c];
  let faces: Face[] = [[a, p, q], [a, q, d], [q, p, d], [p, a, d]];
  points.forEach((point, i) => {
    const visible = faces.filter((f) => above(f, point) > 1e-10);
    if (!visible.length) return;
    const edges = new Set(visible.flatMap(([x, y, z]) => [`${x},${y}`, `${y},${z}`, `${z},${x}`]));
    faces = faces.filter((f) => !visible.includes(f));
    for (const edge of edges) {
      const [x, y] = edge.split(",").map(Number) as [number, number];
      if (!edges.has(`${y},${x}`)) faces.push([x, y, i]);
    }
  });
  return faces;
}
