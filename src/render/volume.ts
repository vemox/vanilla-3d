import { invert, mat4, project, type Vec3 } from "../core/math.ts";
import { css, type Rgba, type Style } from "../core/theme.ts";
import { reader, type VolumeRow } from "../geometry/volume.ts";
import type { Layer, Scene } from "./scene.ts";

export type VolumeMode = "composite" | "maximum" | "window";

export interface VolumeLook {
  mode: VolumeMode;
  opacity?: number;
  window?: [number, number];
}

export interface VolumeLayer extends Layer {
  set(rows: readonly VolumeRow[], style: Style, look: VolumeLook): void;
}

interface Volume {
  dims: [number, number, number];
  bytes: Uint8Array;
  half: Vec3;
}

const VS = `#version 300 es
out vec2 ndc;
void main() {
  ndc = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 ndc;
out vec4 outColor;
uniform mat4 inverse_;
uniform sampler3D data;
uniform vec3 half_;
uniform vec3 low;
uniform vec3 mid;
uniform vec3 high;
uniform int mode;
uniform float opacity;
uniform vec2 window_;
vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 ramp(float t) {
  return t < 0.5 ? mix(low, mid, t * 2.0) : mix(mid, high, t * 2.0 - 1.0);
}
void main() {
  vec4 a = inverse_ * vec4(ndc, -1.0, 1.0);
  vec4 b = inverse_ * vec4(ndc, 1.0, 1.0);
  vec3 origin = a.xyz / a.w;
  vec3 ray = normalize(b.xyz / b.w - origin);
  vec3 t0 = (-half_ - origin) / ray, t1 = (half_ - origin) / ray;
  vec3 lo = min(t0, t1), hi = max(t0, t1);
  float near = max(max(lo.x, lo.y), max(lo.z, 0.0)), far = min(hi.x, min(hi.y, hi.z));
  if (near >= far) discard;
  float step_ = (far - near) / 160.0;
  vec4 sum = vec4(0.0);
  float peak = 0.0;
  for (int i = 0; i < 160; i++) {
    vec3 p = origin + ray * (near + (float(i) + 0.5) * step_);
    float v = texture(data, p / (half_ * 2.0) + 0.5).r;
    if (mode == 2) v = clamp((v - window_.x) / max(window_.y - window_.x, 1e-4), 0.0, 1.0);
    if (mode == 1) {
      peak = max(peak, v);
      continue;
    }
    float alpha = 1.0 - pow(1.0 - clamp(v * v * opacity, 0.0, 0.99), step_ * 8.0);
    sum += (1.0 - sum.a) * vec4(toLinear(ramp(v)) * alpha, alpha);
    if (sum.a > 0.98) break;
  }
  if (mode == 1) sum = vec4(toLinear(ramp(peak)) * peak, peak);
  if (sum.a <= 0.005) discard;
  outColor = sum;
}`;

