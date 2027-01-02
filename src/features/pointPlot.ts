import type { CameraState } from "../core/camera.ts";
import { Cloud, type PointArrays } from "../core/cloud.ts";
import { V3DError } from "../core/errors.ts";
import { Emitter } from "../core/events.ts";
import { Feed, type FeedStats } from "../core/feed.ts";
import { mat4, project, type Vec3 } from "../core/math.ts";
import type { Overflow } from "../core/queue.ts";
import { eachRow, type PointInput } from "../core/rows.ts";
import { ALIVE, HOVERED, PointStore, SELECTED, type PointRow, type RowId } from "../core/store.ts";
import { css, type Style } from "../core/theme.ts";
import { mountView, type ViewOptions } from "../core/view.ts";
import { a11y } from "../features/a11y.ts";
import { cartesian, type FixedDomains } from "../features/cartesian.ts";
import { controls } from "../features/controls.ts";
import { tooltip } from "../features/tooltip.ts";
import type { LineSet } from "../render/scene.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import type { Renderer, Scene } from "../render/scene.ts";
import { webglRenderer } from "../render/webgl2/renderer.ts";

export type { CameraState, PointArrays, PointInput, PointRow, RowId };

export interface PointPlotOptions extends ViewOptions {
  data?: PointInput;
  /** Axis titles. */
  labels?: [string, string, string];
  /** Fixed domains. An axis left out follows the data. */
  domain?: FixedDomains;
  live?: {
    /** `rolling` keeps the newest `maxPoints` rows in a ring. */
    mode?: "append" | "rolling";
    maxPoints?: number;
    /** Rows that may wait for the next frame. Defaults to `maxPoints`, else 100 000. */
    queueLimit?: number;
    overflow?: Overflow;
  };
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
  ariaLabel?: string;
  table?: boolean;
}

/** What makes scatter, bubble and line plots differ. */
export interface PointKind {
  ariaLabel: string;
  /** Skip rows that this plot cannot show. */
  accepts?(row: PointRow): boolean;
  /** Recompute sizes from the rows' values after a commit. */
  resize?(store: PointStore, style: Style): void;
  /** Data lines, in box coordinates. Called again only after data, domain or style changed. */
  lines?(store: PointStore, place: (slot: number, out: number[]) => void, style: Style, dpr: number): LineSet[];
  /** Background-coloured rim around points, in CSS pixels. */
  rim?(style: Style): number;
  /** Shows the raw value in tooltip and table under this name. */
  value?: string;
  /** This plot draws very large typed arrays. */
  arrays?: boolean;
}

export interface PickedPoint {
  /** Storage slot. Stable until the row is removed or evicted. */
  index: number;
  id: RowId | undefined;
  x: number;
  y: number;
  z: number;
  series: string;
  /** Only on plots that map a value, such as bubbles. */
  value?: number;
}

export interface PointPlotEvents {
  hover: PickedPoint | null;
  click: PickedPoint | null;
  select: PickedPoint[];
  datacommit: { rows: number; total: number };
  overflow: { dropped: number; aggregated: number };
  error: Error;
  streamstatus: "connecting" | "open" | "stale" | "reconnecting" | "closed";
  /** Sent once, before the listeners are dropped. */
  destroy: null;
}

export interface Diagnostics extends FeedStats {
  renderer: Renderer["kind"];
  points: number;
  skippedRows: number;
  evictedRows: number;
  draws: number;
  contextLosses: number;
}

export type Patch = Partial<Omit<PointRow, "id">> & { id: RowId };

export type BatchOp =
  | { op: "append" | "upsert"; rows: PointInput }
  | { op: "patch"; changes: readonly Patch[] }
  | { op: "remove"; ids: readonly RowId[] };

export interface ArrayPlotHandle extends PointPlotHandle {
  /**
   * Draw very large data from typed arrays, up to hundreds of millions of points. The arrays are
   * kept, not copied. While the camera moves a sample is drawn; the rest follows when it rests.
   */
  setArrays(arrays: PointArrays): void;
}

