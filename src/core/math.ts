export type Vec3 = [number, number, number];
/** Column-major 4x4 matrix, as WebGL expects it. */
export type Mat4 = Float32Array;

export function mat4(): Mat4 {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function multiply(out: Mat4, a: Mat4, b: Mat4): Mat4 {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4]!, b1 = b[c * 4 + 1]!, b2 = b[c * 4 + 2]!, b3 = b[c * 4 + 3]!;
    for (let r = 0; r < 4; r++) out[c * 4 + r] = a[r]! * b0 + a[r + 4]! * b1 + a[r + 8]! * b2 + a[r + 12]! * b3;
  }
  return out;
}

export function perspective(out: Mat4, fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

/** View matrix of a camera that orbits the origin. Angles in radians, y is up. */
export function orbitView(out: Mat4, azimuth: number, elevation: number, distance: number): Mat4 {
  const ca = Math.cos(azimuth), sa = Math.sin(azimuth), ce = Math.cos(elevation), se = Math.sin(elevation);
  out.fill(0);
  out[0] = ca;
  out[1] = -sa * se;
  out[2] = sa * ce;
  out[5] = ce;
  out[6] = se;
  out[8] = -sa;
  out[9] = -ca * se;
  out[10] = ca * ce;
  out[14] = -distance;
  out[15] = 1;
  return out;
}

/**
 * Project a world point to pixels. Writes x, y and w (view depth) into `out`.
 * Returns false when the point is behind the camera.
 */
export function project(out: Vec3, m: Mat4, x: number, y: number, z: number, width: number, height: number): boolean {
  const w = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  if (w <= 1e-6) return false;
  out[0] = ((m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) / w / 2 + 0.5) * width;
  out[1] = (0.5 - (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) / w / 2) * height;
  out[2] = w;
  return true;
}
