import type { CameraState } from "../core/camera.ts";
import { mat4, project, type Vec3 } from "../core/math.ts";
import { niceStep, tickFormatter, ticks } from "../core/scale.ts";
import { css, type Rgba } from "../core/theme.ts";
import { colorbar } from "../features/colorbar.ts";
import { gridApply, gridMethods, trimRows, type GridData, type GridEdit, type GridMethods, type GridRegion, type GridRow } from "../features/gridData.ts";
import { commonHandle, shell, type ShellDiagnostics, type ShellEvents, type ShellHandle, type ShellOptions } from "../features/shell.ts";
import { contourSegments } from "../geometry/contour.ts";
import { range, toGrid, type Grid } from "../geometry/grid.ts";
import { canvasRenderer } from "../render/canvas2d/renderer.ts";
import type { Scene } from "../render/scene.ts";
import { webglRenderer } from "../render/webgl2/renderer.ts";

export type { CameraState, GridData, GridRegion, GridRow };

export interface PickedContour {
  key: string;
  level: number;
  segments: number;
}

export interface Contour3DOptions extends ShellOptions {
  data?: GridData;
  levels?: number | readonly number[];
  color?: "colormap" | "solid";
  labels?: [string, string, string];
  domain?: [number, number];
  maxRows?: number;
  context?: "shared" | "own";
  renderer?: "auto" | "canvas2d";
}

export type Contour3DEvents = ShellEvents<PickedContour>;

export interface Contour3DDiagnostics extends ShellDiagnostics {
  columns: number;
  rows: number;
  levels: number;
}

export interface Contour3DHandle extends ShellHandle<PickedContour>, GridMethods {
  update(patch: Partial<Pick<Contour3DOptions, "levels" | "color" | "labels" | "domain" | "maxRows" | "theme" | "style" | "ariaLabel">>): void;
  getDiagnostics(): Contour3DDiagnostics;
}

const PICK_DISTANCE = 6;

const distance = (px: number, py: number, a: Vec3, b: Vec3): number => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a[0] + dx * t - px, a[1] + dy * t - py);
};

const blend = (low: Rgba, mid: Rgba, high: Rgba, t: number): Rgba => {
  const [a, b, f] = t < 0.5 ? [low, mid, t * 2] : [mid, high, t * 2 - 1];
  return a.map((c, k) => c + (b[k]! - c) * f) as Rgba;
};

