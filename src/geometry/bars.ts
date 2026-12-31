/** Pure layout of a 3D bar chart: which box each value gets. */
export type BarMode = "grouped" | "stacked" | "percent";

export interface Bar {
  /** Indices of the categories. */
  x: number;
  z: number;
  series: number;
  value: number;
}

export interface BarSpan {
  /** Box footprint in box coordinates, -1 to 1. */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Bottom and top in data units (percent in percent mode). */
  from: number;
  to: number;
}

/**
 * One span per bar, in input order. Stacks grow up for positive and down for
 * negative values, in series order. In percent mode each stack's magnitudes sum
 * to 100.
 */
export function barSpans(bars: readonly Bar[], counts: { x: number; z: number; series: number }, mode: BarMode, ratio: number): BarSpan[] {
  const wx = 2 / Math.max(1, counts.x), wz = 2 / Math.max(1, counts.z);
  const out: BarSpan[] = new Array<BarSpan>(bars.length);
  const stacks = new Map<string, { up: number; down: number; total: number }>();
  const stack = (bar: Bar): { up: number; down: number; total: number } => {
    const key = `${bar.x},${bar.z}`;
    let found = stacks.get(key);
    if (!found) stacks.set(key, (found = { up: 0, down: 0, total: 0 }));
    return found;
  };
  if (mode === "percent") for (const bar of bars) stack(bar).total += Math.abs(bar.value);
  const order = bars.map((_, i) => i).sort((a, b) => bars[a]!.series - bars[b]!.series);
  for (const i of order) {
    const bar = bars[i]!;
    const width = wx * ratio, depth = wz * ratio;
    let x0 = -1 + bar.x * wx + (wx - width) / 2;
    let x1 = x0 + width;
    const z0 = -1 + bar.z * wz + (wz - depth) / 2;
    let from = 0, to = bar.value;
    if (mode === "grouped") {
      const each = width / Math.max(1, counts.series);
      x0 += bar.series * each;
      x1 = x0 + each;
    } else {
      const s = stack(bar);
      const value = mode === "percent" ? (s.total ? (bar.value / s.total) * 100 : 0) : bar.value;
      from = value < 0 ? s.down : s.up;
      to = from + value;
      if (value < 0) s.down = to;
      else s.up = to;
    }
    out[i] = { x0, x1, z0, z1: z0 + depth, from, to };
  }
  return out;
}
