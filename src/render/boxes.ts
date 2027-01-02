/** Shaded boxes: one instanced draw in WebGL2, sorted faces in Canvas 2D. */
import { project, type Vec3 } from "../core/math.ts";
import { css, linear, type Rgba } from "../core/theme.ts";
import type { Layer } from "./scene.ts";
import { LIGHT_GLSL, setLight } from "./webgl2/light.ts";

export const BOX_SELECTED = 1;
export const BOX_HOVERED = 2;

/** Floats per box: x0, z0, x1, z1, y0 and y1 before, y0 and y1 after, series, flags. */
export const BOX_STRIDE = 10;

export interface BoxState {
  data: Float32Array;
  count: number;
  /** Raise when `data` changed, so that it is uploaded again. */
  version: number;
  /** 0 shows the old heights, 1 the new. */
  progress: number;
  ambient: number;
  dim: number;
  hover: Rgba;
  selection: Rgba;
}

const LIGHT: Vec3 = [0.15, 0.82, 0.55];

const VS = `#version 300 es
layout(location=0) in vec3 corner;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 foot;
layout(location=3) in vec4 heights;
layout(location=4) in vec2 info;
uniform mat4 matrix;
uniform float progress, dim;
uniform vec3 palette[12], hoverColor, selectionColor;
flat out vec4 color;
flat out vec3 face, lo, hi;
out vec3 world;
void main() {
  vec2 y = mix(heights.xy, heights.zw, progress);
  vec3 p = vec3(mix(foot.x, foot.z, corner.x), mix(min(y.x, y.y), max(y.x, y.y), corner.y), mix(foot.y, foot.w, corner.z));
  int flags = int(info.y);
  vec3 base = palette[int(info.x) % 12];
  if ((flags & 1) != 0) base = mix(base, selectionColor, 0.65);
  if ((flags & 2) != 0) base = mix(base, hoverColor, 0.35);
  color = vec4(base, (flags & 1) != 0 ? 1.0 : dim);
  face = normal;
  world = p;
  lo = vec3(foot.x, min(y.x, y.y), foot.y);
  hi = vec3(foot.z, max(y.x, y.y), foot.w);
  gl_Position = abs(y.y - y.x) > 1e-6 ? matrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
flat in vec4 color;
flat in vec3 face, lo, hi;
in vec3 world;
out vec4 outColor;
${LIGHT_GLSL}
void main() {
  vec3 size = hi - lo;
  float bevel = min(0.014, 0.22 * min(size.x, min(size.y, size.z)));
  vec3 edge = world - clamp(world, lo + bevel, hi - bevel);
  vec3 n = dot(edge, edge) > 1e-10 ? edge : face;
  float base = mix(0.62, 1.0, smoothstep(0.0, 0.5, world.y - lo.y));
  vec3 lit = shaded(color.rgb, n, world) * mix(base, 1.0, step(1.0, ambient));
  outColor = vec4(lit * color.a, color.a);
}`;

/** The six faces: outward normal and the four corners in order. */
const FACES: [Vec3, Vec3[]][] = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
  [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
  [[0, 1, 0], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]]],
  [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
];

/** Corner and normal of 36 vertices, counter-clockwise from outside. */
function cube(): Float32Array {
  const out: number[] = [];
  for (const [normal, c] of FACES) for (const i of [0, 1, 2, 0, 2, 3]) out.push(...c[i]!, ...normal);
  return new Float32Array(out);
}

const toLinear = (c: Rgba): [number, number, number] => [linear(c[0]), linear(c[1]), linear(c[2])];

