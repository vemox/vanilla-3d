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

/** Inverse of a 4x4 matrix, or false when there is none. */
export function invert(out: Mat4, m: Mat4): boolean {
  const a = Array.from(m), b = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  // Gauss-Jordan on rows of the column-major layout; the inverse comes out in the same layout.
  for (let c = 0; c < 4; c++) {
    let pivot = c;
    for (let r = c + 1; r < 4; r++) if (Math.abs(a[r * 4 + c]!) > Math.abs(a[pivot * 4 + c]!)) pivot = r;
    const p = a[pivot * 4 + c]!;
    if (Math.abs(p) < 1e-12) return false;
    for (let k = 0; k < 4; k++) {
      [a[c * 4 + k], a[pivot * 4 + k]] = [a[pivot * 4 + k]!, a[c * 4 + k]!];
      [b[c * 4 + k], b[pivot * 4 + k]] = [b[pivot * 4 + k]!, b[c * 4 + k]!];
    }
    for (let k = 0; k < 4; k++) {
      a[c * 4 + k]! /= p;
      b[c * 4 + k]! /= p;
    }
    for (let r = 0; r < 4; r++) {
      const f = a[r * 4 + c]!;
      if (r === c || !f) continue;
      for (let k = 0; k < 4; k++) {
        a[r * 4 + k]! -= f * a[c * 4 + k]!;
        b[r * 4 + k]! -= f * b[c * 4 + k]!;
      }
    }
  }
  out.set(b);
  return true;
}

/** Distance along a ray to an axis-aligned box `[x0,y0,z0,x1,y1,z1]`, or Infinity. */
export function rayBox(origin: Vec3, direction: Vec3, box: ArrayLike<number>): number {
  let near = 0, far = Infinity;
  for (let a = 0; a < 3; a++) {
    const t0 = (box[a]! - origin[a]!) / direction[a]!, t1 = (box[a + 3]! - origin[a]!) / direction[a]!;
    near = Math.max(near, Math.min(t0, t1));
    far = Math.min(far, Math.max(t0, t1));
  }
  return near <= far ? near : Infinity;
}

/** The ray under a point, in the coordinates the matrix projects from. `x` and `y` in pixels. */
export function screenRay(matrix: Mat4, x: number, y: number, width: number, height: number): { origin: Vec3; direction: Vec3 } | null {
  const m = mat4();
  if (!invert(m, matrix)) return null;
  const nx = (x / width) * 2 - 1, ny = 1 - (y / height) * 2;
  const unproject = (depth: number): Vec3 => {
    const w = m[3]! * nx + m[7]! * ny + m[11]! * depth + m[15]!;
    return [0, 1, 2].map((r) => (m[r]! * nx + m[r + 4]! * ny + m[r + 8]! * depth + m[r + 12]!) / w) as Vec3;
  };
  const origin = unproject(-1), end = unproject(1);
  return { origin, direction: [end[0] - origin[0], end[1] - origin[1], end[2] - origin[2]] };
}
