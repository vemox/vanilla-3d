import type { CameraState } from "../core/camera.ts";
import { V3DError } from "../core/errors.ts";
import { mat4, project, type Vec3 } from "../core/math.ts";
import { HOVERED, PointStore, SELECTED } from "../core/store.ts";
import type { FixedDomains } from "../features/cartesian.ts";
import { commonHandle, shell, type ShellDiagnostics, type ShellEvents, type ShellHandle, type ShellOptions } from "../features/shell.ts";
import { placeLabels, type Label } from "../features/labels.ts";
import { textLayer, type TextBox } from "../features/textLayer.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import type { Scene } from "../render/scene.ts";
import { webglRenderer } from "../render/webgl2/renderer.ts";

export type { CameraState };

export interface TextRow {
  x: number;
  y: number;
  z: number;
  text: string;
  id?: string | number;
  series?: number;
  priority?: number;
}

export type TextPatch = Partial<Omit<TextRow, "id">> & { id: string | number };

export type TextBatchOp =
  | { op: "append" | "upsert"; rows: TextRow | readonly TextRow[] }
  | { op: "patch"; changes: readonly TextPatch[] }
  | { op: "remove"; ids: readonly (string | number)[] };

export interface PickedText extends TextRow {
  key: string;
}

export interface Text3DOptions extends ShellOptions {
  data?: readonly TextRow[];
  labels?: [string, string, string];
  domain?: FixedDomains;
  marker?: boolean;
  live?: NonNullable<ShellOptions["live"]> & { maxPoints?: number };
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
}

export type Text3DEvents = ShellEvents<PickedText>;

export interface Text3DDiagnostics extends ShellDiagnostics {
  texts: number;
  shownTexts: number;
  evictedRows: number;
}

export interface Text3DHandle extends ShellHandle<PickedText> {
  setData(data: readonly TextRow[]): void;
  appendData(rows: TextRow | readonly TextRow[]): void;
  upsertData(rows: TextRow | readonly TextRow[]): void;
  patchData(changes: readonly TextPatch[]): void;
  removeData(ids: readonly (string | number)[]): void;
  applyBatch(ops: readonly TextBatchOp[]): void;
  clear(): void;
  update(patch: Partial<Pick<Text3DOptions, "labels" | "domain" | "marker" | "theme" | "style" | "ariaLabel">>): void;
  getDiagnostics(): Text3DDiagnostics;
}

type Queued =
  | { kind: "add" | "upsert"; row: TextRow }
  | { kind: "patch"; change: TextPatch }
  | { kind: "remove"; key: string };

const anonymous = "\u0000";

const valid = (row: TextRow): boolean =>
  typeof row === "object" && row !== null && Number.isFinite(row.x) && Number.isFinite(row.y) && Number.isFinite(row.z) && typeof row.text === "string";