export function contour3D(container: HTMLElement, options: Contour3DOptions = {}): Contour3DHandle {
  const opts: Contour3DOptions = { ...options };
  let grid: Grid = { x: [], z: [], rows: [] };
  const base = shell<GridEdit, GridData, PickedContour>(container, opts, [
    ...(opts.renderer === "canvas2d"
      ? []
      : [(c: HTMLCanvasElement, lost: () => void, restored: () => void) => webglRenderer(c, opts.context === "own", lost, restored)]),
    canvasRenderer,
  ]);
  const { view, frame, selected } = base;
  const bar = colorbar(view.stage);
  const matrix = mat4();
  const scene: Scene = {
    width: 0, height: 0, matrix, background: view.style.background, lines: [], layers: [],
    center: [0, 0, 0], scale: [1, 1, 1], palette: [], pointSize: 0, dim: 1, rim: 0, rings: [], ringWidth: 2,
  };

  let extent: [number, number] | null = null;
  let levels: number[] = [];
  let lines: Float32Array[] = [];
  let shown: number[] = [];
  let stale = true;
  let builtKey = "";

  const levelList = (): number[] => {
    if (!extent) return [];
    const [min, max] = extent;
    const wanted = opts.levels ?? 10;
    if (typeof wanted !== "number") return [...new Set(wanted.filter(Number.isFinite))].sort((a, b) => a - b);
    return max > min ? ticks(min, max, Math.max(1, Math.floor(wanted))).filter((v) => v > min && v < max) : [];
  };

  const indexOf = (key: string): number => shown.findIndex((i) => String(levels[i]) === key);
  const picked = (key: string): PickedContour => {
    const i = levels.findIndex((level) => String(level) === key);
    return { key, level: Number(key), segments: i < 0 ? 0 : lines[i]!.length / 6 };
  };
  const names = (): [string, string, string] => opts.labels ?? ["x", "y", "z"];

  const rebuild = (): void => {
    extent = range(grid);
    levels = levelList();
    stale = true;
    frame.changed();
  };

  const build = (domains: [number, number][]): void => {
    const next = `${domains.join(";")}|${levels.join()}`;
    if (!stale && next === builtKey) return;
    stale = false;
    builtKey = next;
    lines = contourSegments(grid, levels, domains);
    shown = levels.map((_, i) => i).filter((i) => lines[i]!.length > 0);
  };

  const domainsNow = (): [number, number][] => {
    const x: [number, number] = [grid.x[0] ?? 0, grid.x.at(-1) ?? 1], z: [number, number] = [grid.z[0] ?? 0, grid.z.at(-1) ?? 1];
    const domains = frame.domains(
      () => (extent ? [x[0], extent[0], z[0], x[1], extent[1], z[1]] : null),
      { x, z, ...(opts.domain ? { y: opts.domain } : {}) },
    );
    domains[0] = x[1] > x[0] ? x : [x[0] - 1, x[0] + 1];
    domains[2] = z[1] > z[0] ? z : [z[0] - 1, z[0] + 1];
    return domains;
  };

  const colorOf = (level: number): Rgba => {
    const { style } = view;
    if (opts.color === "solid" || !extent) return style["series-1"];
    const t = (level - extent[0]) / (extent[1] - extent[0] || 1);
    return blend(style["colormap-low"], style["colormap-mid"], style["colormap-high"], Math.min(1, Math.max(0, t)));
  };

  const pick = ([px, py]: [number, number]): string => {
    const width = view.width / view.dpr, height = view.height / view.dpr;
    const a: Vec3 = [0, 0, 0], b: Vec3 = [0, 0, 0];
    let best = "", nearest = PICK_DISTANCE;
    for (const i of shown) {
      const d = lines[i]!;
      for (let s = 0; s < d.length; s += 6) {
        if (!project(a, matrix, d[s]!, d[s + 1]!, d[s + 2]!, width, height) || !project(b, matrix, d[s + 3]!, d[s + 4]!, d[s + 5]!, width, height)) continue;
        const away = distance(px, py, a, b);
        if (away < nearest) [best, nearest] = [String(levels[i]), away];
      }
    }
    return best;
  };

  const render = (): void => {
    const { style, dpr } = view;
    scene.lines = frame.lines(names());
    for (const i of shown) {
      const key = String(levels[i]);
      const marked = selected.has(key), over = base.hovered === key;
      const color = over ? style["hover-color"] : marked ? style["selection-color"] : colorOf(levels[i]!);
      const alpha = selected.size && !marked && !over ? color[3] * style["dim-opacity"] : color[3];
      scene.lines.push({
        data: lines[i]!,
        color: [color[0], color[1], color[2], alpha],
        width: (style["line-width"] + (marked || over ? style["selection-ring-width"] : 0)) * dpr,
        solid: true,
      });
    }
    scene.width = view.width;
    scene.height = view.height;
    scene.background = style.background;
    scene.look = style;
    view.renderer.render(scene);
    frame.drawLabels(matrix);
    if (opts.color !== "solid" && extent) {
      const format = tickFormatter(niceStep(extent[1] - extent[0] || 1, 100));
      bar.show([css(style["colormap-low"]), css(style["colormap-mid"]), css(style["colormap-high"])], format(extent[0]), format(extent[1]));
    } else bar.hide();
  };

  base.start(matrix, {
    name: "3D contour plot",
    items: "levels",
    columns: ["Level", "Segments"],
    count: () => shown.length,
    keyAt: (i) => String(levels[shown[i]!]),
    has: (key) => levels.some((level) => String(level) === key),
    picked,
    describe: (p) => [`${names()[1]}: ${p.level}`],
    row: (i) => [String(levels[shown[i]!]), String(lines[shown[i]!]!.length / 6)],
    pick,
    anchor: (key) => {
      const i = indexOf(key);
      if (i < 0) return [0, 0, 0];
      const d = lines[shown[i]!]!;
      const s = Math.floor(d.length / 12) * 6;
      return [d[s]!, d[s + 1]!, d[s + 2]!];
    },
    reset: (list) => {
      grid = toGrid(list[0]!);
      trimRows(grid, opts.maxRows);
      frame.changed(true);
    },
    apply: gridApply(() => grid, () => opts.maxRows, (rows) => base.skip(rows)),
    committed: () => {
      rebuild();
      build(domainsNow());
    },
    mark: () => {},
    prepare: () => {
      build(domainsNow());
      view.updateMatrix(matrix);
    },
    render,
    exported: () => ({ x: grid.x, z: grid.z, values: grid.rows.map((r) => Array.from(r)), levels }),
    dispose: () => {
      bar.destroy();
      grid = { x: [], z: [], rows: [] };
      lines = [];
    },
  });

  const handle: Contour3DHandle = {
    ...commonHandle(base),
    ...gridMethods(base),
    update(patch) {
      Object.assign(opts, patch);
      if (patch.theme !== undefined || patch.style !== undefined) view.readStyle();
      if ("maxRows" in patch) trimRows(grid, opts.maxRows);
      if ("domain" in patch) frame.changed(true);
      rebuild();
      view.invalidate();
    },
    getDiagnostics: () => ({ ...base.stats(), columns: grid.x.length, rows: grid.z.length, levels: shown.length }),
  };
  if (opts.data !== undefined) {
    handle.setData(opts.data);
    handle.flush();
  }
  return handle;
}
