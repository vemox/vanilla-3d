/**
 * The behaviour of a plot whose items have string keys: queue and commit, hover,
 * selection, keyboard, tooltip, table and the common handle methods.
 */
import type { CameraState } from "../core/camera.ts";
import { Emitter } from "../core/events.ts";
import { Feed, type FeedStats } from "../core/feed.ts";
import { project, type Mat4, type Vec3 } from "../core/math.ts";
import type { Overflow } from "../core/queue.ts";
import { mountView, type RendererFactory, type View, type ViewOptions } from "../core/view.ts";
import type { Renderer } from "../render/scene.ts";
import { a11y } from "./a11y.ts";
import { cartesian, type Cartesian } from "./cartesian.ts";
import { controls } from "./controls.ts";
import { tooltip } from "./tooltip.ts";

export interface ShellEvents<P> {
  hover: P | null;
  click: P | null;
  select: P[];
  datacommit: { rows: number; total: number };
  overflow: { dropped: number; aggregated: number };
  error: Error;
  streamstatus: "connecting" | "open" | "stale" | "reconnecting" | "closed";
  destroy: null;
}

export interface ShellDiagnostics extends FeedStats {
  renderer: Renderer["kind"];
  skippedRows: number;
  draws: number;
  contextLosses: number;
}

/** Handle methods that every shell plot has. */
export interface ShellHandle<P> {
  pause(): void;
  resume(): void;
  flush(): void;
  setOverflow(overflow: Overflow): void;
  reportStream(status: ShellEvents<P>["streamstatus"], error?: Error): void;
  select(target: string | readonly string[] | null): void;
  on<K extends keyof ShellEvents<P>>(event: K, fn: (payload: ShellEvents<P>[K]) => void): () => void;
  setCamera(camera: Partial<CameraState>): void;
  flyTo(camera: Partial<CameraState>, ms?: number): Promise<void>;
  resetCamera(): void;
  restyle(): void;
  resize(): void;
  exportPNG(): Promise<Blob>;
  exportJSON(): string;
  destroy(): void;
}

export interface ShellOptions extends ViewOptions {
  live?: { queueLimit?: number; overflow?: Overflow };
  ariaLabel?: string;
  table?: boolean;
}

export interface ShellParts<E, S, P> {
  /** As in "3D bar chart", and the plural of one item. */
  name: string;
  items: string;
  columns: string[];
  count(): number;
  keyAt(index: number): string;
  has(key: string): boolean;
  picked(key: string): P;
  describe(item: P): string[];
  row(index: number): string[];
  /** Front-most item under a point in CSS pixels, or "". */
  pick(point: [number, number]): string;
  /** Where the tooltip goes for keyboard use, in box coordinates. */
  anchor(key: string): Vec3;
  /** Start of a commit, before anything changes. */
  begin?(): void;
  reset(rows: S[]): void;
  apply(entry: E): void;
  /** After a commit: rebuild what depends on the data. */
  committed(): void;
  /** Hover or selection changed for this key. */
  mark(key: string): void;
  /** Compute domains, geometry and the matrix for this frame. */
  prepare(): void;
  render(): void;
  animating?(): boolean;
  exported(): unknown;
  dispose(): void;
}

export interface Shell<E, S, P> extends ShellHandle<P> {
  readonly view: View;
  readonly frame: Cartesian;
  readonly events: Emitter<ShellEvents<P>>;
  readonly selected: ReadonlySet<string>;
  readonly hovered: string;
  readonly skipped: number;
  skip(rows: number): void;
  replace(rows: S[]): void;
  push(entries: readonly E[]): void;
  stats(): ShellDiagnostics;
  start(matrix: Mat4, parts: ShellParts<E, S, P>): void;
}

