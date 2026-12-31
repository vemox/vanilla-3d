import type { Vec } from "./draw.ts";
import { lerp } from "./vec.ts";

const CORNERS: readonly Vec[] = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
const TETRAHEDRA: readonly (readonly number[])[] = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];

export function isosurface(dims: readonly [number, number, number], value: (i: number, j: number, k: number) => number, level: number): [Vec, Vec, Vec][] {
  const out: [Vec, Vec, Vec][] = [];
  for (let k = 0; k + 1 < dims[2]; k++)
    for (let j = 0; j + 1 < dims[1]; j++)
      for (let i = 0; i + 1 < dims[0]; i++) {
        const at = CORNERS.map(([x, y, z]): Vec => [i + x, j + y, k + z]);
        const values = at.map(([x, y, z]) => value(x, y, z));
        if (values.every((v) => v < level) || values.every((v) => v >= level) || values.some(Number.isNaN)) continue;
        for (const tet of TETRAHEDRA) {
          const inside = tet.filter((c) => values[c]! >= level), outside = tet.filter((c) => values[c]! < level);
          if (!inside.length || !outside.length) continue;
          const cut = (a: number, b: number): Vec => lerp(at[a]!, at[b]!, (level - values[a]!) / (values[b]! - values[a]!));
          if (inside.length === 2) {
            const [a, b] = inside as [number, number], [c, d] = outside as [number, number];
            const p = cut(a, c), q = cut(a, d), r = cut(b, d), s = cut(b, c);
            out.push([p, q, r], [p, r, s]);
          } else {
            const [lone, rest] = inside.length === 1 ? [inside[0]!, outside] : [outside[0]!, inside];
            out.push([cut(lone, rest[0]!), cut(lone, rest[1]!), cut(lone, rest[2]!)]);
          }
        }
      }
  return out;
}