export function text3D(container: HTMLElement, options: Text3DOptions = {}): Text3DHandle {
  const opts: Text3DOptions = { ...options };
  const maxPoints = opts.live?.maxPoints;
  const rows = new Map<string, TextRow>();
  const base = shell<Queued, TextRow, PickedText>(container, opts, [
    ...(opts.renderer === "canvas2d"
      ? []
      : [(c: HTMLCanvasElement, lost: () => void, restored: () => void) => webglRenderer(c, opts.context === "own", lost, restored)]),
    canvasRenderer,
  ]);
  const { view, frame, selected } = base;
  const texts = textLayer(view.stage);
  const matrix = mat4();
  const points = new PointStore();
  const slots = new Map<string, number>();
  const scene: Scene = {
    width: 0, height: 0, matrix, background: view.style.background, lines: [], points,
    center: [0, 0, 0], scale: [1, 1, 1], palette: [], pointSize: 0, dim: 1, rim: 0, rings: [], ringWidth: 2,
  };

  let keys: string[] = [];
  let boxes: (TextBox & { key: string })[] = [];
  let added = 0;
  let evicted = 0;

  const series = (row: TextRow): number => (Number.isFinite(row.series) ? Math.max(0, Math.floor(row.series!)) % 12 : 0);

  const put = (key: string, row: TextRow): void => {
    rows.set(key, row);
    const slot = slots.get(key);
    if (slot === undefined) slots.set(key, points.add(row.x, row.y, row.z, series(row), 1, key));
    else points.set(slot, row.x, row.y, row.z, series(row), 1);
  };

  const drop = (key: string): void => {
    rows.delete(key);
    slots.delete(key);
    points.remove(key);
  };

  const apply = (entry: Queued): void => {
    if (entry.kind === "remove") {
      if (rows.has(entry.key)) drop(entry.key);
      else base.skip(1);
      return;
    }
    if (entry.kind === "patch") {
      const key = String(entry.change.id);
      const old = rows.get(key);
      const next = old && { ...old, ...entry.change };
      if (next && valid(next)) put(key, next);
      else base.skip(1);
      return;
    }
    const { row } = entry;
    const key = row.id === undefined ? `${anonymous}${added++}` : String(row.id);
    if (entry.kind === "add" && rows.has(key)) return base.skip(1);
    put(key, { ...row });
    while (maxPoints !== undefined && rows.size > Math.max(1, maxPoints)) {
      drop(rows.keys().next().value!);
      evicted++;
    }
  };

  const picked = (key: string): PickedText => ({ ...rows.get(key)!, key });
  const names = (): [string, string, string] => opts.labels ?? ["x", "y", "z"];
  const lineHeight = (): number => Math.ceil(view.style["font-size"] * 1.25);

  const domains = (): void => {
    const list = frame.domains(() => points.bounds(), opts.domain);
    for (let a = 0; a < 3; a++) {
      const [d0, d1] = list[a]!;
      scene.center[a] = (d0 + d1) / 2 - points.origin[a]!;
      scene.scale[a] = 2 / (d1 - d0 || 1);
    }
  };

  const boxed = (key: string): Vec3 => {
    const slot = slots.get(key)!;
    return [0, 1, 2].map((a) => (points.positions[slot * 3 + a]! - scene.center[a]!) * scene.scale[a]!) as Vec3;
  };

  const place = (): void => {
    const size = { width: view.width / view.dpr, height: view.height / view.dpr };
    const marker = opts.marker === false ? 0 : view.style["point-size"] / 2 + 3;
    const height = lineHeight() + 4;
    const p: Vec3 = [0, 0, 0];
    const wanted: (Label & { key: string })[] = [];
    for (const [key, row] of rows) {
      if (!project(p, matrix, ...boxed(key), size.width, size.height)) continue;
      const boost = base.hovered === key ? 2e12 : selected.has(key) ? 1e12 : 0;
      wanted.push({
        key, x: p[0], y: p[1] - (marker ? marker + height / 2 : 0),
        text: row.text.replace(/\s+/g, " "), priority: boost + (row.priority ?? 0),
      });
    }
    boxes = placeLabels(wanted, (text) => view.textWidth(text) + 10, height, size, view.dpr).map((box) => {
      const { key } = box as typeof box & { key: string };
      return { ...box, key, state: base.hovered === key ? "hovered" : selected.has(key) ? "selected" : "" };
    });
  };

  const pick = ([px, py]: [number, number]): string => {
    const box = boxes.find((b) => px >= b.left && px <= b.left + b.width && py >= b.top && py <= b.top + b.height);
    if (box) return box.key;
    if (opts.marker === false) return "";
    const width = view.width / view.dpr, height = view.height / view.dpr;
    const p: Vec3 = [0, 0, 0];
    const reach = view.style["point-size"] / 2 + 3;
    let best = "", depth = Infinity;
    for (const key of keys) {
      if (!project(p, matrix, ...boxed(key), width, height) || Math.hypot(p[0] - px, p[1] - py) > reach || p[2] >= depth) continue;
      [best, depth] = [key, p[2]];
    }
    return best;
  };

  const flag = (key: string): void => {
    const slot = slots.get(key);
    if (slot === undefined) return;
    points.setFlag(slot, SELECTED, selected.has(key));
    points.setFlag(slot, HOVERED, base.hovered === key);
  };

  const render = (): void => {
    const { style, dpr } = view;
    scene.lines = frame.lines(names());
    scene.width = view.width;
    scene.height = view.height;
    scene.background = style.background;
    scene.look = style;
    scene.palette = Array.from({ length: 12 }, (_, i) => style[`series-${i + 1}` as "series-1"]);
    scene.pointSize = style["point-size"] * dpr;
    if (opts.marker === false) delete scene.points;
    else scene.points = points;
    scene.dim = selected.size ? style["dim-opacity"] : 1;
    scene.ringWidth = style["selection-ring-width"] * dpr;
    scene.rings = opts.marker === false ? [] : [...selected].slice(0, 256).map((key) => ({ slot: slots.get(key)!, color: style["selection-color"] }));
    if (opts.marker !== false && slots.has(base.hovered)) scene.rings.push({ slot: slots.get(base.hovered)!, color: style["hover-color"] });
    view.renderer.render(scene);
    place();
    texts.show(boxes);
    frame.drawLabels(matrix, boxes);
  };

  base.start(matrix, {
    name: "3D text plot",
    items: "labels",
    columns: ["ID", "Text", "x", "y", "z"],
    count: () => rows.size,
    keyAt: (i) => keys[i]!,
    has: (key) => rows.has(key),
    picked,
    describe: (p) => [p.text, `${names()[0]}: ${p.x}`, `${names()[1]}: ${p.y}`, `${names()[2]}: ${p.z}`],
    row: (i) => {
      const r = rows.get(keys[i]!)!;
      return [r.id === undefined ? "" : String(r.id), r.text, String(r.x), String(r.y), String(r.z)];
    },
    pick,
    anchor: (key) => (rows.has(key) ? boxed(key) : [0, 0, 0]),
    reset: (list) => {
      rows.clear();
      slots.clear();
      points.clear();
      frame.changed(true);
      list.forEach((row) => apply({ kind: "add", row }));
    },
    apply,
    committed: () => {
      keys = [...rows.keys()];
      for (const key of keys) flag(key);
      frame.changed();
      domains();
    },
    mark: flag,
    prepare: () => {
      domains();
      view.updateMatrix(matrix);
    },
    render,
    exported: () => [...rows.values()],
    dispose: () => {
      texts.destroy();
      rows.clear();
      slots.clear();
      points.clear();
    },
  });

  const accept = (input: TextRow | readonly TextRow[]): TextRow[] => {
    const list = (Array.isArray(input) ? input : [input]) as TextRow[];
    const good = list.filter(valid);
    base.skip(list.length - good.length);
    return good;
  };
  const enqueue = (kind: "add" | "upsert", input: TextRow | readonly TextRow[]): void => {
    if (view.destroyed) return;
    base.push(accept(input).map((row): Queued => ({ kind, row })));
  };

  const handle: Text3DHandle = {
    ...commonHandle(base),
    setData(data) {
      if (view.destroyed) return;
      if (!Array.isArray(data)) throw new V3DError("invalid-input", "setData needs an array of rows");
      base.replace(accept(data));
    },
    appendData: (input) => enqueue("add", input),
    upsertData: (input) => enqueue("upsert", input),
    patchData(changes) {
      if (view.destroyed) return;
      base.push(changes.map((change): Queued => ({ kind: "patch", change })));
    },
    removeData(ids) {
      if (view.destroyed) return;
      base.push(ids.map((id): Queued => ({ kind: "remove", key: String(id) })));
    },
    applyBatch(ops) {
      for (const o of ops) {
        if (o.op === "append") handle.appendData(o.rows);
        else if (o.op === "upsert") handle.upsertData(o.rows);
        else if (o.op === "patch") handle.patchData(o.changes);
        else if (o.op === "remove") handle.removeData(o.ids);
      }
    },
    clear: () => handle.setData([]),
    update(patch) {
      Object.assign(opts, patch);
      if (patch.theme !== undefined || patch.style !== undefined) view.readStyle();
      frame.changed(patch.domain !== undefined);
      view.invalidate();
    },
    getDiagnostics: () => ({ ...base.stats(), texts: rows.size, shownTexts: boxes.length, evictedRows: evicted }),
  };
  if (opts.data !== undefined) {
    handle.setData(opts.data);
    handle.flush();
  }
  return handle;
}
