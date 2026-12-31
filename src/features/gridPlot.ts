/** What surface and wireframe plots share: grid data, live rows, mesh picking and the handle. */
import { mat4, project, screenRay, type Vec3 } from "../core/math.ts";
import { tickFormatter, niceStep } from "../core/scale.ts";
import { css, type Style } from "../core/theme.ts";
import { V3DError } from "../core/errors.ts";
import { mesh, range, rayTriangle, toGrid, toRow, VERTEX, type Grid, type GridData, type Mesh } from "../geometry/grid.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import type { Scene } from "../render/scene.ts";
import { webglRenderer } from "../render/webgl2/renderer.ts";
import { commonHandle, shell, type ShellDiagnostics, type ShellEvents, type ShellHandle, type ShellOptions } from "./shell.ts";

export type { GridData };

export interface GridRow {
  /** Must be larger than the last z. */
  z: number;
  values: ArrayLike<number>;
}

export interface GridRegion {
  column: number;
  row: number;
  /** Rows of values that replace the block starting at `column`, `row`. */
  values: readonly ArrayLike<number>[];
}

export interface PickedCell {
  /** `x,z` of the vertex; the argument of `select`. */
  key: string;
  column: number;
  row: number;
  x: number;
  y: number;
  z: number;
}

export interface GridOptions extends ShellOptions {
  data?: GridData;
  /** Axis titles. */
  labels?: [string, string, string];
  /** Fixed value domain. */
  domain?: [number, number];
  /** Keep only the newest rows, like a scrolling waterfall. */
  maxRows?: number;
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
}

export type GridEvents = ShellEvents<PickedCell>;

export interface GridDiagnostics extends ShellDiagnostics {
  columns: number;
  rows: number;
}

export interface GridHandle<O> extends ShellHandle<PickedCell> {
  setData(data: GridData): void;
  /** Add rows at the far end. */
  appendData(rows: GridRow | readonly GridRow[]): void;
  /** Replace a block of values. */
  patchData(region: GridRegion): void;
  clear(): void;
  update(patch: Partial<Omit<O, "data" | "context" | "renderer" | "live">>): void;
  getDiagnostics(): GridDiagnostics;
}

/** What a plot does with the mesh. */
export interface GridKind {
  name: string;
  draw(scene: Scene, mesh: Mesh, grid: Grid, style: Style, dpr: number, rebuilt: boolean): void;
  /** Value colours for the key, or null for none. */
  key?(style: Style): string[] | null;
  dispose?(): void;
}

type Queued = { kind: "row"; row: GridRow } | { kind: "region"; region: GridRegion };

