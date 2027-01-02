import type { Cloud } from "../core/cloud.ts";
import type { Mat4, Vec3 } from "../core/math.ts";
import type { PointStore } from "../core/store.ts";
import type { Rgba } from "../core/theme.ts";
import type { Look } from "./webgl2/light.ts";

/** Line segments in world space: six floats per segment. */
export interface LineSet {
  data: Float32Array;
  color: Rgba;
  /** Device pixels. */
  width: number;
  /** A data line: round joints, and it takes part in the depth test. */
  solid?: boolean;
}

/** What a renderer needs for one frame. Sizes are in device pixels. */
export interface Scene {
  width: number;
  height: number;
  matrix: Mat4;
  background: Rgba;
  lines: LineSet[];
  points?: PointStore;
  /** Points of very large typed arrays, drawn over several frames instead of `points`. */
  cloud?: { data: Cloud; size: number; fog: number; shade: number; ramp: Rgba[] | null };
  /** Extra geometry of a plot, drawn after the lines and before the points. */
  layers?: Layer[];
  /** world = (position - center) * scale */
  center: Vec3;
  scale: Vec3;
  palette: Rgba[];
  pointSize: number;
  dim: number;
  /** Width of the background-coloured rim of each point, in device pixels. */
  rim: number;
  rings: { slot: number; color: Rgba }[];
  ringWidth: number;
  look?: Look;
  samples?: number;
}

/** Geometry that only some plots have. It brings its own drawing code. */
export interface Layer {
  gl(gl: WebGL2RenderingContext, scene: Scene): void;
  canvas(ctx: CanvasRenderingContext2D, scene: Scene): void;
  heavy?: boolean;
  /** Free what `gl` created. */
  destroy(): void;
}

export interface Renderer {
  readonly kind: "webgl2-shared" | "webgl2-own" | "canvas2d";
  render(scene: Scene): void;
  destroy(): void;
}
