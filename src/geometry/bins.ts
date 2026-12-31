export interface Bin {
  x: number;
  z: number;
  count: number;
  total: number;
}

export function bins(points: readonly { x: number; z: number; value: number }[], size: number, hex: boolean): Map<string, Bin> {
  const out = new Map<string, Bin>();
  const width = hex ? size * Math.sqrt(3) : size * 2, height = hex ? size * 1.5 : size * 2;
  const centre = (i: number, j: number): [number, number] => [(i + (hex ? (Math.abs(j) % 2) / 2 : 0)) * width, j * height];
  for (const p of points) {
    const j = Math.round(p.z / height);
    const i = Math.round(p.x / width - (hex ? (Math.abs(j) % 2) / 2 : 0));
    let best = centre(i, j), distance = Math.hypot(best[0] - p.x, best[1] - p.z);
    if (hex)
      for (const [di, dj] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]] as const) {
        const c = centre(i + di, j + dj), d = Math.hypot(c[0] - p.x, c[1] - p.z);
        if (d < distance) [best, distance] = [c, d];
      }
    const key = `${best[0].toFixed(5)},${best[1].toFixed(5)}`;
    const bin = out.get(key) ?? { x: best[0], z: best[1], count: 0, total: 0 };
    bin.count++;
    bin.total += p.value;
    out.set(key, bin);
  }
  return out;
}