export function boxLayer(state: BoxState): Layer {
  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject;
  let mesh: WebGLBuffer;
  let instances: WebGLBuffer;
  let uploaded = -1;
  const at = new Map<string, WebGLUniformLocation | null>();

  const setup = (context: WebGL2RenderingContext): void => {
    gl = context;
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`box shader failed: ${gl.getProgramInfoLog(program)}`);
    at.clear();
    vao = gl.createVertexArray();
    mesh = gl.createBuffer();
    instances = gl.createBuffer();
    uploaded = -1;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferData(gl.ARRAY_BUFFER, cube(), gl.STATIC_DRAW);
    for (const [location, size, offset] of [[0, 3, 0], [1, 3, 12]] as const) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 24, offset);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    for (const [location, size, offset] of [[2, 4, 0], [3, 4, 16], [4, 2, 32]] as const) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, BOX_STRIDE * 4, offset);
      gl.vertexAttribDivisor(location, 1);
    }
  };

  return {
    gl(context, scene) {
      // After a context loss the old program is no longer one.
      if (context !== gl || !context.isProgram(program)) setup(context);
      const g = gl!;
      const u = (name: string): WebGLUniformLocation | null => {
        let location = at.get(name);
        if (location === undefined) at.set(name, (location = g.getUniformLocation(program!, name)));
        return location;
      };
      g.useProgram(program);
      g.bindVertexArray(vao);
      if (uploaded !== state.version) {
        uploaded = state.version;
        g.bindBuffer(g.ARRAY_BUFFER, instances);
        g.bufferData(g.ARRAY_BUFFER, state.data.subarray(0, state.count * BOX_STRIDE), g.DYNAMIC_DRAW);
      }
      g.uniformMatrix4fv(u("matrix"), false, scene.matrix);
      g.uniform1f(u("progress"), state.progress);
      setLight(g, program!, scene.matrix, { ...scene.look, "floor-glow": 0, gloss: scene.look?.gloss ?? 0, ambient: state.ambient });
      g.uniform1f(u("dim"), state.dim);
      g.uniform3fv(u("palette"), scene.palette.flatMap(toLinear));
      g.uniform3f(u("hoverColor"), ...toLinear(state.hover));
      g.uniform3f(u("selectionColor"), ...toLinear(state.selection));
      g.enable(g.CULL_FACE);
      g.drawArraysInstanced(g.TRIANGLES, 0, 36, state.count);
      g.disable(g.CULL_FACE);
      g.bindVertexArray(null);
    },
    canvas(ctx, scene) {
      const length = Math.hypot(...LIGHT);
      const faces: { depth: number; points: number[]; fill: Rgba; alpha: number }[] = [];
      const p: Vec3 = [0, 0, 0];
      const d = state.data;
      for (let i = 0; i < state.count; i++) {
        const o = i * BOX_STRIDE;
        const a = d[o + 4]! + (d[o + 6]! - d[o + 4]!) * state.progress;
        const b = d[o + 5]! + (d[o + 7]! - d[o + 5]!) * state.progress;
        if (Math.abs(b - a) < 1e-6) continue;
        const lo = [d[o]!, Math.min(a, b), d[o + 1]!], hi = [d[o + 2]!, Math.max(a, b), d[o + 3]!];
        const flags = d[o + 9]!;
        let base = scene.palette[d[o + 8]! % scene.palette.length]!;
        const mix = (to: Rgba, t: number): Rgba => base.map((v, k) => v + (to[k]! - v) * t) as Rgba;
        if (flags & BOX_SELECTED) base = mix(state.selection, 0.65);
        if (flags & BOX_HOVERED) base = mix(state.hover, 0.35);
        for (const [normal, corners] of FACES) {
          const points: number[] = [];
          let depth = 0;
          for (const c of corners) {
            if (!project(p, scene.matrix, c[0] ? hi[0]! : lo[0]!, c[1] ? hi[1]! : lo[1]!, c[2] ? hi[2]! : lo[2]!, scene.width, scene.height)) break;
            points.push(p[0], p[1]);
            depth += p[2];
          }
          if (points.length !== 8) continue;
          // Screen y points down, so a face turned to the camera has a negative area here.
          let area = 0;
          for (let k = 0; k < 8; k += 2) area += points[k]! * points[(k + 3) % 8]! - points[(k + 2) % 8]! * points[k + 1]!;
          if (area >= 0) continue;
          const light = Math.max(0, (normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]) / length);
          const shade = state.ambient + (1 - state.ambient) * light;
          // Shade in linear light, as the GPU does.
          const fill = base.map((v, k) => (k === 3 ? 1 : delinear(linear(v) * shade))) as Rgba;
          faces.push({ depth: depth / 4, points, fill, alpha: flags & BOX_SELECTED ? 1 : state.dim });
        }
      }
      faces.sort((x, y) => y.depth - x.depth);
      for (const face of faces) {
        ctx.globalAlpha = face.alpha;
        ctx.fillStyle = css(face.fill);
        ctx.beginPath();
        for (let k = 0; k < 8; k += 2) ctx.lineTo(face.points[k]!, face.points[k + 1]!);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    destroy() {
      if (!gl) return;
      gl.deleteProgram(program);
      gl.deleteBuffer(mesh);
      gl.deleteBuffer(instances);
      gl.deleteVertexArray(vao);
      gl = null;
    },
  };
}

const delinear = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
