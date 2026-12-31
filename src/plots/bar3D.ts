import type { CameraState } from "../core/camera.ts";
import { V3DError } from "../core/errors.ts";
import { Emitter } from "../core/events.ts";
import { Feed, type FeedStats } from "../core/feed.ts";
import { invert, mat4, project, rayBox, type Vec3 } from "../core/math.ts";
import type { Overflow } from "../core/queue.ts";
import type { Style } from "../core/theme.ts";
import { mountView, type ViewOptions } from "../core/view.ts";
import { a11y } from "../features/a11y.ts";
import { cartesian } from "../features/cartesian.ts";
import { controls } from "../features/controls.ts";
import { tooltip } from "../features/tooltip.ts";
import { barSpans, type Bar, type BarMode } from "../geometry/bars.ts";
import { BOX_HOVERED, BOX_SELECTED, BOX_STRIDE, boxLayer, type BoxState } from "../render/boxes.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import type { Renderer, Scene } from "../render/scene.ts";
import { webglRenderer } from "../render/webgl2/renderer.ts";

export type { BarMode, CameraState };

export interface BarRow {
  x: string | number;
  z: string | number;
  value: number;
  series?: string | number;
}

export interface BarKey {
  x: string | number;
  z: string | number;
  series?: string | number;
}

export interface PickedBar {
  /** `x`, `z` and series as one string; the argument of `select`. */
  key: string;
  x: string;
  z: string;
  series: string;
  value: number;
}

export interface Bar3DOptions extends ViewOptions {
  data?: readonly BarRow[];
  mode?: BarMode;
  /** Axis titles: x, value, z. */
  labels?: [string, string, string];
  /** Fixed value domain. */
  domain?: [number, number];
  /** Rows that may wait for the next frame. */
  live?: { queueLimit?: number; overflow?: Overflow };
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
  ariaLabel?: string;
  table?: boolean;
}

export interface Bar3DEvents {
  hover: PickedBar | null;
  click: PickedBar | null;
  select: PickedBar[];
  datacommit: { rows: number; total: number };
  overflow: { dropped: number; aggregated: number };
  error: Error;
  streamstatus: "connecting" | "open" | "stale" | "reconnecting" | "closed";
  destroy: null;
}

export interface Bar3DDiagnostics extends FeedStats {
  renderer: Renderer["kind"];
  bars: number;
  skippedRows: number;
  draws: number;
  contextLosses: number;
}

export interface Bar3DHandle {
  setData(data: readonly BarRow[]): void;
  /** Add bars; a bar with the same x, z and series is replaced. */
  appendData(rows: BarRow | readonly BarRow[]): void;
  removeData(keys: readonly BarKey[]): void;
  clear(): void;
  pause(): void;
  resume(): void;
  flush(): void;
  setOverflow(overflow: Overflow): void;
  reportStream(status: Bar3DEvents["streamstatus"], error?: Error): void;
  update(patch: Partial<Pick<Bar3DOptions, "mode" | "labels" | "domain" | "theme" | "style" | "ariaLabel">>): void;
  select(target: string | readonly string[] | null): void;
  on<K extends keyof Bar3DEvents>(event: K, fn: (payload: Bar3DEvents[K]) => void): () => void;
  setCamera(camera: Partial<CameraState>): void;
  flyTo(camera: Partial<CameraState>, ms?: number): Promise<void>;
  resetCamera(): void;
  restyle(): void;
  resize(): void;
  getDiagnostics(): Bar3DDiagnostics;
  exportPNG(): Promise<Blob>;
  exportJSON(): string;
  destroy(): void;
}

type Queued = { kind: "set"; row: BarRow } | { kind: "remove"; key: string };
interface Entry {
  x: string;
  z: string;
  series: string;
  value: number;
}

const keyOf = (row: BarKey): string => JSON.stringify([String(row.x), String(row.z), String(row.series ?? "")]);
const valid = (row: BarRow): boolean =>
  typeof row === "object" && row !== null && Number.isFinite(row.value) && row.x !== undefined && row.z !== undefined;

