import type { Grid } from "./grid.ts";

const scale = (v: number, [a, b]: readonly [number, number]): number => ((v - a) / (b - a || 1)) * 2 - 1;

export function contourSegments(grid: Grid, levels: readonly number[], domains: readonly (readonly [number, number])[]): Float32Array[] {
  const out: number[][] = levels.map(() => []);
  const px = grid.x.map((v) => scale(v, domains[0]!)), pz = grid.z.map((v) => scale(v, domains[2]!));
  const py = levels.map((v) => scale(v, domains[1]!));
  const nx = grid.x.length, nz = grid.z.length;

  for (let j = 0; j + 1 < nz; j++) {
    const near = grid.rows[j]!, far = grid.rows[j + 1]!;
    for (let i = 0; i + 1 < nx; i++) {
      const a = near[i]!, b = near[i + 1]!, c = far[i + 1]!, d = far[i]!;
      const min = Math.min(a, b, c, d), max = Math.max(a, b, c, d);
      if (Number.isNaN(min)) continue;
      levels.forEach((level, k) => {
        if (level <= min || level > max) return;
        const up = [a >= level, b >= level, c >= level, d >= level];
        const t = (from: number, to: number): number => (level - from) / (to - from);
        const x0 = px[i]!, x1 = px[i + 1]!, z0 = pz[j]!, z1 = pz[j + 1]!;
        const edges: ([number, number] | null)[] = [
          up[0] === up[1] ? null : [x0 + (x1 - x0) * t(a, b), z0],
          up[1] === up[2] ? null : [x1, z0 + (z1 - z0) * t(b, c)],
          up[3] === up[2] ? null : [x0 + (x1 - x0) * t(d, c), z1],
          up[0] === up[3] ? null : [x0, z0 + (z1 - z0) * t(a, d)],
        ];
        const hit = edges.filter((e) => e !== null);
        const join = (p: [number, number], q: [number, number]): void => {
          out[k]!.push(p[0], py[k]!, p[1], q[0], py[k]!, q[1]);
        };
        if (hit.length === 2) return join(hit[0]!, hit[1]!);
        const [bottom, right, top, left] = edges as [number, number][];
        if (((a + b + c + d) / 4 >= level) === up[0]) {
          join(bottom!, right!);
          join(top!, left!);
        } else {
          join(bottom!, left!);
          join(right!, top!);
        }
      });
    }
  }
  return out.map((segments) => new Float32Array(segments));
}
