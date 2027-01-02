import { project, type Vec3 } from "../core/math.ts";
import { css, type Rgba } from "../core/theme.ts";
import type { Layer, Scene } from "./scene.ts";
import { LIGHT_GLSL, setLight, SPHERE_GLSL } from "./webgl2/light.ts";

export const TRIANGLE_STRIDE = 11;
export const SEGMENT_STRIDE = 11;
export const DOT_STRIDE = 9;

export interface MarkBuffers {
  triangles: Float32Array;
  opaque: number;
  segments: Float32Array;
  dots: Float32Array;
  version: number;
  dpr: number;
}

const CANVAS_LIMIT = 40_000;

const TRIANGLE_VS = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec4 color;
layout(location=2) in float lit;
layout(location=3) in vec3 normal;
uniform mat4 matrix;
out vec3 world;
out vec4 tint;
out float light;
out vec3 smoothed;
void main() {
  smoothed = normal;
  world = position;
  tint = color;
  light = lit;
  gl_Position = matrix * vec4(position, 1.0);
}`;

const HEAD = `#version 300 es
precision highp float;
vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
out vec4 outColor;
`;

const TRIANGLE_FS = `${HEAD}
in vec3 world;
in vec4 tint;
in float light;
in vec3 smoothed;
${LIGHT_GLSL}
void main() {
  vec3 flat_ = cross(dFdx(world), dFdy(world));
  vec3 n = dot(smoothed, smoothed) > 1e-16 ? smoothed : flat_;
  vec3 color = light > 0.5 ? shaded(toLinear(tint.rgb), n, world) : toLinear(tint.rgb);
  outColor = vec4(color * tint.a, tint.a);
}`;

const SEGMENT_VS = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec3 start;
layout(location=2) in vec3 end;
layout(location=3) in vec4 color;
layout(location=4) in float width;
uniform mat4 matrix;
uniform vec2 viewport;
uniform float dpr;
out vec2 uv;
flat out float len;
flat out float half_;
flat out vec4 tint;
void main() {
  vec4 a = matrix * vec4(start, 1.0), b = matrix * vec4(end, 1.0);
  vec2 delta = (b.xy / b.w - a.xy / a.w) * viewport * 0.5;
  len = length(delta);
  vec2 dir = len > 1e-4 ? delta / len : vec2(1.0, 0.0);
  half_ = width * dpr * 0.5;
  float reach = half_ + 1.0;
  uv = vec2(corner.x < 0.0 ? -reach : len + reach, corner.y * reach);
  vec4 p = corner.x < 0.0 ? a : b;
  p.xy += (dir * corner.x * reach + vec2(-dir.y, dir.x) * uv.y) * 2.0 / viewport * p.w;
  tint = color;
  gl_Position = p;
}`;

const SEGMENT_FS = `${HEAD}
in vec2 uv;
flat in float len;
flat in float half_;
flat in vec4 tint;
uniform float core;
void main() {
  float past = max(max(-uv.x, uv.x - len), 0.0);
  float gap = half_ - length(vec2(past, uv.y));
  float alpha = clamp(gap / max(fwidth(gap), 1e-4) + 0.5, 0.0, 1.0) * tint.a;
  if (alpha <= 0.01 || alpha < core) discard;
  outColor = vec4(toLinear(tint.rgb) * alpha, alpha);
}`;

