import { OrbitCamera, type CameraState } from "../core/camera.ts";
import { colorParser } from "../core/color.ts";
import { register, request, type EngineItem } from "../core/engine.ts";
import { V3DError } from "../core/errors.ts";
import { Emitter } from "../core/events.ts";
import { mat4, multiply, orbitView, perspective, project, type Vec3 } from "../core/math.ts";
import { BoundedQueue, type Overflow } from "../core/queue.ts";
import { eachRow, type PointInput } from "../core/rows.ts";
import { updateDomain } from "../core/scale.ts";
import { ALIVE, HOVERED, PointStore, SELECTED, type PointRow, type RowId } from "../core/store.ts";
import { css, resolveStyle, type Style, type ThemeName, type VarName } from "../core/theme.ts";
import { a11y } from "../features/a11y.ts";
import { axesGeometry, type AxesGeometry, type AxisSpec } from "../features/axes.ts";
import { controls } from "../features/controls.ts";
import { labelLayer, placeLabels, type Label } from "../features/labels.ts";
import { tooltip } from "../features/tooltip.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import type { Renderer, Scene } from "../render/scene.ts";
import { webglRenderer } from "../render/webgl2/renderer.ts";

export type { CameraState, PointInput, PointRow, RowId };

export interface Scatter3DOptions {
  data?: PointInput;
  /** Axis titles. */
  labels?: [string, string, string];
  /** Fixed domains. An axis left out follows the data. */
  domain?: { x?: [number, number]; y?: [number, number]; z?: [number, number] };
  live?: {
    /** `rolling` keeps the newest `maxPoints` rows in a ring. */
    mode?: "append" | "rolling";
    maxPoints?: number;
    /** Rows that may wait for the next frame. Defaults to `maxPoints`, else 100 000. */
    queueLimit?: number;
    overflow?: Overflow;
  };
  theme?: ThemeName;
  /** Appearance overrides that win over CSS variables. */
  style?: Partial<Record<VarName, string | number>>;
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
  ariaLabel?: string;
  table?: boolean;
}

export interface PickedPoint {
  /** Storage slot. Stable until the row is removed or evicted. */
  index: number;
  id: RowId | undefined;
  x: number;
  y: number;
  z: number;
  series: string;
}

export interface Scatter3DEvents {
  hover: PickedPoint | null;
  click: PickedPoint | null;
  select: PickedPoint[];
  datacommit: { rows: number; total: number };
  overflow: { dropped: number; aggregated: number };
  error: Error;
}

export interface Diagnostics {
  renderer: Renderer["kind"];
  points: number;
  queueDepth: number;
  droppedRows: number;
  aggregatedRows: number;
  skippedRows: number;
  evictedRows: number;
  rowsPerSecond: number;
  commitTimeMs: number;
  latencyMs: { p50: number; p95: number };
  draws: number;
  contextLosses: number;
}

export type Patch = Partial<Omit<PointRow, "id">> & { id: RowId };

export type BatchOp =
  | { op: "append" | "upsert"; rows: PointInput }
  | { op: "patch"; changes: readonly Patch[] }
  | { op: "remove"; ids: readonly RowId[] };

export interface Scatter3DHandle {
  setData(data: PointInput): void;
  appendData(rows: PointInput): void;
  upsertData(rows: PointInput): void;
  patchData(changes: readonly Patch[]): void;
  removeData(ids: readonly RowId[]): void;
  applyBatch(ops: readonly BatchOp[]): void;
  pause(): void;
  resume(): void;
  flush(): void;
  clear(): void;
  update(patch: Partial<Omit<Scatter3DOptions, "data" | "context" | "renderer" | "live">>): void;
  select(target: RowId | readonly RowId[] | null): void;
  on<K extends keyof Scatter3DEvents>(event: K, fn: (payload: Scatter3DEvents[K]) => void): () => void;
  setCamera(camera: Partial<CameraState>): void;
  flyTo(camera: Partial<CameraState>, ms?: number): Promise<void>;
  resetCamera(): void;
  restyle(): void;
  resize(): void;
  getDiagnostics(): Diagnostics;
  exportPNG(): Promise<Blob>;
  exportJSON(): string;
  destroy(): void;
}

type Queued =
  | { kind: "add" | "upsert"; row: PointRow; count: number }
  | { kind: "patch"; change: Patch }
  | { kind: "remove"; id: RowId };

