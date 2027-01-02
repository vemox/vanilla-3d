import type { CameraState } from "../core/camera.ts";
import { V3DError } from "../core/errors.ts";
import { mat4, rayBox, screenRay } from "../core/math.ts";
import type { Style } from "../core/theme.ts";
import { commonHandle, shell, type ShellDiagnostics, type ShellEvents, type ShellHandle, type ShellOptions } from "../features/shell.ts";
import { barSpans, type Bar, type BarMode } from "../geometry/bars.ts";
import { BOX_HOVERED, BOX_SELECTED, BOX_STRIDE, boxLayer, type BoxState } from "../render/boxes.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import type { Scene } from "../render/scene.ts";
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

export interface Bar3DOptions extends ShellOptions {
  data?: readonly BarRow[];
  mode?: BarMode;
  /** Axis titles: x, value, z. */
  labels?: [string, string, string];
  /** Fixed value domain. */
  domain?: [number, number];
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
}

export interface PickedBar {
  /** `x`, `z` and series as one string; the argument of `select`. */
  key: string;
  x: string;
  z: string;
  series: string;
  value: number;
}

export interface Bar3DOptions extends ShellOptions {
  data?: readonly BarRow[];
  mode?: BarMode;
  /** Axis titles: x, value, z. */
  labels?: [string, string, string];
  /** Fixed value domain. */
  domain?: [number, number];
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
}

export type Bar3DEvents = ShellEvents<PickedBar>;

export interface Bar3DDiagnostics extends ShellDiagnostics {
  bars: number;
}

export interface Bar3DHandle extends ShellHandle<PickedBar> {
  setData(data: readonly BarRow[]): void;
  /** Add bars; a bar with the same x, z and series is replaced. */
  appendData(rows: BarRow | readonly BarRow[]): void;
  removeData(keys: readonly BarKey[]): void;
  clear(): void;
  update(patch: Partial<Pick<Bar3DOptions, "mode" | "labels" | "domain" | "theme" | "style" | "ariaLabel">>): void;
  getDiagnostics(): Bar3DDiagnostics;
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
  const bars = new Map<string, Entry>();
  const base = shell<Queued, BarRow, PickedBar>(container, opts, [
    ...(opts.renderer === "canvas2d"
      ? []
      : [(c: HTMLCanvasElement, lost: () => void, restored: () => void) => webglRenderer(c, opts.context === "own", lost, restored)]),
    canvasRenderer,
  ]);
  const { view, frame, selected } = base;
  const { invalidate } = view;

