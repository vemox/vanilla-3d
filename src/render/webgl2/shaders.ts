import { SPHERE_GLSL } from "./light.ts";

export const POINT_VS: string = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec3 position;
layout(location=2) in float size;
layout(location=3) in uvec2 meta;
uniform mat4 matrix;
uniform vec3 center, scale;
uniform vec2 viewport;
uniform vec3 palette[12];
uniform float pointSize, dim, ringWidth;
uniform int ring;
uniform vec4 ringColor;
out vec2 uv;
out float radius;
flat out vec4 color;
void main() {
  uint flags = meta.y;
  radius = pointSize * size * 0.5 + (ring == 1 ? ringWidth * 2.0 : 0.0);
  vec4 clip = matrix * vec4((position - center) * scale, 1.0);
  uv = corner * (radius + 1.0);
  clip.xy += uv * 2.0 / viewport * clip.w;
  color = ring == 1 ? ringColor : vec4(palette[int(meta.x) % 12], (flags & 2u) != 0u ? 1.0 : dim);
  gl_Position = (flags & 1u) != 0u ? clip : vec4(2.0, 2.0, 2.0, 1.0);
}`;

/** Pass 0 writes the opaque core with depth, pass 1 blends the anti-aliased rim without depth. */
export const POINT_FS: string = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
in float radius;
flat in vec4 color;
uniform int pass, ring;
uniform float ringWidth, rim;
uniform vec3 rimColor;
out vec4 outColor;
${SPHERE_GLSL}
void main() {
  float d = length(uv);
  float px = max(fwidth(d), 1e-4);
  float coverage = clamp((radius - d) / px + 0.5, 0.0, 1.0);
  if (ring == 1) coverage *= clamp((d - (radius - ringWidth)) / px + 0.5, 0.0, 1.0);
  float alpha = coverage * color.a;
  if (alpha <= 0.0 || (ring == 0 && (pass == 0) != (alpha >= 1.0))) discard;
  float edge = ring == 0 && rim > 0.0 && radius > rim * 4.0 ? clamp((d - (radius - rim)) / px + 0.5, 0.0, 1.0) : 0.0;
  vec3 body = ring == 0 ? sphered(color.rgb, uv / max(radius - (edge > 0.0 ? rim : 0.0), 1.0)) : color.rgb;
  outColor = vec4(mix(body, rimColor, edge) * alpha, alpha);
}`;

export const LINE_VS: string = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec3 start;
layout(location=2) in vec3 end;
uniform mat4 matrix;
uniform vec2 viewport;
uniform float width, cap;
out float across, along;
flat out float len;
void main() {
  vec4 a = matrix * vec4(start, 1.0), b = matrix * vec4(end, 1.0);
  vec2 delta = (b.xy / b.w - a.xy / a.w) * viewport * 0.5;
  len = length(delta);
  vec2 dir = len > 1e-4 ? delta / len : vec2(1.0, 0.0);
  vec4 p = corner.x < 0.0 ? a : b;
  // Round caps reach half a width past each end.
  float reach = cap * (width * 0.5 + 1.0);
  along = corner.x < 0.0 ? -reach : len + reach;
  across = corner.y * (width * 0.5 + 1.0);
  p.xy += (vec2(-dir.y, dir.x) * across + dir * corner.x * reach) * 2.0 / viewport * p.w;
  gl_Position = p;
}`;

export const LINE_FS: string = `#version 300 es
precision highp float;
precision highp int;
in float across, along;
flat in float len;
uniform float width, cap;
uniform int pass;
uniform vec4 color;
out vec4 outColor;
void main() {
  float past = max(max(-along, along - len), 0.0) * cap;
  float gap = width * 0.5 - length(vec2(past, across));
  float alpha = clamp(gap / max(fwidth(gap), 1e-4) + 0.5, 0.0, 1.0) * color.a;
  // Solid lines: pass 0 writes the core with depth, pass 1 the rim without.
  if (alpha <= 0.0 || (cap > 0.0 && (pass == 0) != (alpha >= 1.0))) discard;
  outColor = vec4(color.rgb * alpha, alpha);
}`;

export const COPY_VS: string = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

/** Linear to sRGB. The source texture is sRGB, so sampling returns linear values and filters in linear light. */
export const COPY_FS: string = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform vec2 offset, ratio;
out vec4 outColor;
void main() {
  vec3 c = textureLod(source, (gl_FragCoord.xy - offset) * ratio, 0.0).rgb;
  outColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)), 1.0);
}`;

export const CLOUD_VS: string = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in uint kind;
uniform mat4 matrix;
uniform vec3 offset, span, back;
uniform vec3 palette[12], ramp[3];
uniform float size, fog;
uniform int ramped;
flat out vec3 color;
void main() {
  gl_Position = kind == 65535u ? vec4(2.0, 2.0, 2.0, 1.0) : matrix * vec4(position * span + offset, 1.0);
  gl_PointSize = size;
  float t = 0.12 + 0.88 * position.y;
  vec3 base = ramped == 1 ? (t < 0.5 ? mix(ramp[0], ramp[1], t * 2.0) : mix(ramp[1], ramp[2], t * 2.0 - 1.0)) : palette[int(kind) % 12];
  float away = clamp((gl_Position.w - matrix[3][3] + 1.7) / 3.4, 0.0, 1.0);
  color = mix(base, back, away * fog);
}`;

export const CLOUD_FS: string = `#version 300 es
precision highp float;
uniform float size;
flat in vec3 color;
out vec4 outColor;
void main() {
  if (size >= 3.0 && length(gl_PointCoord - 0.5) > 0.5) discard;
  outColor = vec4(color, 1.0);
}`;

export const SHADE_FS: string = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D source;
uniform highp sampler2D depths;
uniform ivec2 origin;
uniform float strength, near, far;
out vec4 outColor;
float seen(ivec2 p) {
  float z = texelFetch(depths, clamp(p, ivec2(0), textureSize(depths, 0) - 1), 0).r;
  return z >= 1.0 ? 0.0 : log2(2.0 * near * far / (far + near - (z * 2.0 - 1.0) * (far - near)));
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) - origin;
  vec3 c = texelFetch(source, p, 0).rgb;
  float d = seen(p);
  if (d != 0.0 && strength > 0.0) {
    float sum = 0.0;
    ivec2 around[4] = ivec2[4](ivec2(2, 0), ivec2(-2, 0), ivec2(0, 2), ivec2(0, -2));
    for (int i = 0; i < 4; i++) {
      float other = seen(p + around[i]);
      if (other != 0.0) sum += clamp(d - other, 0.0, 0.06);
    }
    c *= exp(-sum * 12.0 * strength);
  }
  outColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)), 1.0);
}`;
