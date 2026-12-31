import type { Vec } from "./draw.ts";
import { add, size, times } from "./vec.ts";

export type Field = (p: Vec) => Vec;

export interface Sample {
  x: number;
  y: number;
  z: number;
  u: number;
  v: number;
  w: number;
}

export function sampledField(samples: readonly Sample[]): { at: Field; min: Vec; max: Vec; spacing: number } {
  const min: Vec = [Infinity, Infinity, Infinity], max: Vec = [-Infinity, -Infinity, -Infinity];
  for (const s of samples)
    [s.x, s.y, s.z].forEach((v, a) => {
      min[a] = Math.min(min[a]!, v);
      max[a] = Math.max(max[a]!, v);
    });
  const volume = [0, 1, 2].reduce((n, a) => n * Math.max(1e-9, max[a]! - min[a]!), 1);
  const spacing = Math.cbrt(volume / (samples.length || 1));
  const cells = new Map<string, Sample[]>();
  const key = (x: number, y: number, z: number): string => `${x},${y},${z}`;
  const cell = (v: number): number => Math.floor(v / (spacing * 2 || 1));
  for (const s of samples) {
    const k = key(cell(s.x), cell(s.y), cell(s.z));
    let list = cells.get(k);
    if (!list) cells.set(k, (list = []));
    list.push(s);
  }
  const at: Field = ([x, y, z]) => {
    let weight = 0;
    const sum: Vec = [0, 0, 0];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++)
          for (const s of cells.get(key(cell(x) + i, cell(y) + j, cell(z) + k)) ?? []) {
            const w = 1 / (((s.x - x) ** 2 + (s.y - y) ** 2 + (s.z - z) ** 2) ** 2 + 1e-12);
            weight += w;
            sum[0] += s.u * w;
            sum[1] += s.v * w;
            sum[2] += s.w * w;
          }
    return weight ? times(sum, 1 / weight) : [0, 0, 0];
  };
  return { at, min, max, spacing };
}

export function streamline(field: Field, start: Vec, step: number, count: number, inside: (p: Vec) => boolean): Vec[] {
  const out: Vec[] = [start];
  let p = start;
  const direction = (q: Vec): Vec => {
    const v = field(q);
    return times(v, 1 / (size(v) || 1));
  };
  for (let i = 0; i < count; i++) {
    const k1 = direction(p);
    const k2 = direction(add(p, times(k1, step / 2)));
    const k3 = direction(add(p, times(k2, step / 2)));
    const k4 = direction(add(p, times(k3, step)));
    const next = add(p, times(add(add(k1, times(k2, 2)), add(times(k3, 2), k4)), step / 6));
    if (!inside(next) || size(k1) === 0) break;
    out.push((p = next));
  }
  return out;
}

export function seeds(min: Vec, max: Vec, per: number): Vec[] {
  const out: Vec[] = [];
  for (let i = 0; i < per; i++)
    for (let j = 0; j < per; j++)
      for (let k = 0; k < per; k++)
        out.push([i, j, k].map((v, a) => min[a]! + ((v + 0.5) / per) * (max[a]! - min[a]!)) as Vec);
  return out;
}
