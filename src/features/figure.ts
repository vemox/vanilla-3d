import type { CameraState } from "../core/camera.ts";
import { V3DError } from "../core/errors.ts";
import { mat4, project, type Vec3 } from "../core/math.ts";
import { Draw, fade, mix, type Vec } from "../geometry/draw.ts";
import { smoothNormals } from "../geometry/normals.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import { DOT_STRIDE, markLayer, SEGMENT_STRIDE, TRIANGLE_STRIDE, type MarkBuffers } from "../render/marks.ts";
import type { Layer, Scene } from "../render/scene.ts";
import { webglRenderer } from "../render/webgl2/renderer.ts";
import { placeLabels, type Label } from "./labels.ts";
import { commonHandle, shell, type ShellDiagnostics, type ShellEvents, type ShellHandle, type ShellOptions } from "./shell.ts";
import { textLayer, type TextBox } from "./textLayer.ts";

export type { CameraState, Vec };
export { Draw };

export type Keyed<R> = R & { key: string };
export type RowId = string | number;

export interface Picked {
  key: string;
  [field: string]: unknown;
}

export interface FigureOptions<D> extends ShellOptions {
  data?: D;
  labels?: [string, string, string];
  domain?: { x?: [number, number]; y?: [number, number]; z?: [number, number] };
  live?: NonNullable<ShellOptions["live"]> & { maxRows?: number };
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
  play?: boolean;
}

export type FigureEvents = ShellEvents<Picked>;

export interface FigureDiagnostics extends ShellDiagnostics {
  rows: number;
  marks: number;
  evictedRows: number;
}

export type BatchOp<R> =
  | { op: "append" | "upsert"; rows: R | readonly R[] }
  | { op: "patch"; changes: readonly (Partial<R> & { id: RowId })[] }
  | { op: "remove"; ids: readonly RowId[] };

export interface FigureHandle<R, D = readonly R[], O = FigureOptions<D>> extends ShellHandle<Picked> {
  setData(data: D): void;
  appendData(rows: R | readonly R[]): void;
  upsertData(rows: R | readonly R[]): void;
  patchData(changes: readonly (Partial<R> & { id: RowId })[]): void;
  removeData(ids: readonly RowId[]): void;
  applyBatch(ops: readonly BatchOp<R>[]): void;
  clear(): void;
  update(patch: Partial<Omit<O, "data" | "context" | "renderer" | "live">>): void;
  getDiagnostics(): FigureDiagnostics;
}

export interface FigureSpec<R, D, O> {
  name: string;
  build(rows: readonly Keyed<R>[], draw: Draw, options: O): void;
  rows?(data: D, options: O): R[];
  id?(row: R): RowId | undefined;
  numbers?: readonly (keyof R & string)[];
  accepts?(row: R): boolean;
  patch?(row: R, change: Partial<R>): R;
  equal?: boolean;
  camera?: Partial<CameraState>;
  animated?: boolean;
  layer?(rows: () => readonly Keyed<R>[], options: O): Layer;
}

type Queued<R> =
  | { kind: "add" | "upsert"; row: R }
  | { kind: "patch"; change: Partial<R> & { id: RowId } }
  | { kind: "remove"; id: RowId };

const PICK_REACH = 4;

