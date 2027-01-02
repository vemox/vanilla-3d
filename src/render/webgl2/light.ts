import { invert, mat4, type Mat4 } from "../../core/math.ts";
import { linear, type Rgba } from "../../core/theme.ts";

export interface Look {
  ambient: number;
  gloss: number;
  "floor-glow": number;
  "light-azimuth"?: number;
  "light-elevation"?: number;
  "light-color"?: Rgba;
  shininess?: number;
  "rim-light"?: number;
}

export const PLAIN: Look = { ambient: 1, gloss: 0, "floor-glow": 0 };

export const LIGHT_GLSL = `
uniform vec3 eye, lampColor;
uniform mat3 lamp;
uniform float ambient, gloss, sharp, edge;
vec3 shaded(vec3 base, vec3 normal, vec3 at) {
  vec3 v = normalize(eye - at);
  vec3 n = normalize(normal);
  if (dot(n, v) < 0.0) n = -n;
  vec3 l = normalize(lamp * vec3(0.15, 0.82, 0.55) + v * 0.35);
  float facing = max(dot(n, v), 0.0);
  vec3 shade = ambient + (1.0 - ambient) * (0.78 * max(dot(n, l), 0.0) + 0.34 * facing) * lampColor;
  float high = max(dot(n, normalize(l + v)), 0.0);
  float shine = pow(high, 64.0 * sharp) * 0.55 + pow(high, 10.0 * sharp) * 0.07;
  float rim = pow(1.0 - facing, 5.0) * 0.28 * edge;
  return base * shade + (shine * lampColor + mix(base, vec3(1.0), 0.35) * rim) * gloss * (1.0 - ambient) * 1.4;
}`;

export const SPHERE_GLSL = `
uniform vec3 lampColor;
uniform mat3 lamp;
uniform float ambient, gloss, sharp, edge;
vec3 sphered(vec3 base, vec2 p) {
  vec3 n = vec3(p, sqrt(max(1.0 - dot(p, p), 0.0)));
  vec3 l = normalize(lamp * vec3(-0.4, 0.6, 0.7));
  vec3 shade = ambient + (1.0 - ambient) * (0.9 * max(dot(n, l), 0.0) + 0.28 * n.z) * lampColor;
  float high = max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0);
  float shine = pow(high, 40.0 * sharp) * 0.9 + pow(high, 8.0 * sharp) * 0.1;
  float rim = pow(1.0 - n.z, 3.0) * 0.25 * edge;
  return base * shade + (shine * lampColor + mix(base, vec3(1.0), 0.35) * rim) * gloss * (1.0 - ambient) * 1.4;
}`;

const inverse = mat4();

export function setLight(gl: WebGL2RenderingContext, program: WebGLProgram, matrix: Mat4, look: Look = PLAIN): void {
  const seen = invert(inverse, matrix) && Math.abs(inverse[11]!) > 1e-9;
  gl.uniform3f(
    gl.getUniformLocation(program, "eye"),
    seen ? inverse[8]! / inverse[11]! : 0,
    seen ? inverse[9]! / inverse[11]! : 10,
    seen ? inverse[10]! / inverse[11]! : 0,
  );
  gl.uniform1f(gl.getUniformLocation(program, "ambient"), look.ambient);
  gl.uniform1f(gl.getUniformLocation(program, "gloss"), look.gloss);
  gl.uniform1f(gl.getUniformLocation(program, "sharp"), look["shininess"] ?? 1);
  gl.uniform1f(gl.getUniformLocation(program, "edge"), look["rim-light"] ?? 1);
  const [r, g, b] = look["light-color"] ?? [1, 1, 1, 1];
  gl.uniform3f(gl.getUniformLocation(program, "lampColor"), linear(r), linear(g), linear(b));
  const turn = ((look["light-azimuth"] ?? 0) * Math.PI) / 180, lift = ((look["light-elevation"] ?? 0) * Math.PI) / 180;
  const ca = Math.cos(turn), sa = Math.sin(turn), ce = Math.cos(lift), se = Math.sin(lift);
  gl.uniformMatrix3fv(gl.getUniformLocation(program, "lamp"), false, [ca, 0, -sa, -sa * se, ce, -ca * se, sa * ce, se, ca * ce]);
}
