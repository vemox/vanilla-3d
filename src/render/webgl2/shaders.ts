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
void main() {
  float d = length(uv);
  float coverage = clamp(radius - d + 0.5, 0.0, 1.0);
  if (ring == 1) coverage *= clamp(d - (radius - ringWidth) + 0.5, 0.0, 1.0);
  float alpha = coverage * color.a;
  if (alpha <= 0.0 || (ring == 0 && (pass == 0) != (alpha >= 1.0))) discard;
  float edge = ring == 0 && rim > 0.0 && radius > rim * 4.0 ? clamp(d - (radius - rim) + 0.5, 0.0, 1.0) : 0.0;
  outColor = vec4(mix(color.rgb, rimColor, edge) * alpha, alpha);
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
  float alpha = clamp(width * 0.5 - length(vec2(past, across)) + 0.5, 0.0, 1.0) * color.a;
  // Solid lines: pass 0 writes the core with depth, pass 1 the rim without.
  if (alpha <= 0.0 || (cap > 0.0 && (pass == 0) != (alpha >= 1.0))) discard;
  outColor = vec4(color.rgb * alpha, alpha);
}`;

export const COPY_VS: string = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`;

/** Linear to sRGB. The source texture is sRGB, so sampling returns linear values. */
export const COPY_FS: string = `#version 300 es
precision highp float;
uniform sampler2D source;
uniform ivec2 offset;
out vec4 outColor;
void main() {
  vec3 c = texelFetch(source, ivec2(gl_FragCoord.xy) - offset, 0).rgb;
  outColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)), 1.0);
}`;