export function figure<R extends object, D, O extends FigureOptions<D>>(
  container: HTMLElement,
  options: O,
  spec: FigureSpec<R, D, O>,
): FigureHandle<R, D, O> {
  const opts: O = { ...options };
  const rows = new Map<string, Keyed<R>>();
  const base = shell<Queued<R>, D, Picked>(container, opts, [
    ...(opts.renderer === "canvas2d"
      ? []
      : [(c: HTMLCanvasElement, lost: () => void, restored: () => void) => webglRenderer(c, opts.context === "own", lost, restored)]),
    canvasRenderer,
  ]);
  const { view, frame, selected } = base;
  const texts = textLayer(view.stage);
  const matrix = mat4();
  const buffers: MarkBuffers = {
    triangles: new Float32Array(0), opaque: 0, segments: new Float32Array(0), dots: new Float32Array(0), version: 0, dpr: 1,
  };
  const marks = markLayer(buffers);
  const extra = spec.layer?.(() => [...rows.values()], opts);
  const scene: Scene = {
    width: 0, height: 0, matrix, background: view.style.background, lines: [], layers: extra ? [extra, marks] : [marks],
    center: [0, 0, 0], scale: [1, 1, 1], palette: [], pointSize: 0, dim: 1, rim: 0, rings: [], ringWidth: 2,
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  let draw: Draw = new Draw(view.style, 0);
  let built: Draw["style"] | null = null;
  let stale = true;
  let paint = true;
  let domains: [number, number][] = [[0, 1], [0, 1], [0, 1]];
  let domainKey = "";
  let boxes: TextBox[] = [];
  let anchors: Vec[] = [];
  let added = 0;
  let evicted = 0;
  let time = 0;
  let last = 0;

  const keyOf = (row: R): string => {
    const id = spec.id ? spec.id(row) : (row as { id?: RowId }).id;
    return id === undefined ? `#${added++}` : String(id);
  };

  const valid = (row: R): boolean =>
    typeof row === "object" && row !== null &&
    (spec.numbers ?? []).every((name) => Number.isFinite(row[name])) &&
    spec.accepts?.(row) !== false;

  const store = (key: string, row: R): void => {
    rows.set(key, { ...row, key });
    const limit = opts.live?.maxRows;
    while (limit !== undefined && rows.size > Math.max(1, limit)) {
      rows.delete(rows.keys().next().value!);
      evicted++;
    }
  };

  const apply = (entry: Queued<R>): void => {
    stale = true;
    if (entry.kind === "remove") {
      if (!rows.delete(String(entry.id))) base.skip(1);
      return;
    }
    if (entry.kind === "patch") {
      const key = String(entry.change.id);
      const old = rows.get(key);
      const next = old && (spec.patch ? spec.patch(old, entry.change) : { ...old, ...entry.change });
      if (next && valid(next)) store(key, next);
      else base.skip(1);
      return;
    }
    const key = keyOf(entry.row);
    if (entry.kind === "add" && rows.has(key)) return base.skip(1);
    store(key, entry.row);
  };

  const parse = (data: D): R[] => {
    const list = spec.rows ? spec.rows(data, opts) : (data as unknown as R[]);
    if (!Array.isArray(list)) throw new V3DError("invalid-input", `${spec.name}: data must be a list of rows`);
    return list;
  };

  const ensure = (): void => {
    const { style } = view;
    if (!stale && built === style) return;
    stale = false;
    built = style;
    paint = true;
    draw = new Draw(style, time);
    spec.build([...rows.values()], draw, opts);
    anchors = draw.items.map(() => [NaN, NaN, NaN]);
  };

  const mapping = (): ((p: Vec) => Vec) => {
    const bounds = draw.bounds();
    if (spec.equal) {
      const [min, max] = bounds ?? [[-1, -1, -1], [1, 1, 1]];
      const half = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 || 1;
      const center = [0, 1, 2].map((a) => (min[a]! + max[a]!) / 2);
      return (p) => [((p[0] - center[0]!) / half) * 1.25, ((p[1] - center[1]!) / half) * 1.25, ((p[2] - center[2]!) / half) * 1.25];
    }
    frame.changed();
    const fixed = (axis: 0 | 1 | 2, name: "x" | "y" | "z"): [number, number] | undefined => opts.domain?.[name] ?? draw.domains[axis];
    const x = fixed(0, "x"), y = fixed(1, "y"), z = fixed(2, "z");
    domains = frame.domains(() => (bounds ? [...bounds[0], ...bounds[1]] : null), { ...(x ? { x } : {}), ...(y ? { y } : {}), ...(z ? { z } : {}) });
    return (p) => p.map((v, a) => {
      const [d0, d1] = domains[a]!;
      return ((v - d0) / (d1 - d0 || 1)) * 2 - 1;
    }) as Vec;
  };

  const rebuildBuffers = (): void => {
    paint = false;
    const place = mapping();
    const { style, dpr } = view;
    const hovered = draw.indexOf(base.hovered);
    const chosen = new Set([...selected].map((key) => draw.indexOf(key)));
    const look = (color: Draw["triangles"][number]["color"][number], item: number): number[] => {
      if (item >= 0 && item === hovered) return mix(color, style["hover-color"], 0.55);
      if (item >= 0 && chosen.has(item)) return mix(color, style["selection-color"], 0.75);
      return chosen.size ? fade(color, style["dim-opacity"]) : color;
    };
    const anchor = (item: number, at: Vec): void => {
      if (item >= 0 && Number.isNaN(anchors[item]![0])) anchors[item] = at;
    };

    const solid = draw.triangles.filter((t) => t.color[0][3] >= 1 && !chosen.size);
    const clear = draw.triangles.filter((t) => t.color[0][3] < 1 || chosen.size);
    const triangles = new Float32Array(draw.triangles.length * 3 * TRIANGLE_STRIDE);
    let at = 0;
    for (const t of [...solid, ...clear]) {
      for (let k = 0; k < 3; k++) {
        const p = place(t.at[k]!);
        anchor(t.item, p);
        triangles.set([...p, ...look(t.color[k]!, t.item), t.lit ? 1 : 0], at);
        at += TRIANGLE_STRIDE;
      }
    }
    smoothNormals(triangles, TRIANGLE_STRIDE, 7, 8);
    const segments = new Float32Array(draw.segments.length * SEGMENT_STRIDE);
    draw.segments.forEach((s, i) => {
      const from = place(s.from), to = place(s.to);
      anchor(s.item, from);
      const width = s.width + (s.item >= 0 && (s.item === hovered || chosen.has(s.item)) ? style["selection-ring-width"] : 0);
      segments.set([...from, ...to, ...look(s.color, s.item), width], i * SEGMENT_STRIDE);
    });
    const dots = new Float32Array(draw.dots.length * DOT_STRIDE);
    draw.dots.forEach((d, i) => {
      const p = place(d.at);
      anchor(d.item, p);
      const size = d.size + (d.item >= 0 && (d.item === hovered || chosen.has(d.item)) ? style["selection-ring-width"] * 2 : 0);
      dots.set([...p, ...look(d.color, d.item), size, d.shape], i * DOT_STRIDE);
    });
    draw.texts.forEach((t) => anchor(t.item, place(t.at)));
    Object.assign(buffers, { triangles, opaque: solid.length * 3, segments, dots, dpr });
    buffers.version++;
    textPlaces = draw.texts.map((t) => ({ at: place(t.at), text: t.text, priority: t.priority, item: t.item }));
  };
  let textPlaces: { at: Vec; text: string; priority: number; item: number }[] = [];

  const screen = (data: Float32Array, at: number, out: Vec3): boolean =>
    project(out, matrix, data[at]!, data[at + 1]!, data[at + 2]!, view.width / view.dpr, view.height / view.dpr);

  const pick = ([px, py]: [number, number]): string => {
    const box = boxes.find((b) => px >= b.left && px <= b.left + b.width && py >= b.top && py <= b.top + b.height) as (TextBox & { item?: number }) | undefined;
    if (box?.item !== undefined && box.item >= 0) return draw.items[box.item]!.key;
    let best = -1, depth = Infinity;
    const hit = (item: number, w: number): void => {
      if (item >= 0 && w < depth) [best, depth] = [item, w];
    };
    const a: Vec3 = [0, 0, 0], b: Vec3 = [0, 0, 0], c: Vec3 = [0, 0, 0];
    draw.dots.forEach((d, i) => {
      if (screen(buffers.dots, i * DOT_STRIDE, a) && Math.hypot(a[0] - px, a[1] - py) <= d.size / 2 + PICK_REACH) hit(d.item, a[2] - 0.02);
    });
    draw.segments.forEach((s, i) => {
      if (!screen(buffers.segments, i * SEGMENT_STRIDE, a) || !screen(buffers.segments, i * SEGMENT_STRIDE + 3, b)) return;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      if (Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py) <= s.width / 2 + PICK_REACH) hit(s.item, a[2] + (b[2] - a[2]) * t - 0.01);
    });
    const solid = draw.triangles.filter((t) => t.color[0][3] >= 1 && !selected.size);
    const ordered = [...solid, ...draw.triangles.filter((t) => t.color[0][3] < 1 || selected.size)];
    ordered.forEach((t, i) => {
      const o = i * 3 * TRIANGLE_STRIDE;
      if (!screen(buffers.triangles, o, a) || !screen(buffers.triangles, o + TRIANGLE_STRIDE, b) || !screen(buffers.triangles, o + TRIANGLE_STRIDE * 2, c)) return;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (!area) return;
      const u = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / area;
      const v = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) hit(t.item, a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v);
    });
    return best < 0 ? "" : draw.items[best]!.key;
  };

  const picked = (key: string): Picked => ({ ...draw.items[draw.indexOf(key)]?.record, key });
  const fields = (record: Record<string, unknown>): [string, string][] =>
    Object.entries(record)
      .filter(([name, value]) => name !== "key" && (typeof value === "number" || typeof value === "string"))
      .map(([name, value]) => [name, typeof value === "number" ? String(Number(value.toPrecision(8))) : String(value)]);
  const describe = (p: Picked): string[] => {
    const lines = fields(p).map(([name, value]) => `${name}: ${value}`);
    return lines.length ? lines.slice(0, 8) : [p.key];
  };

  const place = (): void => {
    const size = { width: view.width / view.dpr, height: view.height / view.dpr };
    const p: Vec3 = [0, 0, 0];
    const wanted: (Label & { item: number })[] = [];
    for (const t of textPlaces) {
      if (!project(p, matrix, ...t.at, size.width, size.height)) continue;
      const key = draw.items[t.item]?.key;
      const boost = key !== undefined && (key === base.hovered || selected.has(key)) ? 1e12 : 0;
      wanted.push({ x: p[0], y: p[1], text: t.text.replace(/\s+/g, " "), priority: t.priority + boost, item: t.item });
    }
    boxes = placeLabels(wanted, (text) => view.textWidth(text) + 10, Math.ceil(view.style["font-size"] * 1.25) + 4, size, view.dpr).map((box) => {
      const key = draw.items[(box as typeof box & { item: number }).item]?.key;
      return { ...box, state: key === undefined ? "" : key === base.hovered ? "hovered" : selected.has(key) ? "selected" : "" };
    });
  };

  const animating = (): boolean => (draw.again || (spec.animated === true && opts.play !== false)) && !reduced.matches;

  base.start(matrix, {
    name: spec.name,
    items: "items",
    columns: ["Item", "Values"],
    count: () => (ensure(), draw.items.length),
    keyAt: (i) => draw.items[i]!.key,
    has: (key) => (ensure(), draw.indexOf(key) >= 0),
    picked,
    describe,
    row: (i) => {
      const item = draw.items[i]!;
      return [item.key, fields(item.record).map(([name, value]) => `${name}: ${value}`).join(", ")];
    },
    pick,
    anchor: (key) => anchors[draw.indexOf(key)] ?? [0, 0, 0],
    reset: (list) => {
      const next = parse(list[0]!);
      rows.clear();
      added = 0;
      frame.changed(true);
      for (const row of next) apply({ kind: "add", row });
      stale = true;
    },
    apply,
    committed: () => {
      ensure();
      rebuildBuffers();
      view.updateMatrix(matrix);
    },
    mark: () => {
      paint = true;
    },
    animating: () => {
      if (!animating()) {
        last = 0;
        return false;
      }
      const now = performance.now();
      time += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      stale = true;
      return true;
    },
    prepare: () => {
      ensure();
      const key = JSON.stringify([domains, opts.domain]);
      if (paint || buffers.dpr !== view.dpr || key !== domainKey) {
        rebuildBuffers();
        domainKey = JSON.stringify([domains, opts.domain]);
      }
      view.updateMatrix(matrix);
    },
    render: () => {
      scene.lines = spec.equal ? [] : frame.lines(opts.labels ?? draw.names ?? ["x", "y", "z"], draw.categories);
      scene.width = view.width;
      scene.height = view.height;
      scene.background = view.style.background;
      scene.look = view.style;
      view.renderer.render(scene);
      place();
      texts.show(boxes);
      if (!spec.equal) frame.drawLabels(matrix, boxes);
      if (draw.again) view.invalidate();
    },
    exported: () => [...rows.values()],
    dispose: () => {
      marks.destroy();
      extra?.destroy();
      texts.destroy();
      rows.clear();
    },
  });

  if (spec.camera) view.setCamera(spec.camera);

  const list = (input: R | readonly R[]): R[] => (Array.isArray(input) ? input : [input]) as R[];
  const accept = (input: R | readonly R[]): R[] => {
    const all = list(input);
    const good = all.filter(valid);
    base.skip(all.length - good.length);
    return good;
  };
  const enqueue = (kind: "add" | "upsert", input: R | readonly R[]): void => {
    if (view.destroyed) return;
    base.push(accept(input).map((row): Queued<R> => ({ kind, row })));
  };

  const handle: FigureHandle<R, D, O> = {
    ...commonHandle(base),
    setData(data) {
      if (view.destroyed) return;
      parse(data);
      base.replace([data]);
    },
    appendData: (input) => enqueue("add", input),
    upsertData: (input) => enqueue("upsert", input),
    patchData(changes) {
      if (view.destroyed) return;
      base.push(changes.map((change): Queued<R> => ({ kind: "patch", change })));
    },
    removeData(ids) {
      if (view.destroyed) return;
      base.push(ids.map((id): Queued<R> => ({ kind: "remove", id })));
    },
    applyBatch(ops) {
      for (const o of ops) {
        if (o.op === "append") handle.appendData(o.rows);
        else if (o.op === "upsert") handle.upsertData(o.rows);
        else if (o.op === "patch") handle.patchData(o.changes);
        else if (o.op === "remove") handle.removeData(o.ids);
      }
    },
    clear() {
      if (view.destroyed) return;
      base.push([...rows.keys()].map((id): Queued<R> => ({ kind: "remove", id })));
    },
    update(patch) {
      Object.assign(opts, patch);
      if ("theme" in patch || "style" in patch) view.readStyle();
      stale = true;
      frame.changed(true);
      view.invalidate();
    },
    getDiagnostics: () => ({
      ...base.stats(),
      rows: rows.size,
      marks: draw.triangles.length + draw.segments.length + draw.dots.length,
      evictedRows: evicted,
    }),
  };
  if (opts.data !== undefined) {
    handle.setData(opts.data);
    handle.flush();
  }
  return handle;
}