  const state: BoxState = {
    data: new Float32Array(0), count: 0, version: 0, progress: 1, ambient: 0.55, dim: 1,
    hover: view.style["hover-color"], selection: view.style["selection-color"],
  };
  const layer = boxLayer(state);
  const matrix = mat4();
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
      const flags = (selected.has(key) ? BOX_SELECTED : 0) | (base.hovered === key ? BOX_HOVERED : 0);
      state.data.set([s.x0, s.z0, s.x1, s.z1, at(from[0]), at(from[1]), at(s.from), at(s.to), categories.series.indexOf(bars.get(key)!.series) % 12, flags], i * BOX_STRIDE);
      return [s.x0, Math.min(at(s.from), at(s.to)), s.z0, s.x1, Math.max(at(s.from), at(s.to)), s.z1];
    });
    state.count = keys.length;
    state.version++;
  };

  const flag = (key: string): void => {
    const i = keys.indexOf(key);
    if (i < 0) return;
    state.data[i * BOX_STRIDE + 9] = (selected.has(key) ? BOX_SELECTED : 0) | (base.hovered === key ? BOX_HOVERED : 0);
    state.version++;
  };

  const apply = (entry: Queued): void => {
    if (entry.kind === "set") {
      const { row } = entry;
      bars.set(keyOf(row), { x: String(row.x), z: String(row.z), series: String(row.series ?? ""), value: row.value });
    } else if (!bars.delete(entry.key)) base.skip(1);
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
    const ray = screenRay(matrix, px, py, view.width / view.dpr, view.height / view.dpr);
    if (!ray) return "";
    let best = "", nearest = Infinity;
    boxes.forEach((box, i) => {
      if (box[4]! - box[1]! < 1e-6) return;
      const t = rayBox(ray.origin, ray.direction, box);
      if (t < nearest) [best, nearest] = [keys[i]!, t];
    });
    return best;
  };

  const prepare = (): void => {
    const { style } = view;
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
  };

  const render = (): void => {
    const { style, dpr } = view;
    const names = opts.labels ?? ["x", opts.mode === "percent" ? "%" : "value", "z"];
    scene.lines = frame.lines(names, [categories.x, undefined, categories.z]);
    scene.width = view.width;
    scene.height = view.height;
    scene.background = style.background;
    scene.look = style;
    scene.palette = Array.from({ length: 12 }, (_, i) => style[`series-${i + 1}` as "series-1"]);
    state.progress = progressNow();
    state.ambient = style.ambient;
    state.dim = selected.size ? style["dim-opacity"] : 1;
    state.hover = style["hover-color"];
    state.selection = style["selection-color"];
    scene.ringWidth = style["selection-ring-width"] * dpr;
    view.renderer.render(scene);
    frame.drawLabels(matrix);
  };

  base.start(matrix, {
    name: "3D bar chart",
    items: "bars",
    columns: ["x", "z", "Series", "Value"],
    count: () => bars.size,
    keyAt: (i) => keys[i]!,
    has: (key) => bars.has(key),
    picked,
    describe,
    row: (i) => {
      const e = bars.get(keys[i]!)!;
      return [e.x, e.z, e.series, String(e.value)];
    },
    pick,
    anchor: (key) => {
      const box = boxes[keys.indexOf(key)]!;
      return [(box[0]! + box[3]!) / 2, box[4]!, (box[2]! + box[5]!) / 2];
    },
    begin: () => {
      previous = snapshotHeights();
    },
    reset: (rows) => {
      bars.clear();
      rows.forEach((row) => apply({ kind: "set", row }));
    },
    apply,
    committed: () => {
      relayout();
      started = performance.now();
    },
    mark: flag,
    prepare,
    render,
    animating: () => {
      // One more frame after the end draws the final heights.
      if (!started) return false;
      if (progressNow() >= 1) {
        started = 0;
        invalidate();
        return false;
      }
      return true;
    },
    exported: () => [...bars.values()],
    dispose: () => {
      layer.destroy();
      bars.clear();
    },
  });

  const accept = (input: BarRow | readonly BarRow[]): BarRow[] => {
    const rows = (Array.isArray(input) ? input : [input]) as BarRow[];
    const good = rows.filter(valid);
    base.skip(rows.length - good.length);
    return good;
  };

  const handle: Bar3DHandle = {
    ...commonHandle(base),
    setData(data) {
      if (view.destroyed) return;
      if (!Array.isArray(data)) throw new V3DError("invalid-input", "setData needs an array of rows");
      const rows = accept(data);
      base.skip(rows.length - new Set(rows.map(keyOf)).size);
      base.replace(rows);
    },
    appendData(input) {
      if (view.destroyed) return;
      base.push(accept(input).map((row): Queued => ({ kind: "set", row })));
    },
    removeData(remove) {
      if (view.destroyed) return;
      base.push(remove.map((key): Queued => ({ kind: "remove", key: keyOf(key) })));
    },
    clear: () => handle.setData([]),
    update(patch) {
      const before = snapshotHeights();
      Object.assign(opts, patch);
      if (patch.theme !== undefined || patch.style !== undefined) view.readStyle();
      previous = before;
      relayout();
      frame.changed(true);
      started = performance.now();
      invalidate();
    },
    getDiagnostics: () => ({ ...base.stats(), bars: bars.size }),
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
