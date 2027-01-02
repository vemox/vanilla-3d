const CREASE = Math.cos((50 * Math.PI) / 180);

export function smoothNormals(data: Float32Array, stride: number, lit: number, normal: number): void {
  const count = data.length / (stride * 3);
  const faces = new Float32Array(count * 3);
  const shared = new Map<number, number[]>();
  const keys = new Float64Array(count * 3);
  for (let f = 0; f < count; f++) {
    const a = f * 3 * stride, b = a + stride, c = b + stride;
    if (data[a + lit] !== 1) continue;
    const ux = data[b]! - data[a]!, uy = data[b + 1]! - data[a + 1]!, uz = data[b + 2]! - data[a + 2]!;
    const vx = data[c]! - data[a]!, vy = data[c + 1]! - data[a + 1]!, vz = data[c + 2]! - data[a + 2]!;
    faces.set([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], f * 3);
    for (let k = 0; k < 3; k++) {
      const o = a + k * stride;
      const key = (Math.round(data[o]! * 4000) + 20000) +
        40009 * ((Math.round(data[o + 1]! * 4000) + 20000) + 40009 * (Math.round(data[o + 2]! * 4000) + 20000));
      keys[f * 3 + k] = key;
      const list = shared.get(key);
      if (list) list.push(f);
      else shared.set(key, [f]);
    }
  }
  for (let f = 0; f < count; f++) {
    if (data[f * 3 * stride + lit] !== 1) continue;
    const x = faces[f * 3]!, y = faces[f * 3 + 1]!, z = faces[f * 3 + 2]!;
    const own = Math.hypot(x, y, z);
    for (let k = 0; k < 3; k++) {
      let sx = 0, sy = 0, sz = 0;
      for (const g of shared.get(keys[f * 3 + k]!)!) {
        const p = faces[g * 3]!, q = faces[g * 3 + 1]!, r = faces[g * 3 + 2]!;
        const length = Math.hypot(p, q, r);
        if (!length || !own) continue;
        const dot = (x * p + y * q + z * r) / (own * length);
        if (Math.abs(dot) < CREASE) continue;
        const sign = dot < 0 ? -1 : 1;
        sx += p * sign;
        sy += q * sign;
        sz += r * sign;
      }
      data.set([sx, sy, sz], (f * 3 + k) * stride + normal);
    }
  }
}