export interface PointPlotHandle {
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
  /** What happens to rows that arrive while the queue is full. */
  setOverflow(overflow: Overflow): void;
  /** Used by the sources of `./live` to raise `streamstatus` and `error`. */
  reportStream(status: PointPlotEvents["streamstatus"], error?: Error): void;
  update(patch: Partial<Omit<PointPlotOptions, "data" | "context" | "renderer" | "live">>): void;
  select(target: RowId | readonly RowId[] | null): void;
  on<K extends keyof PointPlotEvents>(event: K, fn: (payload: PointPlotEvents[K]) => void): () => void;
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

export function pointPlot(container: HTMLElement, options: PointPlotOptions, kind: PointKind): ArrayPlotHandle {
  const opts: PointPlotOptions = { ...options };
  const events = new Emitter<PointPlotEvents>();
  const live = options.live ?? {};
  const rolling = live.mode === "rolling" || (live.mode === undefined && live.maxPoints !== undefined);
  const maxPoints = rolling ? (live.maxPoints ?? 100_000) : undefined;
  const store = new PointStore(maxPoints);
  const seriesNames: string[] = [];

  const view = mountView(container, opts, [
    ...(opts.renderer === "canvas2d"
      ? []
      : [(c: HTMLCanvasElement, lost: () => void, restored: () => void) => webglRenderer(c, opts.context === "own", lost, restored)]),
    canvasRenderer,
  ]);
  const { stage, card, invalidate } = view;
  const feed = new Feed<Queued, PointRow>(live.queueLimit ?? maxPoints ?? 100_000, live.overflow, merge, invalidate);
  const frame = cartesian(view);
  const tip = tooltip(stage);

  let skipped = 0;
  let pointer: [number, number] | null = null;
  let pointerMoved = false;
  let hovered = -1;
  let cursor = -1;
  let lines: LineSet[] = [];
  let linesKey = "";
  /** The style that sizes and lines were built for; null after new data. */
  let built: Style | null = null;
  const selected = new Set<number>();
  let cloud: Cloud | null = null;
  let ring: HTMLSpanElement | null = null;
  const matrix = mat4();
  const projected: Vec3 = [0, 0, 0];
  const scene: Scene = {
    width: 0, height: 0, matrix, background: view.style.background, lines: [], points: store,
    center: [0, 0, 0], scale: [1, 1, 1], palette: [], pointSize: 6, dim: 1, rim: 0, rings: [], ringWidth: 2,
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
    if ((row.id !== undefined && store.slotOf(row.id) !== undefined) || kind.accepts?.(row) === false) skipped++;
    else {
      // In a full ring the new row takes over a slot; its selection must not carry over.
      const slot = store.add(row.x, row.y, row.z, seriesIndex(row.series), size, row.id);
      store.weights[slot] = row.value ?? NaN;
      selected.delete(slot);
    }
  };

  const change = (slot: number, row: Partial<PointRow>): void => {
    const at = slot * 3;
    if (row.value !== undefined && kind.accepts?.({ x: 0, y: 0, z: 0, value: row.value }) !== false) store.weights[slot] = row.value;
    const pick = (value: number | undefined, old: number): number => (Number.isFinite(value) ? value! : old);
    store.set(
      slot, pick(row.x, store.values[at]!), pick(row.y, store.values[at + 1]!), pick(row.z, store.values[at + 2]!),
      row.series === undefined ? store.meta[slot * 2]! : seriesIndex(row.series), pick(row.size, store.sizes[slot]!),
    );
  };

  const rowsOnly = (): void => {
    if (cloud) throw new V3DError("invalid-input", "this plot shows typed arrays. Call setArrays with the new arrays");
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

  /** A new snapshot. Selection survives it by ID. */
  const reset = (rows: PointRow[]): void => {
    cloud = null;
    const keep = [...selected].map((s) => store.ids[s]).filter((id) => id !== undefined);
    store.clear();
    selected.clear();
    hovered = cursor = -1;
    frame.changed(true);
    rows.forEach(add);
    for (const id of keep) {
      const slot = store.slotOf(id);
      if (slot !== undefined) {
        selected.add(slot);
        store.setFlag(slot, SELECTED, true);
      }
    }
  };

  const commit = (): void => {
    const done = feed.commit(reset, apply);
    if (!done) return;
    built = null;
    frame.changed();
    invalidate();
    events.emit("datacommit", { rows: done.rows, total: total() });
    if (done.overflow) events.emit("overflow", done.overflow);
    table?.refresh();
    table?.announce(`${total()} points`);
  };

  const total = (): number => cloud?.count ?? store.alive;

  const point = (slot: number): PickedPoint => cloud ? {
    index: slot,
    id: undefined,
    x: cloud.arrays.x[slot]!,
    y: cloud.arrays.y[slot]!,
    z: cloud.arrays.z[slot]!,
    series: seriesNames[cloud.arrays.series?.[slot] ?? 0] ?? String(cloud.arrays.series?.[slot] ?? 0),
  } : {
    index: slot,
    id: store.ids[slot],
    x: store.values[slot * 3]!,
    y: store.values[slot * 3 + 1]!,
    z: store.values[slot * 3 + 2]!,
    series: seriesNames[store.meta[slot * 2]!] ?? String(store.meta[slot * 2]),
    ...(kind.value ? { value: store.weights[slot]! } : {}),
  };

  const coordinate = (slot: number, axis: number): number =>
    cloud
      ? (axis === 0 ? cloud.arrays.x : axis === 1 ? cloud.arrays.y : cloud.arrays.z)[slot]!
      : store.positions[slot * 3 + axis]!;

  const screen = (slot: number): boolean =>
    project(
      projected, matrix,
      (coordinate(slot, 0) - scene.center[0]) * scene.scale[0],
      (coordinate(slot, 1) - scene.center[1]) * scene.scale[1],
      (coordinate(slot, 2) - scene.center[2]) * scene.scale[2],
      view.width / view.dpr, view.height / view.dpr,
    );

  /** Nearest point under the pointer, front-most first. Linear in the number of points. */
  const pick = ([px, py]: [number, number]): number => {
    let best = -1, depth = Infinity;
    const test = (s: number, reach: number): void => {
      if (!screen(s)) return;
      const dx = projected[0] - px, dy = projected[1] - py;
      if (dx * dx + dy * dy <= reach * reach && projected[2] < depth) {
        best = s;
        depth = projected[2];
      }
    };
    if (cloud) {
      const reach = view.style["cloud-point-size"] / 2 + 3;
      cloud.sample((row) => test(row, reach));
    } else
      for (let s = 0; s < store.used; s++)
        if (store.meta[s * 2 + 1]! & ALIVE) test(s, (view.style["point-size"] * store.sizes[s]!) / 2 + 3);
    return best;
  };

  const setHover = (slot: number): void => {
    if (slot === hovered) return;
    if (!cloud && hovered >= 0) store.setFlag(hovered, HOVERED, false);
    hovered = slot;
    if (!cloud && slot >= 0) store.setFlag(slot, HOVERED, true);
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
      `${names[0]}: ${number(p.x)}`, `${names[1]}: ${number(p.y)}`, `${names[2]}: ${number(p.z)}`, ...(kind.value ? [`${kind.value}: ${number(p.value!)}`] : [])];
  };

  const draw = (): void => {
    const { style, dpr } = view;
    if (built !== style) {
      built = style;
      linesKey = "";
      kind.resize?.(store, style);
    }
    const domains = frame.domains(() => (cloud ? cloud.bounds : store.bounds()), opts.domain);
    for (let a = 0; a < 3; a++) {
      const [d0, d1] = domains[a]!;
      scene.center[a] = (d0 + d1) / 2 - (cloud ? 0 : store.origin[a]!);
      scene.scale[a] = 2 / (d1 - d0 || 1);
    }
    view.updateMatrix(matrix);
    scene.lines = frame.lines(opts.labels ?? ["x", "y", "z"]);
    if (kind.lines) {
      const next = `${scene.center};${scene.scale};${dpr}`;
      if (next !== linesKey) {
        linesKey = next;
        lines = kind.lines(store, (slot, out) => {
          for (let a = 0; a < 3; a++) out.push((store.positions[slot * 3 + a]! - scene.center[a]!) * scene.scale[a]!);
        }, style, dpr);
      }
      scene.lines.push(...lines);
    }
    if (pointer && pointerMoved) {
      pointerMoved = false;
      setHover(pick(pointer));
    }
    scene.width = view.width;
    scene.height = view.height;
    scene.background = style.background;
    scene.look = style;
    scene.palette = Array.from({ length: 12 }, (_, i) => style[`series-${i + 1}` as "series-1"]);
    scene.pointSize = style["point-size"] * dpr;
    scene.dim = selected.size ? style["dim-opacity"] : 1;
    scene.rim = (kind.rim?.(style) ?? 0) * dpr;
    scene.ringWidth = style["selection-ring-width"] * dpr;
    scene.points = cloud ? undefined : store;
    scene.cloud = cloud
      ? {
        data: cloud,
        size: style["cloud-point-size"] * dpr,
        fog: style["cloud-fog"],
        shade: style["cloud-depth-shade"],
        ramp: cloud.arrays.series || style["cloud-color"] === "series"
          ? null
          : [style["colormap-low"], style["colormap-mid"], style["colormap-high"]],
      }
      : undefined;
    // Rings are one draw each, so only the first few hundred selected points get one.
    scene.rings = [...selected].slice(0, 256).map((slot) => ({ slot, color: style["selection-color"] }));
    if (hovered >= 0 && shows(hovered)) scene.rings.push({ slot: hovered, color: style["hover-color"] });
    view.renderer.render(scene);
    frame.drawLabels(matrix);
    mark();
    if (pointer && hovered >= 0 && shows(hovered)) tip.show(describe(point(hovered)), pointer[0], pointer[1]);
    else tip.hide();
    if (cloud?.busy) view.invalidate();
  };

  const shows = (slot: number): boolean => (cloud ? slot < cloud.count : store.isAlive(slot));

  const mark = (): void => {
    const seen = cloud !== null && hovered >= 0 && shows(hovered) && screen(hovered);
    if (!seen) {
      if (ring) ring.hidden = true;
      return;
    }
    if (!ring) {
      ring = document.createElement("span");
      ring.className = "v3d-marker";
      stage.append(ring);
    }
    ring.hidden = false;
    ring.style.transform = `translate(${projected[0]}px, ${projected[1]}px)`;
    ring.style.borderColor = css(view.style["hover-color"]);
  };

  const slots = (from: number, to: number): number[] =>
    cloud
      ? Array.from({ length: Math.max(0, Math.min(to, cloud.count) - from) }, (_, i) => from + i)
      : alive().slice(from, to);

  const alive = (): number[] => {
    const out: number[] = [];
    for (let s = 0; s < store.used; s++) if (store.isAlive(s)) out.push(s);
    return out;
  };

  const table = opts.table === false ? null : a11y(card, {
    columns: ["ID", "Series", "x", "y", "z", ...(kind.value ? [kind.value] : [])],
    count: total,
    rows: (from, to) => slots(from, to).map((s) => {
      const p = point(s);
      return [p.id === undefined ? "" : String(p.id), p.series, String(p.x), String(p.y), String(p.z), ...(kind.value ? [String(p.value)] : [])];
    }),
  });

  const relabel = (): void => stage.setAttribute("aria-label", opts.ariaLabel ?? `${kind.ariaLabel}. Arrow keys orbit, plus and minus zoom, brackets step through points.`);
  relabel();

  const releaseControls = controls(stage, view.camera, {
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
      if (cloud) return;
      if (slot >= 0) toggle(slot, additive);
      else if (!additive) applySelection([]);
    },
    step(direction) {
      if (cloud) {
        if (!cloud.count) return;
        cursor = cursor < 0 ? 0 : (cursor + direction + cloud.count) % cloud.count;
      } else {
        const list = alive();
        if (!list.length) return;
        const at = list.indexOf(cursor);
        cursor = list[at < 0 ? 0 : (at + direction + list.length) % list.length]!;
      }
      setHover(cursor);
      if (screen(cursor)) pointer = [projected[0], projected[1]];
      pointerMoved = false;
      table?.announce(describe(point(cursor)).join(", "));
      invalidate();
    },
    confirm() {
      if (!cloud && cursor >= 0 && store.isAlive(cursor)) toggle(cursor, true);
    },
    escape() {
      pointer = null;
      setHover(-1);
      applySelection([]);
    },
    reset: () => handle.resetCamera(),
  });