export function shell<E, S, P>(container: HTMLElement, options: ShellOptions, factories: readonly RendererFactory[]): Shell<E, S, P> {
  const events = new Emitter<ShellEvents<P>>();
  const view = mountView(container, options, factories);
  const { stage, card, invalidate } = view;
  const feed = new Feed<E, S>(options.live?.queueLimit ?? 100_000, options.live?.overflow, () => null, invalidate);
  const frame = cartesian(view);
  const tip = tooltip(stage);
  const selected = new Set<string>();
  let hovered = "";
  let cursor = -1;
  let pointer: [number, number] | null = null;
  let pointerMoved = false;
  let skipped = 0;
  let parts: ShellParts<E, S, P>;
  let table: ReturnType<typeof a11y> | null = null;
  let releaseControls = (): void => {};

  const commit = (): void => {
    let begun = false;
    const begin = (): void => {
      if (!begun) parts.begin?.();
      begun = true;
    };
    const done = feed.commit(
      (rows) => {
        begin();
        parts.reset(rows);
      },
      (entry) => {
        begin();
        parts.apply(entry);
      },
    );
    if (!done) return;
    for (const key of selected) if (!parts.has(key)) selected.delete(key);
    if (hovered && !parts.has(hovered)) hovered = "";
    parts.committed();
    invalidate();
    events.emit("datacommit", { rows: done.rows, total: parts.count() });
    if (done.overflow) events.emit("overflow", done.overflow);
    table?.refresh();
    table?.announce(`${parts.count()} ${parts.items}`);
  };

  const setHover = (key: string): void => {
    if (key === hovered) return;
    const old = hovered;
    hovered = key;
    parts.mark(old);
    parts.mark(key);
    events.emit("hover", key ? parts.picked(key) : null);
  };

  const applySelection = (next: readonly string[], notify: boolean): void => {
    const changed = new Set([...selected, ...next]);
    selected.clear();
    for (const key of next) if (parts.has(key)) selected.add(key);
    changed.forEach((key) => parts.mark(key));
    if (notify) {
      events.emit("select", [...selected].map((key) => parts.picked(key)));
      table?.announce(`${selected.size} ${parts.items} selected`);
    }
    invalidate();
  };
  const toggle = (key: string, additive: boolean): void => {
    const next = new Set(additive ? selected : []);
    if (selected.has(key) && (additive || selected.size === 1)) next.delete(key);
    else next.add(key);
    applySelection([...next], true);
  };

  const api: Shell<E, S, P> = {
    view,
    frame,
    events,
    selected,
    get hovered() {
      return hovered;
    },
    get skipped() {
      return skipped;
    },
    skip(rows) {
      skipped += rows;
    },
    replace(rows) {
      feed.replace(rows);
    },
    push(entries) {
      for (const entry of entries) feed.push(entry);
      feed.arrived(entries.length);
    },
    stats: () => ({
      ...feed.stats(),
      renderer: view.renderer.kind,
      skippedRows: skipped,
      draws: view.draws,
      contextLosses: view.contextLosses,
    }),
    start(matrix, given) {
      parts = given;
      stage.setAttribute("aria-label", options.ariaLabel ?? `${parts.name}. Arrow keys orbit, plus and minus zoom, brackets step through ${parts.items}.`);
      if (options.table !== false)
        table = a11y(card, {
          columns: parts.columns,
          count: () => parts.count(),
          rows: (from, to) => Array.from({ length: Math.max(0, Math.min(to, parts.count()) - from) }, (_, i) => parts.row(from + i)),
        });
      releaseControls = controls(stage, view.camera, {
        changed: invalidate,
        hover(at) {
          pointer = at;
          pointerMoved = true;
          if (!at) setHover("");
          invalidate();
        },
        click(at, additive) {
          const key = parts.pick(at);
          events.emit("click", key ? parts.picked(key) : null);
          if (key) toggle(key, additive);
          else if (!additive) applySelection([], true);
        },
        step(direction) {
          const count = parts.count();
          if (!count) return;
          cursor = cursor < 0 ? 0 : (cursor + direction + count) % count;
          const key = parts.keyAt(cursor);
          setHover(key);
          const p: Vec3 = [0, 0, 0];
          if (project(p, matrix, ...parts.anchor(key), view.width / view.dpr, view.height / view.dpr)) pointer = [p[0], p[1]];
          pointerMoved = false;
          table?.announce(parts.describe(parts.picked(key)).join(", "));
          invalidate();
        },
        confirm() {
          if (cursor >= 0 && cursor < parts.count()) toggle(parts.keyAt(cursor), true);
        },
        escape() {
          pointer = null;
          setHover("");
          applySelection([], true);
        },
        reset: () => view.resetCamera(),
      });
      view.start({
        update() {
          if (!feed.paused) commit();
          return parts.animating?.() ?? false;
        },
        draw() {
          parts.prepare();
          if (pointer && pointerMoved) {
            pointerMoved = false;
            setHover(parts.pick(pointer));
          }
          parts.render();
          if (pointer && hovered) tip.show(parts.describe(parts.picked(hovered)), pointer[0], pointer[1]);
          else tip.hide();
        },
        fail: (error) => events.emit("error", error),
      });
    },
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
    select(target) {
      if (view.destroyed) return;
      applySelection(target === null ? [] : typeof target === "string" ? [target] : target, false);
    },
    on: (event, fn) => events.on(event, fn),
    setCamera: view.setCamera,
    flyTo: view.flyTo,
    resetCamera: view.resetCamera,
    restyle: view.restyle,
    resize: view.resize,
    exportPNG: view.exportPNG,
    exportJSON: () => JSON.stringify({ camera: view.camera.state, selected: [...selected], data: parts.exported() }),
    destroy() {
      if (view.destroyed) return;
      releaseControls();
      parts.dispose();
      view.destroy();
      events.emit("destroy", null);
      frame.destroy();
      tip.destroy();
      table?.destroy();
      feed.clear();
      events.clear();
    },
  };
  return api;
}

/** The handle methods of a shell, for spreading into a plot's handle. */
export function commonHandle<E, S, P>(s: Shell<E, S, P>): ShellHandle<P> {
  const { pause, resume, flush, setOverflow, reportStream, select, on, setCamera, flyTo, resetCamera, restyle, resize, exportPNG, exportJSON, destroy } = s;
  return { pause, resume, flush, setOverflow, reportStream, select, on, setCamera, flyTo, resetCamera, restyle, resize, exportPNG, exportJSON, destroy };
}
