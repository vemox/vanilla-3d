import type { Vec } from "./draw.ts";

export function quantile(sorted: readonly number[], q: number): number {
  const at = (sorted.length - 1) * q, low = Math.floor(at);
  return sorted[low]! + (sorted[Math.min(sorted.length - 1, low + 1)]! - sorted[low]!) * (at - low);
}

export function boxStats(values: readonly number[]): { min: number; q1: number; median: number; q3: number; max: number; outliers: number[] } {
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25), q3 = quantile(sorted, 0.75), reach = (q3 - q1) * 1.5;
  const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach);
  return { min: inside[0]!, q1, median: quantile(sorted, 0.5), q3, max: inside.at(-1)!, outliers: sorted.filter((v) => v < q1 - reach || v > q3 + reach) };
}

export function extent(values: Iterable<number>): [number, number] {
  let min = Infinity, max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return min <= max ? [min, max] : [0, 1];
}

export function bandwidth(values: readonly number[]): number {
  const mean = values.reduce((s, v) => s + v, 0) / (values.length || 1);
  const deviation = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / (values.length || 1));
  return 1.06 * (deviation || 1) * Math.max(1, values.length) ** -0.2;
}

export function kde(values: readonly number[], at: number, width: number = bandwidth(values)): number {
  let sum = 0;
  for (const v of values) sum += Math.exp(-0.5 * ((at - v) / width) ** 2);
  return sum / (values.length * width * Math.sqrt(2 * Math.PI) || 1);
}

export function regression(points: readonly Vec[]): [number, number, number] {
  const mean = [0, 1, 2].map((a) => points.reduce((s, p) => s + p[a]!, 0) / points.length);
  let xx = 0, zz = 0, xz = 0, xy = 0, zy = 0;
  for (const p of points) {
    const x = p[0] - mean[0]!, y = p[1] - mean[1]!, z = p[2] - mean[2]!;
    xx += x * x;
    zz += z * z;
    xz += x * z;
    xy += x * y;
    zy += z * y;
  }
  const det = xx * zz - xz * xz || 1;
  const a = (xy * zz - zy * xz) / det, b = (zy * xx - xy * xz) / det;
  return [a, b, mean[1]! - a * mean[0]! - b * mean[2]!];
}

export function eigen(matrix: readonly (readonly number[])[]): { values: number[]; vectors: number[][] } {
  const a = matrix.map((r) => [...r]);
  const n = a.length;
  const v = a.map((_, i) => a.map((_, j) => Number(i === j)));
  for (let sweep = 0; sweep < 30; sweep++)
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p]![q]!) < 1e-12) continue;
        const angle = 0.5 * Math.atan2(2 * a[p]![q]!, a[q]![q]! - a[p]![p]!);
        const c = Math.cos(angle), s = Math.sin(angle);
        for (let k = 0; k < n; k++) {
          const kp = a[k]![p]!, kq = a[k]![q]!;
          a[k]![p] = c * kp - s * kq;
          a[k]![q] = s * kp + c * kq;
        }
        for (let k = 0; k < n; k++) {
          const pk = a[p]![k]!, qk = a[q]![k]!;
          a[p]![k] = c * pk - s * qk;
          a[q]![k] = s * pk + c * qk;
          const vp = v[k]![p]!, vq = v[k]![q]!;
          v[k]![p] = c * vp - s * vq;
          v[k]![q] = s * vp + c * vq;
        }
      }
  return { values: a.map((r, i) => r[i]!), vectors: a.map((_, j) => v.map((r) => r[j]!)) };
}

export function covarianceAxes(points: readonly Vec[]): { center: Vec; axes: [Vec, Vec, Vec] } {
  const center = [0, 1, 2].map((a) => points.reduce((s, p) => s + p[a]!, 0) / points.length) as Vec;
  const matrix = [0, 1, 2].map((r) => [0, 1, 2].map((c) => points.reduce((s, p) => s + (p[r]! - center[r]!) * (p[c]! - center[c]!), 0) / Math.max(1, points.length - 1)));
  const { values, vectors } = eigen(matrix);
  const axes = vectors.map((v, i) => v.map((c) => c * Math.sqrt(Math.max(0, values[i]!))) as Vec);
  return { center, axes: axes as [Vec, Vec, Vec] };
}

export function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    let list = out.get(k);
    if (!list) out.set(k, (list = []));
    list.push(row);
  }
  return out;
}
