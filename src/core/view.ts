/**
 * What every plot needs on the page: card, canvas, renderer, theme, camera and a
 * place in the frame loop. It imports no features and no renderer; the plot
 * hands in the renderers it wants.
 */
import { OrbitCamera, type CameraState } from "./camera.ts";
import { colorParser } from "./color.ts";
import { register, request, type EngineItem } from "./engine.ts";
import { V3DError } from "./errors.ts";
import { mat4, multiply, orbitView, perspective, type Mat4 } from "./math.ts";
import { css, resolveStyle, type Style, type ThemeName, type VarName } from "./theme.ts";
import type { Renderer } from "../render/scene.ts";

export interface ViewOptions {
  theme?: ThemeName;
  /** Appearance overrides that win over CSS variables. */
  style?: Partial<Record<VarName, string | number>>;
}

/** Makes a renderer for a fresh canvas, or returns null when it cannot. */
export type RendererFactory = (canvas: HTMLCanvasElement, lost: () => void, restored: () => void) => Renderer | null;

export interface ViewHooks {
  /** Called on every frame before drawing, visible or not. */
  /** Return true while something is still moving and needs more frames. */
  update(): boolean | void;
  draw(): void;
  fail(error: Error): void;
}

export interface View {
  readonly card: HTMLDivElement;
  readonly stage: HTMLDivElement;
  readonly renderer: Renderer;
  readonly camera: OrbitCamera;
  readonly style: Style;
  /** Device pixels. */
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly draws: number;
  readonly contextLosses: number;
  readonly destroyed: boolean;
  /** Set `matrix` for the current camera and size. */
  updateMatrix(matrix: Mat4): void;
  textWidth(text: string): number;
  readStyle(): void;
  invalidate(): void;
  start(hooks: ViewHooks): void;
  setCamera(camera: Partial<CameraState>): void;
  flyTo(camera: Partial<CameraState>, ms?: number): Promise<void>;
  resetCamera(): void;
  restyle(): void;
  resize(): void;
  exportPNG(): Promise<Blob>;
  destroy(): void;
}

