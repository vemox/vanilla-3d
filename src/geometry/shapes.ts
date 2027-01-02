import type { Rgba } from "../core/theme.ts";
import type { Draw, Vec } from "./draw.ts";
import { add, frameOf, lerp, sub, times, unit } from "./vec.ts";

const TAU = Math.PI * 2;

export function box(draw: Draw, min: Vec, max: Vec, color: Rgba, item = -1): void {
  const [x0, y0, z0] = min, [x1, y1, z1] = max;
  draw.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], color, item);
  draw.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], color, item);
  draw.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], color, item);
  draw.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], color, item);
  draw.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], color, item);
  draw.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], color, item);
}

export function prism(draw: Draw, base: readonly (readonly [number, number])[], y0: number, y1: number, color: Rgba, item = -1, topScale = 1): void {
  const cx = base.reduce((s, p) => s + p[0], 0) / base.length, cz = base.reduce((s, p) => s + p[1], 0) / base.length;
  const bottom = base.map(([x, z]): Vec => [x, y0, z]);
  const top = base.map(([x, z]): Vec => [cx + (x - cx) * topScale, y1, cz + (z - cz) * topScale]);
  for (let i = 0; i < base.length; i++) {
    const j = (i + 1) % base.length;
    draw.quad(bottom[i]!, bottom[j]!, top[j]!, top[i]!, color, item);
    draw.triangle([cx, y1, cz], top[i]!, top[j]!, color, item);
    draw.triangle([cx, y0, cz], bottom[j]!, bottom[i]!, color, item);
  }
}

export function ring(cx: number, cz: number, rx: number, rz: number, sides: number, from: number = 0, to: number = TAU): [number, number][] {
  return Array.from({ length: sides }, (_, i): [number, number] => {
    const a = from + ((to - from) * i) / (to - from >= TAU - 1e-9 ? sides : sides - 1);
    return [cx + Math.cos(a) * rx, cz - Math.sin(a) * rz];
  });
}

export function sector(
  draw: Draw, center: Vec, inner: number, outer: number, from: number, to: number, height: number, color: Rgba, item = -1,
): void {
  const steps = Math.max(2, Math.ceil(((to - from) / TAU) * 64));
  const at = (r: number, a: number, y: number): Vec => [center[0] + Math.cos(a) * r, y, center[2] - Math.sin(a) * r];
  const y0 = center[1], y1 = center[1] + height;
  for (let i = 0; i < steps; i++) {
    const a = from + ((to - from) * i) / steps, b = from + ((to - from) * (i + 1)) / steps;
    draw.quad(at(inner, a, y1), at(outer, a, y1), at(outer, b, y1), at(inner, b, y1), color, item);
    draw.quad(at(inner, a, y0), at(inner, b, y0), at(outer, b, y0), at(outer, a, y0), color, item);
    draw.quad(at(outer, a, y0), at(outer, b, y0), at(outer, b, y1), at(outer, a, y1), color, item);
    if (inner > 0) draw.quad(at(inner, b, y0), at(inner, a, y0), at(inner, a, y1), at(inner, b, y1), color, item);
  }
  if (to - from < TAU - 1e-9)
    for (const a of [from, to]) draw.quad(at(inner, a, y0), at(outer, a, y0), at(outer, a, y1), at(inner, a, y1), color, item);
}

