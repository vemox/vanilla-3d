/** A lit height-field mesh, coloured by a three-stop colormap, a solid colour or a checker. */
import { project, type Vec3 } from "../core/math.ts";
import { css, linear, type Rgba } from "../core/theme.ts";
import { VERTEX, type Mesh } from "../geometry/grid.ts";
import type { Layer } from "./scene.ts";
import { LIGHT_GLSL, setLight } from "./webgl2/light.ts";
import { refine } from "../geometry/refine.ts";

export interface SurfaceState {
  mesh: Mesh;
  /** Raise when `mesh` changed. */
  version: number;
  fill: "colormap" | "solid" | "checker";
  /** Box y of the lowest and highest colormap colour. */
  ramp: [number, number];
  low: Rgba;
  mid: Rgba;
  high: Rgba;
  solid: Rgba;
  /** Alpha 0 draws no cell borders. */
  wire: Rgba;
  wireWidth: number;
  ambient: number;
}

/** Above this many cells the Canvas 2D fallback refuses. */
export const CANVAS_CELLS = 20_000;

const LIGHT: Vec3 = [0.15, 0.82, 0.55];

const VS = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 cell;
uniform mat4 matrix;
out vec3 n;
out vec2 uv;
out float height;
out vec3 world;
void main() {
  world = position;
  n = normal;
  uv = cell;
  height = position.y;
  gl_Position = matrix * vec4(position, 1.0);
}`;

/** Colours are mixed in sRGB, as in CSS gradients, then lit in linear space. */
const FS = `#version 300 es
precision highp float;
precision highp int;
in vec3 n;
in vec2 uv;
in float height;
in vec3 world;
uniform vec3 low, mid, high, solid;
uniform vec4 wire;
uniform vec2 ramp;
uniform float wireWidth;
uniform int fill;
out vec4 outColor;
vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
${LIGHT_GLSL}
void main() {
  float t = clamp((height - ramp.x) / max(ramp.y - ramp.x, 1e-6), 0.0, 1.0);
  vec3 base = t < 0.5 ? mix(low, mid, t * 2.0) : mix(mid, high, t * 2.0 - 1.0);
  if (fill == 1) base = solid;
  if (fill == 2) base = mod(floor(uv.x) + floor(uv.y), 2.0) < 0.5 ? solid : mid;
  vec3 color = shaded(toLinear(base), n, world);
  // Distance to the nearest cell border in pixels; drawn in the surface itself, so nothing z-fights.
  vec2 d = abs(fract(uv + 0.5) - 0.5) / max(fwidth(uv), vec2(1e-6));
  float line = clamp(wireWidth * 0.5 - min(d.x, d.y) + 0.5, 0.0, 1.0) * wire.a;
  outColor = vec4(mix(color, toLinear(wire.rgb), line), 1.0);
}`;

export function surfaceLayer(state: SurfaceState): Layer {
  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject;
  let vertices: WebGLBuffer;
  let indices: WebGLBuffer;
  let uploaded = -1;
  let count = 0;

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
      throw new Error(`surface shader failed: ${gl.getProgramInfoLog(program)}`);
    vao = gl.createVertexArray();
    vertices = gl.createBuffer();
    indices = gl.createBuffer();
    uploaded = -1;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    for (const [location, size, offset] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]] as const) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, VERTEX * 4, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  };

  return {
    gl(context, scene) {
      if (context !== gl || !context.isProgram(program)) setup(context);
      const g = gl!;
      const u = (name: string): WebGLUniformLocation | null => g.getUniformLocation(program!, name);
      g.useProgram(program);
      g.bindVertexArray(vao);
      if (uploaded !== state.version) {
        uploaded = state.version;
        g.bindBuffer(g.ARRAY_BUFFER, vertices);
        const fine = refine(state.mesh);
        count = fine.indices.length;
        g.bufferData(g.ARRAY_BUFFER, fine.vertices, g.DYNAMIC_DRAW);
        g.bufferData(g.ELEMENT_ARRAY_BUFFER, fine.indices, g.DYNAMIC_DRAW);
      }
      g.uniformMatrix4fv(u("matrix"), false, scene.matrix);
      g.uniform3f(u("low"), state.low[0], state.low[1], state.low[2]);
      g.uniform3f(u("mid"), state.mid[0], state.mid[1], state.mid[2]);
      g.uniform3f(u("high"), state.high[0], state.high[1], state.high[2]);
      g.uniform3f(u("solid"), state.solid[0], state.solid[1], state.solid[2]);
      setLight(g, program!, scene.matrix, { ...scene.look, "floor-glow": 0, gloss: (scene.look?.gloss ?? 0) * 0.22, ambient: state.ambient });
      g.uniform4f(u("wire"), ...state.wire);
      g.uniform2f(u("ramp"), ...state.ramp);
      g.uniform1f(u("wireWidth"), state.wireWidth * (scene.samples ?? 1));
      g.uniform1i(u("fill"), state.fill === "colormap" ? 0 : state.fill === "solid" ? 1 : 2);
      g.drawElements(g.TRIANGLES, count, g.UNSIGNED_INT, 0);
      g.bindVertexArray(null);
    },
    canvas(ctx, scene) {
      const { vertices: v, indices: index } = state.mesh;
      if (index.length / 6 > CANVAS_CELLS) {
        ctx.fillStyle = css(state.solid);
        ctx.fillText(`WebGL2 is needed to draw more than ${CANVAS_CELLS} cells`, 12, 20);
        return;
      }
      const length = Math.hypot(...LIGHT);
      const p: Vec3 = [0, 0, 0];
      const faces: { depth: number; points: number[]; color: string }[] = [];
      for (let t = 0; t < index.length; t += 3) {
        const points: number[] = [];
        let depth = 0, y = 0, lit = 0, cell = 0;
        for (let k = 0; k < 3; k++) {
          const o = index[t + k]! * VERTEX;
          if (!project(p, scene.matrix, v[o]!, v[o + 1]!, v[o + 2]!, scene.width, scene.height)) break;
          points.push(p[0], p[1]);
          depth += p[2] / 3;
          y += v[o + 1]! / 3;
          lit += (v[o + 3]! * LIGHT[0] + v[o + 4]! * LIGHT[1] + v[o + 5]! * LIGHT[2]) / length / 3;
          cell = k === 0 ? v[o + 6]! + v[o + 7]! : Math.min(cell, v[o + 6]! + v[o + 7]!);
        }
        if (points.length !== 6) continue;
        const s = Math.min(1, Math.max(0, (y - state.ramp[0]) / (state.ramp[1] - state.ramp[0] || 1)));
        const [a, b, f] = s < 0.5 ? [state.low, state.mid, s * 2] : [state.mid, state.high, s * 2 - 1];
        let base = a.map((c, k) => c + (b[k]! - c) * f) as Rgba;
        if (state.fill === "solid") base = state.solid;
        if (state.fill === "checker") base = cell % 2 === 0 ? state.solid : state.mid;
        const shade = state.ambient + (1 - state.ambient) * Math.abs(lit);
        const color = base.map((c, k) => (k === 3 ? 1 : delinear(linear(c) * shade))) as Rgba;
        faces.push({ depth, points, color: css(color) });
      }
      faces.sort((a, b) => b.depth - a.depth);
      ctx.lineJoin = "round";
      ctx.lineWidth = 1;
      for (const face of faces) {
        ctx.fillStyle = ctx.strokeStyle = face.color;
        ctx.beginPath();
        for (let k = 0; k < 6; k += 2) ctx.lineTo(face.points[k]!, face.points[k + 1]!);
        ctx.closePath();
        ctx.fill();
        // Closes the hairline seams that anti-aliasing leaves between neighbours.
        ctx.stroke();
      }
    },
    destroy() {
      if (!gl) return;
      gl.deleteProgram(program);
      gl.deleteBuffer(vertices);
      gl.deleteBuffer(indices);
      gl.deleteVertexArray(vao);
      gl = null;
    },
  };
}

const delinear = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