export function mountView(container: HTMLElement, options: ViewOptions, factories: readonly RendererFactory[]): View {
  const card = document.createElement("div");
  card.className = "v3d-card";
  const stage = document.createElement("div");
  stage.className = "v3d-stage";
  stage.setAttribute("role", "application");
  card.append(stage);
  card.classList.toggle("v3d-card--auto", container.clientHeight === 0);
  container.append(card);
  // Without a page there are no computed styles and no size to measure. Both are read again on arrival.
  let adrift = !card.isConnected;

  let draws = 0, losses = 0;
  let destroyed = false;
  let hooks: ViewHooks | null = null;
  let unregister = (): void => {};

  // A canvas keeps the first context type it was asked for, so each attempt needs a fresh one.
  let canvas!: HTMLCanvasElement;
  let renderer: Renderer | null = null;
  for (const factory of factories) {
    canvas = document.createElement("canvas");
    canvas.className = "v3d-canvas";
    renderer = factory(canvas, () => losses++, () => invalidate());
    if (renderer) break;
  }
  if (!renderer) {
    card.remove();
    throw new V3DError("no-renderer", "neither WebGL2 nor Canvas 2D is available");
  }
  const chosen: Renderer = renderer;
  canvas.setAttribute("aria-hidden", "true");
  stage.append(canvas);

  const parse = colorParser();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let style!: Style;
  let measure!: CanvasRenderingContext2D;
  const widths = new Map<string, number>();
  const readStyle = (): void => {
    const computed = getComputedStyle(card);
    const theme = options.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    style = resolveStyle((name) => computed.getPropertyValue(name), theme, parse, options.style);
    const vars: Record<string, string> = {
      background: css(style.background), foreground: css(style.foreground), muted: css(style["muted-color"]),
      font: style["font-family"], "font-size": `${style["font-size"]}px`, "font-weight": `${style["font-weight"]}`,
      border: css(style["border-color"]), radius: `${style["border-radius"]}px`, height: `${style["plot-height"]}px`,
      "tooltip-background": css(style["tooltip-background"]), "tooltip-color": css(style["tooltip-color"]),
      "tooltip-border": css(style["tooltip-border-color"]), "tooltip-radius": `${style["tooltip-radius"]}px`,
      "tooltip-padding": `${style["tooltip-padding"]}px`, "tooltip-max-width": `${style["tooltip-max-width"]}px`,
      "tooltip-z": `${style["tooltip-z-index"]}`,
      hover: css(style["hover-color"]), selection: css(style["selection-color"]), "tooltip-shadow": style["tooltip-shadow"],
      "colorbar-width": `${style["colorbar-width"]}px`, "colorbar-height": `${style["colorbar-height"]}px`,
    };
    for (const [key, value] of Object.entries(vars)) card.style.setProperty(`--_v3d-${key}`, value);
    measure ??= document.createElement("canvas").getContext("2d")!;
    measure.font = `${style["font-weight"]} ${style["font-size"]}px ${style["font-family"]}`;
    widths.clear();
  };
  readStyle();

  const home = (): CameraState => ({ azimuth: style["camera-azimuth"], elevation: style["camera-elevation"], distance: 6.2 });
  const camera = new OrbitCamera(home());
  const orbit = mat4(), projection = mat4();
  const placed = new Set<string>();
  const place = (next: Partial<CameraState>): Partial<CameraState> => {
    for (const key of Object.keys(next)) placed.add(key);
    return next;
  };
  const arrive = (): void => {
    adrift = false;
    card.style.display = "none";
    card.classList.toggle("v3d-card--auto", container.clientHeight === 0);
    card.style.display = "";
    readStyle();
    camera.set(Object.fromEntries(Object.entries(home()).filter(([key]) => !placed.has(key))), true);
  };

  const invalidate = (): void => {
    if (destroyed) return;
    item.dirty = true;
    request();
  };

  const item: EngineItem = {
    element: stage,
    dirty: true,
    visible: true,
    update(dt) {
      const animating = hooks?.update() === true;
      if (animating) item.dirty = true;
      if (!camera.moving) return animating;
      if (reduced.matches) camera.set(camera.target, true);
      else camera.step(dt);
      item.dirty = true;
      return camera.moving || animating;
    },
    draw() {
      if (!view.width || !view.height) return;
      hooks?.draw();
      draws++;
    },
    resize(w, h, ratio) {
      if (adrift && card.isConnected) arrive();
      size.width = w;
      size.height = h;
      size.dpr = ratio;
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
      hooks?.fail(e);
      console.error("[vanilla-3d]", e);
    },
  };
  const size = { width: 0, height: 0, dpr: window.devicePixelRatio || 1 };

  const view: View = {
    card,
    stage,
    renderer: chosen,
    camera,
    get style() { return style; },
    get width() { return size.width; },
    get height() { return size.height; },
    get dpr() { return size.dpr; },
    get draws() { return draws; },
    get contextLosses() { return losses; },
    get destroyed() { return destroyed; },
    updateMatrix(matrix) {
      const { azimuth, elevation, distance } = camera.state;
      const aspect = size.width / size.height;
      // A narrow plot needs more distance to hold the box.
      const fit = aspect < 1 ? distance / aspect : distance;
      const rad = Math.PI / 180;
      perspective(projection, style["camera-fov"] * rad, aspect, 0.1, fit + 20);
      orbitView(orbit, azimuth * rad, elevation * rad, fit);
      multiply(matrix, projection, orbit);
    },
    textWidth(text) {
      let width = widths.get(text);
      if (width === undefined) widths.set(text, (width = measure.measureText(text).width));
      return width;
    },
    readStyle,
    invalidate,
    start(next) {
      hooks = next;
      unregister = register(item, [container, card]);
    },
    setCamera(next) {
      camera.set(place(next), true);
      invalidate();
    },
    flyTo(next, ms = 600) {
      camera.set(place(next), reduced.matches, ms);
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
    exportPNG() {
      if (destroyed) return Promise.reject(new V3DError("destroyed", "the plot was destroyed"));
      // Draw and read in one task: an own context does not keep its buffer.
      item.draw();
      return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("canvas export failed"))), "image/png"),
      );
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      unregister();
      chosen.destroy();
      card.remove();
    },
  };
  return view;
}