export function tube(draw: Draw, path: readonly Vec[], radius: number | ((i: number) => number), color: Rgba | ((i: number) => Rgba), item = -1, sides = 10): void {
  sides = Math.max(sides, 14);
  const r = typeof radius === "function" ? radius : () => radius;
  const c = typeof color === "function" ? color : () => color;
  const rings = path.map((p, i) => {
    const [u, v] = frameOf(sub(path[Math.min(path.length - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
    return Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * TAU;
      return add(p, add(times(u, Math.cos(a) * r(i)), times(v, Math.sin(a) * r(i))));
    });
  });
  for (let i = 1; i < rings.length; i++)
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      draw.triangle(rings[i - 1]![k]!, rings[i - 1]![n]!, rings[i]![n]!, [c(i - 1), c(i - 1), c(i)], item);
      draw.triangle(rings[i - 1]![k]!, rings[i]![n]!, rings[i]![k]!, [c(i - 1), c(i), c(i)], item);
    }
}

export function cone(draw: Draw, base: Vec, tip: Vec, radius: number, color: Rgba, item = -1, sides = 12): void {
  sides = Math.max(sides, 20);
  const [u, v] = frameOf(sub(tip, base));
  const at = (k: number): Vec => {
    const a = (k / sides) * TAU;
    return add(base, add(times(u, Math.cos(a) * radius), times(v, Math.sin(a) * radius)));
  };
  for (let k = 0; k < sides; k++) {
    draw.triangle(at(k), at(k + 1), tip, color, item);
    draw.triangle(base, at(k + 1), at(k), color, item);
  }
}

export function arrow(draw: Draw, from: Vec, to: Vec, radius: number, color: Rgba, item = -1): void {
  const neck = lerp(from, to, 0.72);
  tube(draw, [from, neck], radius * 0.4, color, item);
  cone(draw, neck, to, radius, color, item);
}

export function ellipsoid(draw: Draw, center: Vec, axes: readonly [Vec, Vec, Vec], color: Rgba, item = -1, detail = 16): void {
  detail = Math.max(detail, 12);
  const at = (i: number, j: number): Vec => {
    const theta = (i / detail) * Math.PI, phi = (j / detail) * TAU;
    const n: Vec = [Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi)];
    return add(center, add(times(axes[0], n[0]), add(times(axes[1], n[1]), times(axes[2], n[2]))));
  };
  for (let i = 0; i < detail; i++)
    for (let j = 0; j < detail; j++) draw.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), color, item);
}

export const sphere = (draw: Draw, center: Vec, radius: number, color: Rgba, item = -1, detail = 14): void =>
  ellipsoid(draw, center, [[radius, 0, 0], [0, radius, 0], [0, 0, radius]], color, item, detail);

export function sheet(
  draw: Draw, grid: readonly (readonly Vec[])[], color: (p: Vec, i: number, j: number) => Rgba, item: (i: number, j: number) => number = () => -1,
): void {
  for (let j = 0; j + 1 < grid.length; j++)
    for (let i = 0; i + 1 < grid[j]!.length; i++) {
      const a = grid[j]![i]!, b = grid[j]![i + 1]!, c = grid[j + 1]![i + 1]!, d = grid[j + 1]![i]!;
      draw.triangle(a, b, c, [color(a, i, j), color(b, i + 1, j), color(c, i + 1, j + 1)], item(i, j));
      draw.triangle(a, c, d, [color(a, i, j), color(c, i + 1, j + 1), color(d, i, j + 1)], item(i, j));
    }
}

export function parametric(u: number, v: number, fn: (u: number, v: number) => Vec, us: [number, number], vs: [number, number]): Vec[][] {
  return Array.from({ length: v + 1 }, (_, j) =>
    Array.from({ length: u + 1 }, (_, i) => fn(us[0] + ((us[1] - us[0]) * i) / u, vs[0] + ((vs[1] - vs[0]) * j) / v)));
}

export function spline(points: readonly Vec[], steps = 12): Vec[] {
  if (points.length < 3) return [...points];
  const out: Vec[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const p0 = points[Math.max(0, i - 1)]!, p1 = points[i]!, p2 = points[i + 1]!, p3 = points[Math.min(points.length - 1, i + 2)]!;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((a) =>
        0.5 * (2 * p1[a]! + (p2[a]! - p0[a]!) * t + (2 * p0[a]! - 5 * p1[a]! + 4 * p2[a]! - p3[a]!) * t2 + (3 * p1[a]! - p0[a]! - 3 * p2[a]! + p3[a]!) * t3)) as Vec);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

export function bezier(from: Vec, control: Vec, to: Vec, steps = 24): Vec[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return lerp(lerp(from, control, t), lerp(control, to, t), t);
  });
}

export function greatArc(from: Vec, to: Vec, radius: number, lift: number, steps = 32): Vec[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return times(unit(lerp(from, to, t)), radius * (1 + lift * Math.sin(Math.PI * t)));
  });
}