  view.start({
    update() {
      if (!feed.paused) commit();
    },
    draw,
    fail: (error) => events.emit("error", error),
  });

  const enqueue = (kind: "add" | "upsert", input: PointInput): void => {
    if (view.destroyed) return;
    rowsOnly();
    let n = 0;
    skipped += eachRow(input, (row) => {
      feed.push({ kind, row, count: 1 });
      n++;
    });
    feed.arrived(n);
  };

  const handle: ArrayPlotHandle = {
    setArrays(arrays) {
      if (view.destroyed) return;
      if (!kind.arrays) throw new V3DError("invalid-input", `${kind.ariaLabel} does not draw typed arrays`);
      const next = new Cloud(arrays);
      feed.clear();
      store.clear();
      selected.clear();
      hovered = cursor = -1;
      cloud = next;
      built = null;
      frame.changed(true);
      invalidate();
      events.emit("datacommit", { rows: next.count, total: next.count });
      table?.refresh();
      table?.announce(`${next.count} points`);
    },
    setData(data) {
      if (view.destroyed) return;
      const rows: PointRow[] = [];
      skipped += eachRow(data, (row) => rows.push(row));
      feed.replace(rows);
    },
    appendData: (rows) => enqueue("add", rows),
    upsertData: (rows) => enqueue("upsert", rows),
    patchData(changes) {
      if (view.destroyed) return;
      rowsOnly();
      for (const c of changes) feed.push({ kind: "patch", change: c });
      feed.arrived(changes.length);
    },
    removeData(ids) {
      if (view.destroyed) return;
      rowsOnly();
      for (const id of ids) feed.push({ kind: "remove", id });
      feed.arrived(ids.length);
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
      feed.paused = true;
    },
    resume() {
      feed.paused = false;
      invalidate();
    },
    flush() {
      if (view.destroyed) return;
      commit();
    },
    clear: () => handle.setData([]),
    setOverflow: (overflow) => feed.setOverflow(overflow),
    reportStream(status, error) {
      if (view.destroyed) return;
      if (error) events.emit("error", error);
      else events.emit("streamstatus", status);
    },
    update(patch) {
      Object.assign(opts, patch);
      if (patch.theme !== undefined || patch.style !== undefined) view.readStyle();
      relabel();
      frame.changed(patch.domain !== undefined);
      invalidate();
    },
    select(target) {
      if (view.destroyed) return;
      const ids = target === null ? [] : typeof target === "object" ? target : [target];
      applySelection(ids.map((id) => store.slotOf(id)).filter((s) => s !== undefined), false);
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
      points: total(),
      skippedRows: skipped,
      evictedRows: store.evicted,
      draws: view.draws,
      contextLosses: view.contextLosses,
    }),
    exportPNG: view.exportPNG,
    exportJSON() {
      return JSON.stringify({
        camera: view.camera.state,
        selected: [...selected].map((s) => store.ids[s] ?? null),
        data: cloud ? [] : alive().map((s) => point(s)),
      });
    },
    destroy() {
      if (view.destroyed) return;
      releaseControls();
      view.destroy();
      events.emit("destroy", null);
      frame.destroy();
      tip.destroy();
      table?.destroy();
      feed.clear();
      store.clear();
      cloud = null;
      events.clear();
    },
  };

  if (opts.data !== undefined) {
    handle.setData(opts.data);
    commit();
  }
  return handle;
}