const DOT_VS = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec3 position;
layout(location=2) in vec4 color;
layout(location=3) in float size;
layout(location=4) in float shape;
uniform mat4 matrix;
uniform vec2 viewport;
uniform float dpr;
out vec2 uv;
flat out float radius;
flat out float kind;
flat out vec4 tint;
void main() {
  vec4 p = matrix * vec4(position, 1.0);
  radius = size * dpr * 0.5;
  uv = corner * (radius + 1.0);
  p.xy += uv * 2.0 / viewport * p.w;
  tint = color;
  kind = shape;
  gl_Position = p;
}`;

const DOT_FS = `${HEAD}
in vec2 uv;
flat in float radius;
flat in float kind;
flat in vec4 tint;
uniform float core;
${SPHERE_GLSL}
void main() {
  float d = kind == 1.0 ? max(abs(uv.x), abs(uv.y)) : length(uv);
  float alpha = clamp((radius - d) / max(fwidth(d), 1e-4) + 0.5, 0.0, 1.0) * tint.a;
  if (kind == 2.0) alpha = tint.a * exp(-4.0 * d * d / max(radius * radius, 1.0));
  if (alpha <= 0.01 || alpha < core) discard;
  vec3 color = toLinear(tint.rgb);
  if (kind == 0.0) color = sphered(color, uv / max(radius, 1.0));
  outColor = vec4(color * alpha, alpha);
}`;

interface Program {
  handle: WebGLProgram;
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
}

function program(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const handle = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(`mark shader failed: ${gl.getProgramInfoLog(handle)}`);
  return { handle, vao: gl.createVertexArray(), buffer: gl.createBuffer() };
}

function attributes(gl: WebGL2RenderingContext, stride: number, sizes: readonly number[], first: number, divisor: number): void {
  let offset = 0;
  sizes.forEach((size, i) => {
    gl.enableVertexAttribArray(first + i);
    gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride * 4, offset * 4);
    gl.vertexAttribDivisor(first + i, divisor);
    offset += size;
  });
}

const rgba = (data: Float32Array, at: number): Rgba => [data[at]!, data[at + 1]!, data[at + 2]!, data[at + 3]!];

export function markLayer(state: MarkBuffers): Layer {
  let gl: WebGL2RenderingContext | null = null;
  let triangles: Program, segments: Program, dots: Program;
  let quad: WebGLBuffer;
  let uploaded = -1;

  const setup = (context: WebGL2RenderingContext): void => {
    gl = context;
    triangles = program(context, TRIANGLE_VS, TRIANGLE_FS);
    segments = program(context, SEGMENT_VS, SEGMENT_FS);
    dots = program(context, DOT_VS, DOT_FS);
    quad = context.createBuffer();
    context.bindBuffer(context.ARRAY_BUFFER, quad);
    context.bufferData(context.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), context.STATIC_DRAW);
    context.bindVertexArray(triangles.vao);
    context.bindBuffer(context.ARRAY_BUFFER, triangles.buffer);
    attributes(context, TRIANGLE_STRIDE, [3, 4, 1, 3], 0, 0);
    for (const [target, stride, sizes] of [[segments, SEGMENT_STRIDE, [3, 3, 4, 1]], [dots, DOT_STRIDE, [3, 4, 1, 1]]] as const) {
      context.bindVertexArray(target.vao);
      context.bindBuffer(context.ARRAY_BUFFER, quad);
      attributes(context, 2, [2], 0, 0);
      context.bindBuffer(context.ARRAY_BUFFER, target.buffer);
      attributes(context, stride, sizes, 1, 1);
    }
    uploaded = -1;
  };

  const faces = (scene: Scene): { depth: number; paint(ctx: CanvasRenderingContext2D): void }[] => {
    const out: { depth: number; paint(ctx: CanvasRenderingContext2D): void }[] = [];
    const { width: w, height: h, matrix } = scene;
    const a: Vec3 = [0, 0, 0], b: Vec3 = [0, 0, 0], c: Vec3 = [0, 0, 0];
    const see = (p: Vec3, data: Float32Array, at: number): boolean => project(p, matrix, data[at]!, data[at + 1]!, data[at + 2]!, w, h);
    const t = state.triangles;
    for (let i = 0; i < t.length; i += TRIANGLE_STRIDE * 3) {
      if (!see(a, t, i) || !see(b, t, i + TRIANGLE_STRIDE) || !see(c, t, i + TRIANGLE_STRIDE * 2)) continue;
      const points = [a[0], a[1], b[0], b[1], c[0], c[1]];
      const color = css(rgba(t, i + 3));
      out.push({
        depth: (a[2] + b[2] + c[2]) / 3,
        paint(ctx) {
          ctx.fillStyle = color;
          ctx.beginPath();
          for (let k = 0; k < 6; k += 2) ctx.lineTo(points[k]!, points[k + 1]!);
          ctx.fill();
        },
      });
    }
    const s = state.segments;
    for (let i = 0; i < s.length; i += SEGMENT_STRIDE) {
      if (!see(a, s, i) || !see(b, s, i + 3)) continue;
      const [x0, y0, x1, y1] = [a[0], a[1], b[0], b[1]];
      const color = css(rgba(s, i + 6)), width = s[i + 10]! * state.dpr;
      out.push({
        depth: (a[2] + b[2]) / 2,
        paint(ctx) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        },
      });
    }
    const d = state.dots;
    for (let i = 0; i < d.length; i += DOT_STRIDE) {
      if (!see(a, d, i)) continue;
      const [x, y] = [a[0], a[1]];
      const color = css(rgba(d, i + 3)), radius = (d[i + 7]! * state.dpr) / 2, square = d[i + 8] === 1;
      out.push({
        depth: a[2],
        paint(ctx) {
          ctx.fillStyle = color;
          ctx.beginPath();
          if (square) ctx.rect(x - radius, y - radius, radius * 2, radius * 2);
          else ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }
    return out;
  };

  return {
    gl(context, scene) {
      if (context !== gl || !context.isProgram(triangles.handle)) setup(context);
      const g = gl!;
      if (uploaded !== state.version) {
        uploaded = state.version;
        for (const [target, data] of [[triangles, state.triangles], [segments, state.segments], [dots, state.dots]] as const) {
          g.bindBuffer(g.ARRAY_BUFFER, target.buffer);
          g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW);
        }
      }
      const use = (target: Program): void => {
        g.useProgram(target.handle);
        g.bindVertexArray(target.vao);
        g.uniformMatrix4fv(g.getUniformLocation(target.handle, "matrix"), false, scene.matrix);
        g.uniform2f(g.getUniformLocation(target.handle, "viewport"), scene.width, scene.height);
        g.uniform1f(g.getUniformLocation(target.handle, "dpr"), state.dpr);
        setLight(g, target.handle, scene.matrix, scene.look);
      };
      const count = state.triangles.length / TRIANGLE_STRIDE;
      if (count) {
        use(triangles);
        g.enable(g.POLYGON_OFFSET_FILL);
        g.polygonOffset(1, 1);
        g.drawArrays(g.TRIANGLES, 0, state.opaque);
        g.disable(g.POLYGON_OFFSET_FILL);
      }
      const sprites = (target: Program, instances: number): void => {
        if (!instances) return;
        use(target);
        const core = g.getUniformLocation(target.handle, "core");
        g.colorMask(false, false, false, false);
        g.uniform1f(core, 0.99);
        g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, instances);
        g.colorMask(true, true, true, true);
        g.depthMask(false);
        g.uniform1f(core, 0);
        g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, instances);
        g.depthMask(true);
      };
      sprites(segments, state.segments.length / SEGMENT_STRIDE);
      sprites(dots, state.dots.length / DOT_STRIDE);
      if (count > state.opaque) {
        use(triangles);
        g.depthMask(false);
        g.drawArrays(g.TRIANGLES, state.opaque, count - state.opaque);
        g.depthMask(true);
      }
      g.bindVertexArray(null);
    },
    canvas(ctx, scene) {
      const total = state.triangles.length / (TRIANGLE_STRIDE * 3) + state.segments.length / SEGMENT_STRIDE + state.dots.length / DOT_STRIDE;
      if (total > CANVAS_LIMIT) {
        ctx.fillStyle = css(rgba(state.dots.length ? state.dots : state.triangles, 3));
        ctx.fillText(`WebGL2 is needed to draw more than ${CANVAS_LIMIT} marks`, 12, 20);
        return;
      }
      for (const face of faces(scene).sort((p, q) => q.depth - p.depth)) face.paint(ctx);
    },
    destroy() {
      if (!gl) return;
      for (const p of [triangles, segments, dots]) {
        gl.deleteProgram(p.handle);
        gl.deleteBuffer(p.buffer);
        gl.deleteVertexArray(p.vao);
      }
      gl.deleteBuffer(quad);
      gl = null;
    },
  };
}