/** Averages two plain appends of one series. Anything else cannot be merged. */
function merge(into: Queued, next: Queued): Queued | null {
  if (into.kind !== "add" || next.kind !== "add") return null;
  const a = into.row, b = next.row;
  if (a.id !== undefined || b.id !== undefined || a.series !== b.series) return null;
  const n = into.count + 1;
  const mean = (p: number, q: number): number => p + (q - p) / n;
  return { kind: "add", count: n, row: { ...a, x: mean(a.x, b.x), y: mean(a.y, b.y), z: mean(a.z, b.z) } };
}

export function scatter3D(container: HTMLElement, options: Scatter3DOptions = {}): Scatter3DHandle {
  const opts: Scatter3DOptions = { ...options };
  const events = new Emitter<Scatter3DEvents>();
  const live = options.live ?? {};
  const rolling = live.mode === "rolling" || (live.mode === undefined && live.maxPoints !== undefined);
  const maxPoints = rolling ? (live.maxPoints ?? 100_000) : undefined;
  const store = new PointStore(maxPoints);
  const queue = new BoundedQueue<Queued>(live.queueLimit ?? maxPoints ?? 100_000, live.overflow, merge);
  const seriesNames: string[] = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  const card = document.createElement("div");
  card.className = "v3d-card";
  const stage = document.createElement("div");
  stage.className = "v3d-stage";
  stage.setAttribute("role", "application");
  card.append(stage);
  const auto = container.clientHeight === 0;
  card.classList.toggle("v3d-card--auto", auto);
  container.append(card);

  // A canvas keeps the first context type it was asked for, so each attempt needs a fresh one.
  let canvas!: HTMLCanvasElement;
  const attempt = (make: (c: HTMLCanvasElement) => Renderer | null): Renderer | null => {
    canvas = document.createElement("canvas");
    canvas.className = "v3d-canvas";
    return make(canvas);
  };
  const chosen =
    (opts.renderer !== "canvas2d" ? attempt((c) => webglRenderer(c, opts.context === "own", () => losses++, () => invalidate())) : null) ??
    attempt(canvasRenderer);
  if (!chosen) {
    card.remove();
    throw new V3DError("no-renderer", "neither WebGL2 nor Canvas 2D is available");
  }
  const renderer: Renderer = chosen;
  canvas.setAttribute("aria-hidden", "true");
  stage.append(canvas);

  const parse = colorParser();
  let style!: Style;
  let measure!: CanvasRenderingContext2D;
  const widths = new Map<string, number>();
  const readStyle = (): void => {
    const computed = getComputedStyle(card);
    const theme = opts.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    style = resolveStyle((name) => computed.getPropertyValue(name), theme, parse, opts.style);
    const vars: Record<string, string> = {
      background: css(style.background), foreground: css(style.foreground), muted: css(style["muted-color"]),
      font: style["font-family"], "font-size": `${style["font-size"]}px`, "font-weight": `${style["font-weight"]}`,
      border: css(style["border-color"]), radius: `${style["border-radius"]}px`, height: `${style["plot-height"]}px`,
      "tooltip-background": css(style["tooltip-background"]), "tooltip-color": css(style["tooltip-color"]),
      "tooltip-border": css(style["tooltip-border-color"]), "tooltip-radius": `${style["tooltip-radius"]}px`,
      "tooltip-padding": `${style["tooltip-padding"]}px`, "tooltip-max-width": `${style["tooltip-max-width"]}px`,
      "tooltip-z": `${style["tooltip-z-index"]}`,
    };
    for (const [key, value] of Object.entries(vars)) card.style.setProperty(`--_v3d-${key}`, value);
    measure ??= document.createElement("canvas").getContext("2d")!;
    measure.font = `${style["font-weight"]} ${style["font-size"]}px ${style["font-family"]}`;
    widths.clear();
  };
  readStyle();

  const home = (): CameraState => ({ azimuth: style["camera-azimuth"], elevation: style["camera-elevation"], distance: 6.2 });
  const camera = new OrbitCamera(home());
  const labels = labelLayer(stage);
  const tip = tooltip(stage);

  let width = 0, height = 0, dpr = window.devicePixelRatio || 1;
  let paused = false, destroyed = false, draws = 0, losses = 0, skipped = 0, commitTime = 0;
  let reported = 0;
  let snapshot: PointRow[] | null = null;
  let domains: [number, number][] | null = null;
  let axes: AxesGeometry | null = null;
  let axesKey = "";
  let dataChanged = true;
  let pointer: [number, number] | null = null;
  let pointerMoved = false;
  let hovered = -1;
  let cursor = -1;
  const selected = new Set<number>();
  const queuedAt: number[] = [];
  const latencies: number[] = [];
  const recent: [number, number][] = [];
  const matrix = mat4(), view = mat4(), projection = mat4();
  const projected: Vec3 = [0, 0, 0];
  const scene: Scene = {
    width: 0, height: 0, matrix, background: style.background, lines: [], points: store,
    center: [0, 0, 0], scale: [1, 1, 1], palette: [], pointSize: 6, dim: 1, rings: [], ringWidth: 2,
  };

  const invalidate = (): void => {
    if (destroyed) return;
    item.dirty = true;
    request();
  };

  const seriesIndex = (series: number | string | undefined): number => {
    if (typeof series === "number") return Math.max(0, Math.floor(series)) % 12;
    if (series === undefined) return 0;
    let index = seriesNames.indexOf(series);
    if (index < 0) index = seriesNames.push(series) - 1;
    return index % 12;
  };

  const add = (row: PointRow): void => {
    const size = Number.isFinite(row.size) && row.size! >= 0 ? row.size! : 1;
    // A second row with a known ID is skipped on append; upsertData replaces.
    if (row.id !== undefined && store.slotOf(row.id) !== undefined) skipped++;
    else {
      // In a full ring the new row takes over a slot; its selection must not carry over.
      selected.delete(store.add(row.x, row.y, row.z, seriesIndex(row.series), size, row.id));
    }
  };

  const change = (slot: number, row: Partial<PointRow>): void => {
    const at = slot * 3;
    const pick = (value: number | undefined, old: number): number => (Number.isFinite(value) ? value! : old);
    store.set(
      slot, pick(row.x, store.values[at]!), pick(row.y, store.values[at + 1]!), pick(row.z, store.values[at + 2]!),
      row.series === undefined ? store.meta[slot * 2]! : seriesIndex(row.series), pick(row.size, store.sizes[slot]!),
    );
  };

  const apply = (entry: Queued): void => {
    if (entry.kind === "add") add(entry.row);
    else if (entry.kind === "upsert") {
      const slot = entry.row.id === undefined ? undefined : store.slotOf(entry.row.id);
      if (slot === undefined) add(entry.row);
      else change(slot, entry.row);
    } else if (entry.kind === "patch") {
      const slot = store.slotOf(entry.change.id);
      if (slot === undefined) skipped++;
      else change(slot, entry.change);
    } else if (entry.kind === "remove") {
      const slot = store.slotOf(entry.id);
      if (slot === undefined) skipped++;
      else {
        selected.delete(slot);
        if (hovered === slot) hovered = -1;
        store.remove(entry.id);
      }
    }
  };

  const commit = (): void => {
    if (!snapshot && !queue.size) return;
    const start = performance.now();
    let rows = 0;
    if (snapshot) {
      // Selection survives a new snapshot by ID.
      const keep = [...selected].map((s) => store.ids[s]).filter((id) => id !== undefined);
      store.clear();
      selected.clear();
      hovered = cursor = -1;
      domains = null;
      snapshot.forEach(add);
      rows += snapshot.length;
      snapshot = null;
      for (const id of keep) {
        const slot = store.slotOf(id);
        if (slot !== undefined) {
          selected.add(slot);
          store.setFlag(slot, SELECTED, true);
        }
      }
    }
    rows += queue.drain(apply);
    const now = performance.now();
    commitTime = now - start;
    for (const t of queuedAt.splice(0)) latencies.push(now - t);
    latencies.splice(0, Math.max(0, latencies.length - 200));
    dataChanged = true;
    item.dirty = true;
    events.emit("datacommit", { rows, total: store.alive });
    const total = queue.counters.dropped + queue.counters.aggregated;
    if (total > reported) {
      reported = total;
      events.emit("overflow", { ...queue.counters });
    }
    table?.refresh();
    table?.announce(`${store.alive} points`);
  };

  const point = (slot: number): PickedPoint => ({
    index: slot,
    id: store.ids[slot],
    x: store.values[slot * 3]!,
    y: store.values[slot * 3 + 1]!,
    z: store.values[slot * 3 + 2]!,
    series: seriesNames[store.meta[slot * 2]!] ?? String(store.meta[slot * 2]),
  });

  const screen = (slot: number): boolean =>
    project(
      projected, matrix,
      (store.positions[slot * 3]! - scene.center[0]) * scene.scale[0],
      (store.positions[slot * 3 + 1]! - scene.center[1]) * scene.scale[1],
      (store.positions[slot * 3 + 2]! - scene.center[2]) * scene.scale[2],
      width / dpr, height / dpr,
    );

  /** Nearest point under the pointer, front-most first. Linear in the number of points. */
  const pick = ([px, py]: [number, number]): number => {
    let best = -1, depth = Infinity;
    for (let s = 0; s < store.used; s++) {
      if (!(store.meta[s * 2 + 1]! & ALIVE) || !screen(s)) continue;
      const reach = (style["point-size"] * store.sizes[s]!) / 2 + 3;
      const dx = projected[0] - px, dy = projected[1] - py;
      if (dx * dx + dy * dy <= reach * reach && projected[2] < depth) {
        best = s;
        depth = projected[2];
      }
    }
    return best;
  };

  const setHover = (slot: number): void => {
    if (slot === hovered) return;
    if (hovered >= 0) store.setFlag(hovered, HOVERED, false);
    hovered = slot;
    if (slot >= 0) store.setFlag(slot, HOVERED, true);
    events.emit("hover", slot < 0 ? null : point(slot));
  };

  const applySelection = (slots: number[], notify = true): void => {
    for (const s of selected) store.setFlag(s, SELECTED, false);
    selected.clear();
    for (const s of slots) {
      selected.add(s);
      store.setFlag(s, SELECTED, true);
    }
    if (notify) {
      events.emit("select", slots.map(point));
      table?.announce(`${slots.length} points selected`);
    }
    invalidate();
  };

  const toggle = (slot: number, additive: boolean): void => {
    const next = new Set(additive ? selected : []);
    if (selected.has(slot) && (additive || selected.size === 1)) next.delete(slot);
    else next.add(slot);
    applySelection([...next]);
  };

  const describe = (p: PickedPoint): string[] => {
    const names = opts.labels ?? ["x", "y", "z"];
    const number = (v: number): string => String(Number(v.toPrecision(12)));
    return [...(p.id === undefined ? [] : [String(p.id)]), ...(seriesNames.length ? [p.series] : []),
      `${names[0]}: ${number(p.x)}`, `${names[1]}: ${number(p.y)}`, `${names[2]}: ${number(p.z)}`];
  };

  const layout = (): void => {
    if (dataChanged) {
      dataChanged = false;
      const bounds = store.bounds();
      domains = (["x", "y", "z"] as const).map((key, a) => {
        const fixed = opts.domain?.[key];
        if (fixed) return fixed;
        return bounds ? updateDomain(domains?.[a] ?? null, bounds[a]!, bounds[a + 3]!) : [0, 1];
      });
      axesKey = "";
    }
    for (let a = 0; a < 3; a++) {
      const [d0, d1] = domains![a]!;
      scene.center[a] = (d0 + d1) / 2 - store.origin[a]!;
      scene.scale[a] = 2 / (d1 - d0 || 1);
    }
    const { azimuth, elevation, distance } = camera.state;
    const aspect = width / height;
    // A narrow plot needs more distance to hold the box.
    const fit = aspect < 1 ? distance / aspect : distance;
    const rad = Math.PI / 180;
    perspective(projection, style["camera-fov"] * rad, aspect, 0.1, fit + 20);
    orbitView(view, azimuth * rad, elevation * rad, fit);
    multiply(matrix, projection, view);
  };

  const item: EngineItem = {
    element: stage,
    dirty: true,
    visible: true,
    update(dt) {
      if (!paused) commit();
      if (camera.moving) {
        if (reduced.matches) camera.set(camera.target, true);
        else camera.step(dt);
        item.dirty = true;
        return camera.moving;
      }
      return false;
    },
    draw() {
      if (!width || !height) return;
      layout();
      const rad = Math.PI / 180;
      const az = camera.state.azimuth * rad;
      const octant: [number, number, number] = [
        Math.sin(az) >= 0 ? 1 : -1, camera.state.elevation >= 0 ? 1 : -1, Math.cos(az) >= 0 ? 1 : -1,
      ];
      const key = `${octant}|${domains!.join(";")}`;
      if (key !== axesKey) {
        axesKey = key;
        const names = opts.labels ?? ["x", "y", "z"];
        axes = axesGeometry(
          [0, 1, 2].map((a) => ({ label: names[a]!, domain: domains![a]! })) as [AxisSpec, AxisSpec, AxisSpec],
          octant,
        );
      }
      if (pointer && pointerMoved) {
        pointerMoved = false;
        setHover(pick(pointer));
      }
      scene.width = width;
      scene.height = height;
      scene.background = style.background;
      scene.lines = [
        { data: axes!.grid, color: style["grid-color"], width: Math.round(style["grid-width"] * dpr) },
        { data: axes!.edges, color: style["axis-color"], width: Math.round(style["axis-width"] * dpr) },
      ];
      scene.palette = Array.from({ length: 12 }, (_, i) => style[`series-${i + 1}` as "series-1"]);
      scene.pointSize = style["point-size"] * dpr;
      scene.dim = selected.size ? style["dim-opacity"] : 1;
      scene.ringWidth = style["selection-ring-width"] * dpr;
      // Rings are one draw each, so only the first few hundred selected points get one.
      scene.rings = [...selected].slice(0, 256).map((slot) => ({ slot, color: style["selection-color"] }));
      if (hovered >= 0 && store.isAlive(hovered)) scene.rings.push({ slot: hovered, color: style["hover-color"] });
      renderer.render(scene);
      draws++;

      const size = { width: width / dpr, height: height / dpr };
      const texts: Label[] = [];
      for (const l of axes!.labels)
        if (project(projected, matrix, l.x, l.y, l.z, size.width, size.height))
          texts.push({ x: projected[0], y: projected[1], text: l.text, priority: l.priority });
      labels.show(placeLabels(texts, (text) => {
        let w = widths.get(text);
        if (w === undefined) widths.set(text, (w = measure.measureText(text).width));
        return w;
      }, Math.ceil(style["font-size"] * 1.25), size, dpr));

      if (pointer && hovered >= 0 && store.isAlive(hovered)) tip.show(describe(point(hovered)), pointer[0], pointer[1]);
      else tip.hide();
    },
    resize(w, h, ratio) {
      width = w;
      height = h;
      dpr = ratio;
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      // One backing pixel per device pixel, so the browser never resamples.
      canvas.style.width = `${w / ratio}px`;
      canvas.style.height = `${h / ratio}px`;
      item.dirty = true;
    },
    restyle() {
      readStyle();
      invalidate();
    },
    fail(error) {
      const e = error instanceof Error ? error : new Error(String(error));
      events.emit("error", e);
      console.error("[vanilla-3d]", e);
    },
  };

  const alive = (): number[] => {
    const out: number[] = [];
    for (let s = 0; s < store.used; s++) if (store.isAlive(s)) out.push(s);
    return out;
  };

  const table = opts.table === false ? null : a11y(card, {
    columns: ["ID", "Series", "x", "y", "z"],
    count: () => store.alive,
    rows: (from, to) => alive().slice(from, to).map((s) => {
      const p = point(s);
      return [p.id === undefined ? "" : String(p.id), p.series, String(p.x), String(p.y), String(p.z)];
    }),
  });

  const relabel = (): void => stage.setAttribute("aria-label", opts.ariaLabel ?? "3D scatter plot. Arrow keys orbit, plus and minus zoom, brackets step through points.");
  relabel();

  const releaseControls = controls(stage, camera, {
    changed: invalidate,
    hover(at) {
      pointer = at;
      pointerMoved = true;
      if (!at) setHover(-1);
      invalidate();
    },
    click(at, additive) {
      const slot = pick(at);
      events.emit("click", slot < 0 ? null : point(slot));
      if (slot >= 0) toggle(slot, additive);
      else if (!additive) applySelection([]);
    },
    step(direction) {
      const list = alive();
      if (!list.length) return;
      const at = list.indexOf(cursor);
      cursor = list[at < 0 ? 0 : (at + direction + list.length) % list.length]!;
      setHover(cursor);
      if (screen(cursor)) pointer = [projected[0], projected[1]];
      pointerMoved = false;
      table?.announce(describe(point(cursor)).join(", "));
      invalidate();
    },
    confirm() {
      if (cursor >= 0 && store.isAlive(cursor)) toggle(cursor, true);
    },
    escape() {
      pointer = null;
      setHover(-1);
      applySelection([]);
    },
    reset: () => handle.resetCamera(),
  });

  const unregister = register(item, [container, card]);

  /** Note arrival for rate and latency, and wake the loop. */
  const arrived = (rows: number): void => {
    const now = performance.now();
    recent.push([now, rows]);
    if (queuedAt.length < 200) queuedAt.push(now);
    while (recent.length && recent[0]![0] < now - 1000) recent.shift();
    if (!paused) request();
  };
  const enqueue = (kind: "add" | "upsert", input: PointInput): void => {
    if (destroyed) return;
    let n = 0;
    skipped += eachRow(input, (row) => {
      queue.push({ kind, row, count: 1 });
      n++;
    });
    arrived(n);
  };

  const handle: Scatter3DHandle = {
    setData(data) {
      if (destroyed) return;
      const rows: PointRow[] = [];
      skipped += eachRow(data, (row) => rows.push(row));
      queue.clear();
      snapshot = rows;
      arrived(rows.length);
    },
    appendData: (rows) => enqueue("add", rows),
    upsertData: (rows) => enqueue("upsert", rows),
    patchData(changes) {
      if (destroyed) return;
      for (const c of changes) queue.push({ kind: "patch", change: c });
      arrived(changes.length);
    },
    removeData(ids) {
      if (destroyed) return;
      for (const id of ids) queue.push({ kind: "remove", id });
      arrived(ids.length);
    },
    // Commits happen on a frame, so everything queued here shows together.
    applyBatch(ops) {
      for (const o of ops) {
        if (o.op === "append") handle.appendData(o.rows);
        else if (o.op === "upsert") handle.upsertData(o.rows);
        else if (o.op === "patch") handle.patchData(o.changes);
        else if (o.op === "remove") handle.removeData(o.ids);
      }
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      request();
    },
    flush() {
      if (destroyed) return;
      commit();
      request();
    },
    clear: () => handle.setData([]),
    update(patch) {
      Object.assign(opts, patch);
      if (patch.theme !== undefined || patch.style !== undefined) readStyle();
      relabel();
      dataChanged = true;
      if (patch.domain !== undefined) domains = null;
      invalidate();
    },
    select(target) {
      if (destroyed) return;
      const ids = target === null ? [] : typeof target === "object" ? target : [target];
      applySelection(ids.map((id) => store.slotOf(id)).filter((s) => s !== undefined), false);
    },
    on: (event, fn) => events.on(event, fn),
    setCamera(next) {
      camera.set(next, true);
      invalidate();
    },
    flyTo(next, ms = 600) {
      camera.set(next, reduced.matches, ms);
      invalidate();
      return new Promise((resolve) => {
        const check = (): void => {
          if (destroyed || !camera.moving) resolve();
          else requestAnimationFrame(check);
        };
        check();
      });
    },
    resetCamera() {
      camera.set(home());
      invalidate();
    },
    restyle: () => item.restyle(),
    resize() {
      const rect = stage.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      item.resize(Math.round(rect.width * ratio), Math.round(rect.height * ratio), ratio);
      request();
    },
    getDiagnostics() {
      const now = performance.now();
      const sorted = [...latencies].sort((a, b) => a - b);
      const at = (q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
      return {
        renderer: renderer.kind,
        points: store.alive,
        queueDepth: queue.size,
        droppedRows: queue.counters.dropped,
        aggregatedRows: queue.counters.aggregated,
        skippedRows: skipped,
        evictedRows: store.evicted,
        rowsPerSecond: recent.reduce((sum, [t, n]) => (t > now - 1000 ? sum + n : sum), 0),
        commitTimeMs: commitTime,
        latencyMs: { p50: at(0.5), p95: at(0.95) },
        draws,
        contextLosses: losses,
      };
    },
    exportPNG() {
      if (destroyed) return Promise.reject(new V3DError("destroyed", "the plot was destroyed"));
      // Draw and read in one task: an own context does not keep its buffer.
      item.draw();
      return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("canvas export failed"))), "image/png"),
      );
    },
    exportJSON() {
      return JSON.stringify({
        camera: camera.state,
        selected: [...selected].map((s) => store.ids[s] ?? null),
        data: alive().map((s) => point(s)),
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unregister();
      releaseControls();
      renderer.destroy();
      labels.destroy();
      tip.destroy();
      table?.destroy();
      queue.clear();
      store.clear();
      events.clear();
      card.remove();
    },
  };

  if (opts.data !== undefined) {
    handle.setData(opts.data);
    commit();
  }
  return handle;
}