export function gridPlot<O extends GridOptions>(container: HTMLElement, opts: O, kind: GridKind, extras: (stage: HTMLElement) => {
  show(colors: readonly string[], min: string, max: string): void;
  hide(): void;
  destroy(): void;
}): GridHandle<O> {
  let grid: Grid = { x: [], z: [], rows: [] };
  const base = shell<Queued, GridData, PickedCell>(container, opts, [
    ...(opts.renderer === "canvas2d"
      ? []
      : [(c: HTMLCanvasElement, lost: () => void, restored: () => void) => webglRenderer(c, opts.context === "own", lost, restored)]),
    canvasRenderer,
  ]);
  const { view, frame, selected } = base;
  const colorbarView = extras(view.stage);
  const markers: HTMLSpanElement[] = [];
  const matrix = mat4();
  const scene: Scene = {
    width: 0, height: 0, matrix, background: view.style.background, lines: [], layers: [],
    center: [0, 0, 0], scale: [1, 1, 1], palette: [], pointSize: 0, dim: 1, rim: 0, rings: [], ringWidth: 2,
  };
  let built: Mesh = { vertices: new Float32Array(0), indices: new Uint32Array(0) };
  let stale = true;
  let builtKey = "";
  let domains: [number, number][] = [[0, 1], [0, 1], [0, 1]];
  let extent: [number, number] | null = null;

  const key = (column: number, row: number): string => `${grid.x[column]},${grid.z[row]}`;
  const locate = (id: string): [number, number] | null => {
    const [x, z] = id.split(",").map(Number);
    const column = grid.x.indexOf(x!), row = grid.z.indexOf(z!);
    return column < 0 || row < 0 || Number.isNaN(grid.rows[row]![column]!) ? null : [column, row];
  };
  const picked = (id: string): PickedCell => {
    const [column, row] = locate(id)!;
    return { key: id, column, row, x: grid.x[column]!, y: grid.rows[row]![column]!, z: grid.z[row]! };
  };
  const names = (): [string, string, string] => opts.labels ?? ["x", "y", "z"];
  const anchor = (id: string): Vec3 => {
    const [column, row] = locate(id)!;
    const o = (row * grid.x.length + column) * VERTEX;
    return [built.vertices[o]!, built.vertices[o + 1]!, built.vertices[o + 2]!];
  };

  const pick = ([px, py]: [number, number]): string => {
    const ray = screenRay(matrix, px, py, view.width / view.dpr, view.height / view.dpr);
    if (!ray) return "";
    const { vertices, indices } = built;
    let best = -1, nearest = Infinity;
    for (let t = 0; t < indices.length; t += 3) {
      const d = rayTriangle(ray.origin, ray.direction, vertices, indices[t]! * VERTEX, indices[t + 1]! * VERTEX, indices[t + 2]! * VERTEX);
      if (d < nearest) [best, nearest] = [t, d];
    }
    if (best < 0) return "";
    // The corner of the hit triangle closest to the hit.
    const hit = ray.origin.map((o, a) => o + ray.direction[a]! * nearest);
    let vertex = 0, closest = Infinity;
    for (let k = 0; k < 3; k++) {
      const o = indices[best + k]! * VERTEX;
      const d = Math.hypot(vertices[o]! - hit[0]!, vertices[o + 1]! - hit[1]!, vertices[o + 2]! - hit[2]!);
      if (d < closest) [vertex, closest] = [indices[best + k]!, d];
    }
    return key(vertex % grid.x.length, Math.floor(vertex / grid.x.length));
  };

  const trim = (): void => {
    const extra = opts.maxRows === undefined ? 0 : grid.z.length - Math.max(2, opts.maxRows);
    if (extra <= 0) return;
    grid.z.splice(0, extra);
    grid.rows.splice(0, extra);
  };

  const apply = (entry: Queued): void => {
    if (entry.kind === "row") {
      const { z, values } = entry.row;
      if (!Number.isFinite(z) || (grid.z.length && z <= grid.z.at(-1)!) || values.length !== grid.x.length) return base.skip(1);
      grid.z.push(z);
      grid.rows.push(toRow(values, grid.x.length));
      trim();
    } else {
      const { column, row, values } = entry.region;
      values.forEach((line, j) => {
        const target = grid.rows[row + j];
        for (let i = 0; i < line.length; i++) {
          if (!target || column + i < 0 || column + i >= target.length) base.skip(1);
          else target[column + i] = Number.isFinite(line[i]!) ? line[i]! : NaN;
        }
      });
    }
  };

  const drawMarkers = (): void => {
    const list = [...selected, ...(base.hovered && !selected.has(base.hovered) ? [base.hovered] : [])].slice(0, 256);
    while (markers.length < list.length) {
      const span = document.createElement("span");
      span.className = "v3d-marker";
      view.stage.append(span);
      markers.push(span);
    }
    const p: Vec3 = [0, 0, 0];
    markers.forEach((span, i) => {
      const id = list[i];
      const shown = id !== undefined && locate(id) !== null && project(p, matrix, ...anchor(id), view.width / view.dpr, view.height / view.dpr);
      span.hidden = !shown;
      if (!shown) return;
      span.style.transform = `translate(${Math.round(p[0] * view.dpr) / view.dpr}px, ${Math.round(p[1] * view.dpr) / view.dpr}px)`;
      span.style.borderColor = css(view.style[selected.has(id!) ? "selection-color" : "hover-color"]);
    });
  };

  let rebuilt = true;
  base.start(matrix, {
    name: kind.name,
    items: "vertices",
    columns: ["x", "z", "y"],
    count: () => grid.x.length * grid.z.length,
    keyAt: (i) => key(i % grid.x.length, Math.floor(i / grid.x.length)),
    has: (id) => locate(id) !== null,
    picked: (id) => (locate(id) ? picked(id) : { key: id, column: -1, row: -1, x: NaN, y: NaN, z: NaN }),
    describe: (p) => [`${names()[0]}: ${p.x}`, `${names()[2]}: ${p.z}`, `${names()[1]}: ${Number(p.y.toPrecision(6))}`],
    row: (i) => {
      const column = i % grid.x.length, row = Math.floor(i / grid.x.length);
      return [String(grid.x[column]), String(grid.z[row]), String(grid.rows[row]![column])];
    },
    pick,
    anchor: (id) => (locate(id) ? anchor(id) : [0, 0, 0]),
    reset: (list) => {
      grid = toGrid(list[0]!);
      trim();
      frame.changed(true);
    },
    apply,
    committed: () => {
      extent = range(grid);
      stale = true;
      frame.changed();
    },
    mark: () => {},
    prepare: () => {
      const x: [number, number] = [grid.x[0] ?? 0, grid.x.at(-1) ?? 1], z: [number, number] = [grid.z[0] ?? 0, grid.z.at(-1) ?? 1];
      domains = frame.domains(
        () => (extent ? [x[0], extent[0], z[0], x[1], extent[1], z[1]] : null),
        { x, z, ...(opts.domain ? { y: opts.domain } : {}) },
      );
      // x and z are the exact data range, so they are set here and not by the domain hysteresis.
      domains[0] = x[1] > x[0] ? x : [x[0] - 1, x[0] + 1];
      domains[2] = z[1] > z[0] ? z : [z[0] - 1, z[0] + 1];
      rebuilt = stale || builtKey !== domains.join(";");
      if (rebuilt) {
        stale = false;
        builtKey = domains.join(";");
        built = mesh(grid, domains);
      }
      view.updateMatrix(matrix);
    },
    render: () => {
      const { style, dpr } = view;
      scene.lines = frame.lines(names());
      scene.width = view.width;
      scene.height = view.height;
      scene.background = style.background;
      kind.draw(scene, built, grid, style, dpr, rebuilt);
      view.renderer.render(scene);
      frame.drawLabels(matrix);
      drawMarkers();
      const colors = kind.key?.(style);
      if (colors && extent) {
        const format = tickFormatter(niceStep(extent[1] - extent[0] || 1, 100));
        colorbarView.show(colors, format(extent[0]), format(extent[1]));
      } else colorbarView.hide();
    },
    exported: () => ({ x: grid.x, z: grid.z, values: grid.rows.map((r) => Array.from(r)) }),
    dispose: () => {
      kind.dispose?.();
      colorbarView.destroy();
      for (const m of markers) m.remove();
      grid = { x: [], z: [], rows: [] };
    },
  });

  const handle: GridHandle<O> = {
    ...commonHandle(base),
    setData(data) {
      if (view.destroyed) return;
      // Validate now, so that the caller gets the error.
      toGrid(data);
      base.replace([data]);
    },
    appendData(input) {
      if (view.destroyed) return;
      const rows = (Array.isArray(input) ? input : [input]) as GridRow[];
      base.push(rows.map((row): Queued => ({ kind: "row", row })));
    },
    patchData(region) {
      if (view.destroyed) return;
      if (!Number.isInteger(region.column) || !Number.isInteger(region.row)) throw new V3DError("invalid-input", "column and row must be integers");
      base.push([{ kind: "region", region }]);
    },
    clear: () => handle.setData({ x: [], z: [], values: [] }),
    update(patch) {
      Object.assign(opts, patch);
      if ("theme" in patch || "style" in patch) view.readStyle();
      stale = true;
      frame.changed(true);
      view.invalidate();
    },
    getDiagnostics: () => ({ ...base.stats(), columns: grid.x.length, rows: grid.z.length }),
  };
  if (opts.data !== undefined) {
    handle.setData(opts.data);
    handle.flush();
  }
  return handle;
}