export function volumeLayer(): VolumeLayer {
  let volumes: Volume[] = [];
  let colors: Rgba[][] = [];
  let look: VolumeLook = { mode: "composite" };
  let version = 0;
  let uploaded = -1;
  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let textures: WebGLTexture[] = [];
  const inverse = mat4();

  const set = (rows: readonly VolumeRow[], style: Style, next: VolumeLook): void => {
    const widest = Math.max(1, ...rows.flatMap((r) => r.dims.map((d, a) => (d - 1) * (r.spacing?.[a] ?? 1))));
    volumes = rows.slice(0, 3).map((row) => {
      const { min, max } = reader(row);
      const bytes = new Uint8Array(row.values.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.round((((row.values[i]! - min) / (max - min || 1)) || 0) * 255);
      return { dims: row.dims, bytes, half: row.dims.map((d, a) => (((d - 1) * (row.spacing?.[a] ?? 1)) / widest) * 1.25) as Vec3 };
    });
    colors = volumes.map((_, i) => {
      if (next.mode === "window") return [style.background, style["axis-color"], style.foreground];
      if (volumes.length === 1) return [style["colormap-low"], style["colormap-mid"], style["colormap-high"]];
      const tint = style[`series-${i + 1}` as "series-1"];
      return [tint, tint, tint];
    });
    look = next;
    version++;
  };

  const setup = (context: WebGL2RenderingContext): void => {
    gl = context;
    program = context.createProgram();
    for (const [type, source] of [[context.VERTEX_SHADER, VS], [context.FRAGMENT_SHADER, FS]] as const) {
      const shader = context.createShader(type)!;
      context.shaderSource(shader, source);
      context.compileShader(shader);
      context.attachShader(program, shader);
      context.deleteShader(shader);
    }
    context.linkProgram(program);
    if (!context.getProgramParameter(program, context.LINK_STATUS) && !context.isContextLost())
      throw new Error(`volume shader failed: ${context.getProgramInfoLog(program)}`);
    vao = context.createVertexArray();
    textures = [];
    uploaded = -1;
  };

  const upload = (context: WebGL2RenderingContext): void => {
    for (const texture of textures) context.deleteTexture(texture);
    textures = volumes.map((volume) => {
      const texture = context.createTexture();
      context.bindTexture(context.TEXTURE_3D, texture);
      context.pixelStorei(context.UNPACK_ALIGNMENT, 1);
      context.texImage3D(context.TEXTURE_3D, 0, context.R8, ...volume.dims, 0, context.RED, context.UNSIGNED_BYTE, volume.bytes);
      for (const axis of [context.TEXTURE_WRAP_S, context.TEXTURE_WRAP_T, context.TEXTURE_WRAP_R])
        context.texParameteri(context.TEXTURE_3D, axis, context.CLAMP_TO_EDGE);
      context.texParameteri(context.TEXTURE_3D, context.TEXTURE_MIN_FILTER, context.LINEAR);
      context.texParameteri(context.TEXTURE_3D, context.TEXTURE_MAG_FILTER, context.LINEAR);
      return texture;
    });
    uploaded = version;
  };

  return {
    set,
    heavy: true,
    gl(context: WebGL2RenderingContext, scene: Scene): void {
      if (gl !== context || !context.isProgram(program)) setup(context);
      if (uploaded !== version) upload(context);
      if (!volumes.length || !invert(inverse, scene.matrix)) return;
      context.useProgram(program);
      context.bindVertexArray(vao);
      context.depthMask(false);
      context.activeTexture(context.TEXTURE0);
      const u = (name: string) => context.getUniformLocation(program!, name);
      context.uniformMatrix4fv(u("inverse_"), false, inverse);
      context.uniform1i(u("data"), 0);
      context.uniform1i(u("mode"), look.mode === "composite" ? 0 : look.mode === "maximum" ? 1 : 2);
      context.uniform1f(u("opacity"), look.opacity ?? 0.6);
      context.uniform2f(u("window_"), ...(look.window ?? [0, 1]));
      volumes.forEach((volume, i) => {
        context.bindTexture(context.TEXTURE_3D, textures[i]!);
        context.uniform3f(u("half_"), ...volume.half);
        (["low", "mid", "high"] as const).forEach((name, k) => context.uniform3f(u(name), colors[i]![k]![0], colors[i]![k]![1], colors[i]![k]![2]));
        context.drawArrays(context.TRIANGLES, 0, 3);
      });
      context.bindTexture(context.TEXTURE_3D, null);
      context.depthMask(true);
    },
    canvas(ctx: CanvasRenderingContext2D, scene: Scene): void {
      const p: Vec3 = [0, 0, 0];
      volumes.forEach((volume, v) => {
        const [nx, ny, nz] = volume.dims;
        const step = Math.max(1, Math.ceil(Math.cbrt(volume.bytes.length / 6000)));
        const dots: [number, number, number, number][] = [];
        for (let k = 0; k < nz; k += step)
          for (let j = 0; j < ny; j += step)
            for (let i = 0; i < nx; i += step) {
              const value = volume.bytes[i + nx * (j + ny * k)]! / 255;
              if (value < 0.25) continue;
              const at = [i / (nx - 1), j / (ny - 1), k / (nz - 1)].map((t, a) => (t * 2 - 1) * volume.half[a]!);
              if (project(p, scene.matrix, at[0]!, at[1]!, at[2]!, scene.width, scene.height)) dots.push([p[0], p[1], p[2], value]);
            }
        const size = (scene.height / Math.max(nx, ny, nz)) * step * 0.5;
        for (const [x, y, , value] of dots.sort((a, b) => b[2] - a[2])) {
          const color = colors[v]![value < 0.34 ? 0 : value < 0.67 ? 1 : 2]!;
          ctx.fillStyle = css([color[0], color[1], color[2], value * value * 0.5]);
          ctx.fillRect(x - size / 2, y - size / 2, size, size);
        }
      });
    },
    destroy(): void {
      if (!gl) return;
      for (const texture of textures) gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.deleteVertexArray(vao);
      textures = [];
      gl = null;
    },
  };
}
