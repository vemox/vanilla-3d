import { V3DError } from "./errors.ts";

export interface PointArrays {
  x: ArrayLike<number>;
  y: ArrayLike<number>;
  z: ArrayLike<number>;
  /** Series index of each point. */
  series?: ArrayLike<number>;
  /** `[min x, min y, min z, max x, max y, max z]` of the data, if known. Points outside are not drawn. */
  bounds?: readonly number[];
}

export const CHUNK: number = 1 << 18;
export const HIDDEN = 65535;

const RUN = 64;

export class Cloud {
  readonly arrays: PointArrays;
  readonly count: number;
  readonly bounds: number[] | null;
  readonly chunks: number;
  busy = false;
  private readonly runs: number;

  constructor(arrays: PointArrays) {
    const { x, y, z, series, bounds } = arrays ?? {};
    if (typeof x?.length !== "number") throw new V3DError("invalid-input", "setArrays expects { x, y, z }");
    for (const [name, column] of [["y", y], ["z", z], ["series", series ?? x]] as const)
      if (column?.length !== x.length)
        throw new V3DError("length-mismatch", `column "${name}" must have ${x.length} values, as "x" has`);
    if (bounds && !(bounds.length === 6 && bounds.every(Number.isFinite)))
      throw new V3DError("invalid-input", "bounds must be six finite numbers");
    this.arrays = arrays;
    this.count = x.length;
    this.runs = Math.ceil(this.count / RUN);
    this.chunks = Math.ceil(this.runs / (CHUNK / RUN));
    this.bounds = bounds ? [...bounds] : extent([x, y, z]);
  }

  pack(chunk: number, out: Uint16Array): number {
    const { x, y, z, series } = this.arrays;
    const [ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0] = this.bounds ?? [];
    const sx = 65535 / (bx - ax || 1), sy = 65535 / (by - ay || 1), sz = 65535 / (bz - az || 1);
    let at = 0;
    for (let run = chunk; run < this.runs; run += this.chunks) {
      for (let i = run * RUN, end = Math.min(this.count, i + RUN); i < end; i++, at += 4) {
        const a = (x[i]! - ax) * sx, b = (y[i]! - ay) * sy, c = (z[i]! - az) * sz;
        const seen = a >= 0 && a <= 65535 && b >= 0 && b <= 65535 && c >= 0 && c <= 65535;
        out[at] = a + 0.5;
        out[at + 1] = b + 0.5;
        out[at + 2] = c + 0.5;
        out[at + 3] = !seen ? HIDDEN : series ? (series[i]! >>> 0) % 12 : 0;
      }
    }
    return at / 4;
  }

  sample(use: (row: number) => void): void {
    for (let run = 0; run < this.runs; run += this.chunks)
      for (let i = run * RUN, end = Math.min(this.count, i + RUN); i < end; i++) use(i);
  }
}

function extent(columns: readonly ArrayLike<number>[]): number[] | null {
  const out = [0, 0, 0, 0, 0, 0];
  for (let a = 0; a < 3; a++) {
    const column = columns[a]!;
    let low = Infinity, high = -Infinity;
    for (let i = 0, n = column.length; i < n; i++) {
      const v = column[i]!;
      if (v - v !== 0) continue;
      if (v < low) low = v;
      if (v > high) high = v;
    }
    if (low > high) return null;
    out[a] = low;
    out[a + 3] = high;
  }
  return out;
}