export function bar3D(container: HTMLElement, options: Bar3DOptions = {}): Bar3DHandle {
  const opts: Bar3DOptions = { ...options };
  const events = new Emitter<Bar3DEvents>();
  const bars = new Map<string, Entry>();
  let skipped = 0;

  const view = mountView(container, opts, [
    ...(opts.renderer === "canvas2d"
      ? []
      : [(c: HTMLCanvasElement, lost: () => void, restored: () => void) => webglRenderer(c, opts.context === "own", lost, restored)]),
    canvasRenderer,
  ]);
  const { stage, card, invalidate } = view;
  const feed = new Feed<Queued, BarRow>(opts.live?.queueLimit ?? 100_000, opts.live?.overflow, () => null, invalidate);
  const frame = cartesian(view);
  const tip = tooltip(stage);

  const state: BoxState = {
    data: new Float32Array(0), count: 0, version: 0, progress: 1, ambient: 0.55, dim: 1,
    hover: view.style["hover-color"], selection: view.style["selection-color"],
  };
  const layer = boxLayer(state);
  const matrix = mat4(), inverse = mat4();
  const scene: Scene = {
    width: 0, height: 0, matrix, background: view.style.background, lines: [], layers: [layer],
    center: [0, 0, 0], scale: [1, 1, 1], palette: [], pointSize: 0, dim: 1, rim: 0, rings: [], ringWidth: 2,
  };

  /** Bars in drawing order, with their keys and value spans. */
  let keys: string[] = [];
  let boxes: number[][] = [];
  let categories: { x: string[]; z: string[]; series: string[] } = { x: [], z: [], series: [] };
  let extent: [number, number] = [0, 0];
  let spans: ReturnType<typeof barSpans> = [];
  /** Heights shown before the running transition, in data units, by key. */
  let previous = new Map<string, [number, number]>();
  let started = 0;
  let built: Style | null = null;
  let builtDomain = "";
  let stale = true;
  let domains: [number, number][] | null = null;
  const selected = new Set<string>();
  let hovered = "";
  let cursor = -1;
  let pointer: [number, number] | null = null;
  let pointerMoved = false;

  const progressNow = (): number => {
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : view.style["update-duration"];
    if (!duration || !started) return 1;
    const t = Math.min(1, (performance.now() - started) / duration);
    return 1 - (1 - t) ** 3;
  };

  /** Where each bar is right now, so that a new transition starts from there. */
  const snapshotHeights = (): Map<string, [number, number]> => {
    const p = progressNow();
    return new Map(keys.map((key, i) => {
      const to = spans[i]!, from = previous.get(key) ?? [to.from, to.from];
      return [key, [from[0] + (to.from - from[0]) * p, from[1] + (to.to - from[1]) * p]];
    }));
  };

  const relayout = (): void => {
    keys = [...bars.keys()];
    const names = (pick: (e: Entry) => string): string[] => [...new Set([...bars.values()].map(pick))];
    categories = { x: names((e) => e.x), z: names((e) => e.z), series: names((e) => e.series) };
    const index = (list: string[]): Map<string, number> => new Map(list.map((name, i) => [name, i]));
    const x = index(categories.x), z = index(categories.z), series = index(categories.series);
    const list: Bar[] = [...bars.values()].map((e) => ({ x: x.get(e.x)!, z: z.get(e.z)!, series: series.get(e.series)!, value: e.value }));
    spans = barSpans(list, { x: x.size, z: z.size, series: series.size }, opts.mode ?? "grouped", view.style["bar-ratio"]);
    extent = [0, 0];
    for (const s of spans) extent = [Math.min(extent[0], s.from, s.to), Math.max(extent[1], s.from, s.to)];
    stale = true;
  };

  /** Write the instance buffer for the current domain. */
  const build = (): void => {
    const [d0, d1] = domains![1]!;
    const at = (v: number): number => ((Math.min(d1, Math.max(d0, v)) - d0) / (d1 - d0 || 1)) * 2 - 1;
    if (state.data.length < keys.length * BOX_STRIDE) state.data = new Float32Array(Math.max(64, keys.length * 2) * BOX_STRIDE);
    boxes = keys.map((key, i) => {
      const s = spans[i]!, from = previous.get(key) ?? [s.from, s.from];
      const flags = (selected.has(key) ? BOX_SELECTED : 0) | (hovered === key ? BOX_HOVERED : 0);
      state.data.set([s.x0, s.z0, s.x1, s.z1, at(from[0]), at(from[1]), at(s.from), at(s.to), categories.series.indexOf(bars.get(key)!.series) % 12, flags], i * BOX_STRIDE);
      return [s.x0, Math.min(at(s.from), at(s.to)), s.z0, s.x1, Math.max(at(s.from), at(s.to)), s.z1];
    });
    state.count = keys.length;
    state.version++;
  };

  const flag = (key: string): void => {
    const i = keys.indexOf(key);
    if (i < 0) return;
    state.data[i * BOX_STRIDE + 9] = (selected.has(key) ? BOX_SELECTED : 0) | (hovered === key ? BOX_HOVERED : 0);
    state.version++;
  };

  const apply = (entry: Queued): void => {
    if (entry.kind === "set") {
      const { row } = entry;
      bars.set(keyOf(row), { x: String(row.x), z: String(row.z), series: String(row.series ?? ""), value: row.value });
    } else if (bars.delete(entry.key)) selected.delete(entry.key);
    else skipped++;
  };

  const commit = (): void => {
    let before: Map<string, [number, number]> | null = null;
    const done = feed.commit(
      (rows) => {
        before = snapshotHeights();
        bars.clear();
        rows.forEach((row) => apply({ kind: "set", row }));
        for (const key of selected) if (!bars.has(key)) selected.delete(key);
      },
      (entry) => {
        before ??= snapshotHeights();
        apply(entry);
      },
    );
    if (!done) return;
    previous = before ?? snapshotHeights();
    if (!bars.has(hovered)) hovered = "";
    relayout();
    started = performance.now();
    invalidate();
    events.emit("datacommit", { rows: done.rows, total: bars.size });
    if (done.overflow) events.emit("overflow", done.overflow);
    table?.refresh();
    table?.announce(`${bars.size} bars`);
  };

  const picked = (key: string): PickedBar => {
    const e = bars.get(key)!;
    return { key, x: e.x, z: e.z, series: e.series, value: e.value };
  };
  const describe = (p: PickedBar): string[] => {
    const names = opts.labels ?? ["x", "value", "z"];
    return [...(p.series ? [p.series] : []), `${names[0]}: ${p.x}`, `${names[2]}: ${p.z}`, `${names[1]}: ${p.value}`];
  };

  /** The front-most bar under a point, by casting a ray into the box coordinates. */
  const pick = ([px, py]: [number, number]): string => {
    if (!invert(inverse, matrix)) return "";
    const x = (px / (view.width / view.dpr)) * 2 - 1, y = 1 - (py / (view.height / view.dpr)) * 2;
    const unproject = (depth: number): Vec3 => {
      const m = inverse;
      const w = m[3]! * x + m[7]! * y + m[11]! * depth + m[15]!;
      return [0, 1, 2].map((r) => (m[r]! * x + m[r + 4]! * y + m[r + 8]! * depth + m[r + 12]!) / w) as Vec3;
    };
    const origin = unproject(-1), end = unproject(1);
    const direction: Vec3 = [end[0] - origin[0], end[1] - origin[1], end[2] - origin[2]];
    let best = "", nearest = Infinity;
    boxes.forEach((box, i) => {
      if (box[4]! - box[1]! < 1e-6) return;
      const t = rayBox(origin, direction, box);
      if (t < nearest) [best, nearest] = [keys[i]!, t];
    });
    return best;
  };

  const setHover = (key: string): void => {
    if (key === hovered) return;
    const old = hovered;
    hovered = key;
    flag(old);
    flag(key);
    events.emit("hover", key ? picked(key) : null);
  };

  const applySelection = (next: string[], notify = true): void => {
    const changed = new Set([...selected, ...next]);
    selected.clear();
    for (const key of next) if (bars.has(key)) selected.add(key);
    changed.forEach(flag);
    if (notify) {
      events.emit("select", [...selected].map(picked));
      table?.announce(`${selected.size} bars selected`);
    }
    invalidate();
  };
  const toggle = (key: string, additive: boolean): void => {
    const next = new Set(additive ? selected : []);
    if (selected.has(key) && (additive || selected.size === 1)) next.delete(key);
    else next.add(key);
    applySelection([...next]);
  };

  const draw = (): void => {
    const { style, dpr } = view;
    if (built !== style) {
      built = style;
      relayout();
    }
    const value = opts.domain;
    if (stale) frame.changed();
    domains = frame.domains(() => [-1, extent[0], -1, 1, extent[1], 1], { x: [-1, 1], z: [-1, 1], ...(value ? { y: value } : {}) });
    if (stale || builtDomain !== String(domains[1])) {
      stale = false;
      builtDomain = String(domains[1]);
      build();
    }
    view.updateMatrix(matrix);
    const names = opts.labels ?? ["x", opts.mode === "percent" ? "%" : "value", "z"];
    scene.lines = frame.lines(names, [categories.x, undefined, categories.z]);
    if (pointer && pointerMoved) {
      pointerMoved = false;
      setHover(pick(pointer));
    }
    scene.width = view.width;
    scene.height = view.height;
    scene.background = style.background;
    scene.palette = Array.from({ length: 12 }, (_, i) => style[`series-${i + 1}` as "series-1"]);
    state.progress = progressNow();
    state.ambient = style.ambient;
    state.dim = selected.size ? style["dim-opacity"] : 1;
    state.hover = style["hover-color"];
    state.selection = style["selection-color"];
    scene.ringWidth = style["selection-ring-width"] * dpr;
    view.renderer.render(scene);
    frame.drawLabels(matrix);
    if (pointer && hovered) tip.show(describe(picked(hovered)), pointer[0], pointer[1]);
    else tip.hide();
  };

  const table = opts.table === false ? null : a11y(card, {
    columns: ["x", "z", "Series", "Value"],
    count: () => bars.size,
    rows: (from, to) => [...bars.values()].slice(from, to).map((e) => [e.x, e.z, e.series, String(e.value)]),
  });

  const relabel = (): void =>
    stage.setAttribute("aria-label", opts.ariaLabel ?? "3D bar chart. Arrow keys orbit, plus and minus zoom, brackets step through bars.");
  relabel();

  const releaseControls = controls(stage, view.camera, {
    changed: invalidate,
    hover(at) {
      pointer = at;
      pointerMoved = true;
      if (!at) setHover("");
      invalidate();
    },
    click(at, additive) {
      const key = pick(at);
      events.emit("click", key ? picked(key) : null);
      if (key) toggle(key, additive);
      else if (!additive) applySelection([]);
    },
    step(direction) {
      if (!keys.length) return;
      cursor = cursor < 0 ? 0 : (cursor + direction + keys.length) % keys.length;
      const key = keys[cursor]!, box = boxes[cursor]!;
      setHover(key);
      const p: Vec3 = [0, 0, 0];
      if (project(p, matrix, (box[0]! + box[3]!) / 2, box[4]!, (box[2]! + box[5]!) / 2, view.width / view.dpr, view.height / view.dpr))
        pointer = [p[0], p[1]];
      pointerMoved = false;
      table?.announce(describe(picked(key)).join(", "));
      invalidate();
    },
    confirm() {
      const key = keys[cursor];
      if (key !== undefined) toggle(key, true);
    },
    escape() {
      pointer = null;
      setHover("");
      applySelection([]);
    },
    reset: () => view.resetCamera(),
  });

  view.start({
    update() {
      if (!feed.paused) commit();
      // One more frame after the end draws the final heights.
      if (!started) return false;
      if (progressNow() >= 1) {
        started = 0;
        invalidate();
        return false;
      }
      return true;
    },
    draw,
    fail: (error) => events.emit("error", error),
  });

  const accept = (input: BarRow | readonly BarRow[]): BarRow[] => {
    const rows = (Array.isArray(input) ? input : [input]) as BarRow[];
    const good = rows.filter(valid);
    skipped += rows.length - good.length;
    return good;
  };

  const handle: Bar3DHandle = {
    setData(data) {
      if (view.destroyed) return;
      if (!Array.isArray(data)) throw new V3DError("invalid-input", "setData needs an array of rows");
      const rows = accept(data);
      const seen = new Set(rows.map(keyOf));
      skipped += rows.length - seen.size;
      feed.replace(rows);
    },
    appendData(input) {
      if (view.destroyed) return;
      const rows = accept(input);
      for (const row of rows) feed.push({ kind: "set", row });
      feed.arrived(rows.length);
    },
    removeData(remove) {
      if (view.destroyed) return;
      for (const key of remove) feed.push({ kind: "remove", key: keyOf(key) });
      feed.arrived(remove.length);
    },
    clear: () => handle.setData([]),
    pause() {
      feed.paused = true;
    },
    resume() {
      feed.paused = false;
      invalidate();
    },
    flush() {
      if (!view.destroyed) commit();
    },
    setOverflow: (overflow) => feed.setOverflow(overflow),
    reportStream(status, error) {
      if (view.destroyed) return;
      if (error) events.emit("error", error);
      else events.emit("streamstatus", status);
    },
    update(patch) {
      const before = snapshotHeights();
      Object.assign(opts, patch);
      if (patch.theme !== undefined || patch.style !== undefined) view.readStyle();
      relabel();
      previous = before;
      relayout();
      frame.changed(true);
      started = performance.now();
      invalidate();
    },
    select(target) {
      if (view.destroyed) return;
      applySelection(target === null ? [] : typeof target === "string" ? [target] : [...target], false);
    },
    on: (event, fn) => events.on(event, fn),
    setCamera: view.setCamera,
    flyTo: view.flyTo,
    resetCamera: view.resetCamera,
    restyle: view.restyle,
    resize: view.resize,
    getDiagnostics: () => ({
      ...feed.stats(),
      renderer: view.renderer.kind,
      bars: bars.size,
      skippedRows: skipped,
      draws: view.draws,
      contextLosses: view.contextLosses,
    }),
    exportPNG: view.exportPNG,
    exportJSON: () => JSON.stringify({ camera: view.camera.state, selected: [...selected], data: [...bars.values()] }),
    destroy() {
      if (view.destroyed) return;
      releaseControls();
      layer.destroy();
      view.destroy();
      events.emit("destroy", null);
      frame.destroy();
      tip.destroy();
      table?.destroy();
      feed.clear();
      bars.clear();
      events.clear();
    },
  };
  if (opts.data !== undefined) {
    handle.setData(opts.data);
    handle.flush();
    // The first picture shows the data as it is, without growing from zero.
    previous = new Map(keys.map((key, i) => [key, [spans[i]!.from, spans[i]!.to]]));
    started = 0;
  }
  return handle;
}
