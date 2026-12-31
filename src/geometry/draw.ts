import type { Rgba, Style } from "../core/theme.ts";

export type Vec = [number, number, number];

export interface PointLook {
  color?: Rgba;
  size?: number;
  shape?: "disc" | "square" | "soft";
}

export interface LineLook {
  color?: Rgba;
  width?: number;
}

export interface Item {
  key: string;
  record: Record<string, unknown>;
}

export interface Triangle {
  at: [Vec, Vec, Vec];
  color: [Rgba, Rgba, Rgba];
  item: number;
  lit: boolean;
}

export interface Segment {
  from: Vec;
  to: Vec;
  color: Rgba;
  width: number;
  item: number;
}

export interface Dot {
  at: Vec;
  color: Rgba;
  size: number;
  shape: number;
  item: number;
}

export interface Text {
  at: Vec;
  text: string;
  priority: number;
  item: number;
}

const SHAPES = { disc: 0, square: 1, soft: 2 };

export const mix = (a: Rgba, b: Rgba, t: number): Rgba => a.map((v, i) => v + (b[i]! - v) * t) as Rgba;

export const fade = (color: Rgba, alpha: number): Rgba => [color[0], color[1], color[2], color[3] * alpha];

export class Draw {
  readonly triangles: Triangle[] = [];
  readonly segments: Segment[] = [];
  readonly dots: Dot[] = [];
  readonly texts: Text[] = [];
  readonly items: Item[] = [];
  readonly categories: (string[] | undefined)[] = [undefined, undefined, undefined];
  readonly domains: ([number, number] | undefined)[] = [undefined, undefined, undefined];
  names: [string, string, string] | null = null;
  readonly style: Style;
  readonly time: number;
  again = false;
  private byKey = new Map<string, number>();

  constructor(style: Style, time: number) {
    this.style = style;
    this.time = time;
  }

  item(key: string, record: object): number {
    let index = this.byKey.get(key);
    if (index === undefined) {
      index = this.items.push({ key, record: record as Record<string, unknown> }) - 1;
      this.byKey.set(key, index);
    }
    return index;
  }

  indexOf(key: string): number {
    return this.byKey.get(key) ?? -1;
  }

  series(index: number | undefined = 0): Rgba {
    const n = Math.abs(Math.floor(Number.isFinite(index) ? index : 0)) % 12;
    return this.style[`series-${n + 1}` as "series-1"];
  }

  ramp(t: number): Rgba {
    const v = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
    const { style } = this;
    return v < 0.5 ? mix(style["colormap-low"], style["colormap-mid"], v * 2) : mix(style["colormap-mid"], style["colormap-high"], v * 2 - 1);
  }

  scale(values: ArrayLike<number>): (value: number) => Rgba {
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < values.length; i++) {
      const v = values[i]!;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return (value) => this.ramp(max > min ? (value - min) / (max - min) : 0.5);
  }

  category(axis: 0 | 1 | 2, names: string[]): void {
    this.categories[axis] = names;
    this.domains[axis] = [0, Math.max(1, names.length)];
  }

  point(at: Vec, look: PointLook = {}, item = -1): void {
    if (!at.every(Number.isFinite)) return;
    this.dots.push({ at, color: look.color ?? this.series(), size: look.size ?? this.style["point-size"], shape: SHAPES[look.shape ?? "disc"], item });
  }

  line(from: Vec, to: Vec, look: LineLook = {}, item = -1): void {
    if (!from.every(Number.isFinite) || !to.every(Number.isFinite)) return;
    this.segments.push({ from, to, color: look.color ?? this.series(), width: look.width ?? this.style["line-width"], item });
  }

  path(points: readonly Vec[], look: LineLook = {}, item = -1): void {
    for (let i = 1; i < points.length; i++) this.line(points[i - 1]!, points[i]!, look, item);
  }

  triangle(a: Vec, b: Vec, c: Vec, color: Rgba | [Rgba, Rgba, Rgba] = this.series(), item = -1, lit = true): void {
    if (![a, b, c].every((p) => p.every(Number.isFinite))) return;
    const each = typeof color[0] === "number" ? [color, color, color] as [Rgba, Rgba, Rgba] : color as [Rgba, Rgba, Rgba];
    this.triangles.push({ at: [a, b, c], color: each, item, lit });
  }

  quad(a: Vec, b: Vec, c: Vec, d: Vec, color?: Rgba, item = -1, lit = true): void {
    this.triangle(a, b, c, color, item, lit);
    this.triangle(a, c, d, color, item, lit);
  }

  label(at: Vec, text: string, priority = 0, item = -1): void {
    if (at.every(Number.isFinite)) this.texts.push({ at, text, priority, item });
  }

  bounds(): [Vec, Vec] | null {
    const min: Vec = [Infinity, Infinity, Infinity], max: Vec = [-Infinity, -Infinity, -Infinity];
    const add = (p: Vec): void => {
      for (let a = 0; a < 3; a++) {
        if (p[a]! < min[a]!) min[a] = p[a]!;
        if (p[a]! > max[a]!) max[a] = p[a]!;
      }
    };
    for (const t of this.triangles) t.at.forEach(add);
    for (const s of this.segments) {
      add(s.from);
      add(s.to);
    }
    for (const d of this.dots) add(d.at);
    for (const t of this.texts) add(t.at);
    return min[0] <= max[0] ? [min, max] : null;
  }
}
