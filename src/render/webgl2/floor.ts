import { mat4, type Mat4 } from "../../core/math.ts";

const SIZE = 256;
const REACH = 1.45;

const VS = `#version 300 es
uniform mat4 matrix;
out vec2 uv;
void main() {
  vec2 corner = vec2(gl_VertexID % 2, gl_VertexID / 2);
  uv = corner;
  vec2 p = (corner * 2.0 - 1.0) * ${REACH};
  gl_Position = matrix * vec4(p.x, -1.003, p.y, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
uniform float strength, paper;
out vec4 outColor;
void main() {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398 + 0.39;
    vec2 d = vec2(cos(a), sin(a));
    sum += textureLod(source, uv + d * 0.012, 2.0) * 0.05;
    sum += textureLod(source, uv + d * 0.035, 3.5) * 0.045;
    sum += textureLod(source, uv + d * 0.07, 5.0) * 0.03;
  }
  float edge = smoothstep(0.0, 0.16, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
  float fade = strength * edge;
  outColor = paper > 0.5
    ? vec4(sum.rgb * 0.14, sum.a * 0.42) * fade
    : vec4(sum.rgb * 0.55, sum.a * 0.2) * fade;
}`;

export const FLAT: Mat4 = mat4();
FLAT.set([1 / REACH, 0, 0, 0, 0, 0, 0, 0, 0, 1 / REACH, 0, 0, 0, 0, 0, 1]);

export interface Floor {
  readonly size: number;
  capture(draw: () => void): void;
  paint(matrix: Mat4, strength: number, paper: boolean): void;
}

export function floor(gl: WebGL2RenderingContext, program: WebGLProgram): Floor {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, 9, gl.SRGB8_ALPHA8, SIZE, SIZE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  const vao = gl.createVertexArray();
  const matrixAt = gl.getUniformLocation(program, "matrix");
  const strengthAt = gl.getUniformLocation(program, "strength");
  const paperAt = gl.getUniformLocation(program, "paper");
  return {
    size: SIZE,
    capture(draw) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, SIZE, SIZE);
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      draw();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    paint(matrix, strength, paper) {
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniformMatrix4fv(matrixAt, false, matrix);
      gl.uniform1f(strengthAt, strength);
      gl.uniform1f(paperAt, paper ? 1 : 0);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
      gl.bindVertexArray(null);
    },
  };
}

export const FLOOR_SHADERS: [string, string] = [VS, FS];
