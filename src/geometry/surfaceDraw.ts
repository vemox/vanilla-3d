import type { Rgba } from "../core/theme.ts";
import type { Draw, Vec } from "./draw.ts";
import { extent } from "./stats.ts";
import { earClip } from "./triangulate.ts";

export function valueColor(draw: Draw, grid: readonly (readonly Vec[])[], axis = 1): (value: number) => Rgba {
  const [low, high] = extent(grid.flatMap((row) => row.map((p) => p[axis]!)).filter(Number.isFinite));
  return (value) => draw.ramp((value - low) / (high - low || 1));
}

export function levelsOf(values: readonly number[], count: number): number[] {
  const [low, high] = extent(values.filter(Number.isFinite));
  return Array.from({ length: count }, (_, i) => low + ((high - low) * (i + 1)) / (count + 1));
}

export function cutTriangle(corners: readonly Vec[], level: number): [Vec, Vec] | null {
  const cuts: Vec[] = [];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    if (a[1] < level !== b[1] < level) {
      const t = (level - a[1]) / (b[1] - a[1]);
      cuts.push([a[0] + (b[0] - a[0]) * t, level, a[2] + (b[2] - a[2]) * t]);
    }
  });
  return cuts.length === 2 ? [cuts[0]!, cuts[1]!] : null;
}

export function bandTriangle(corners: readonly Vec[], low: number, high: number): Vec[][] {
  let polygon: Vec[] = [...corners];
  for (const [level, sign] of [[low, 1], [high, -1]] as const) {
    const next: Vec[] = [];
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length]!;
      const da = (a[1] - level) * sign, db = (b[1] - level) * sign;
      if (da >= 0) next.push(a);
      if (da * db < 0) next.push([a[0] + ((b[0] - a[0]) * da) / (da - db), level, a[2] + ((b[2] - a[2]) * da) / (da - db)]);
    });
    polygon = next;
  }
  if (polygon.length < 3) return [];
  return earClip(polygon.map((p): [number, number] => [p[0], p[2]])).map((t) => t.map((i) => polygon[i]!));
}
