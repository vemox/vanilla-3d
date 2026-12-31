/**
 * Structure-of-arrays point storage. With `capacity` set it is a ring that evicts
 * the oldest row; without it, it grows and reuses removed slots. Changed slots are
 * tracked so that only those ranges are uploaded.
 */
export type RowId = string | number;

export interface PointRow {
  x: number;
  y: number;
  z: number;
  id?: RowId;
  /** Series index or name. */
  series?: number | string;
  /** Multiplier of `--v3d-point-size`. */
  size?: number;
  /** The measured value of a bubble. */
  value?: number;
}

export const ALIVE = 1;
export const SELECTED = 2;
export const HOVERED = 4;

const BLOCK = 1024;

export class PointStore {
  /** Exact values, for tooltips, export and picking results. */
  values: Float64Array;
  /** Values minus `origin`, small enough for 32-bit floats. */
  positions: Float32Array;
  sizes: Float32Array;
  /** Raw value behind a size, such as a bubble's. */
  weights: Float64Array;
  /** Arrival number of the row in each slot. */
  private seq: Float64Array;
  private added = 0;
  private reused = false;
  /** Two bytes per slot: series index, flags. */
  meta: Uint8Array;
  ids: (RowId | undefined)[] = [];
  readonly origin: [number, number, number] = [0, 0, 0];
  /** One past the highest slot in use. */
  used = 0;
  alive = 0;
  evicted = 0;
  capacity: number;
  readonly rolling: boolean;

  private head = 0;
  private free: number[] = [];
  private byId = new Map<RowId, number>();
  private hasOrigin = false;
  private dirtyMin = Infinity;
  private dirtyMax = -Infinity;
  /** A second range, used when a ring write wraps around. */
  private wrapMax = -Infinity;
  private blocks: Float64Array;
  private staleBlocks = new Set<number>();

  constructor(maxPoints?: number) {
    this.rolling = maxPoints !== undefined;
    this.capacity = Math.max(1, Math.floor(maxPoints ?? BLOCK));
    this.values = new Float64Array(this.capacity * 3);
    this.positions = new Float32Array(this.capacity * 3);
    this.sizes = new Float32Array(this.capacity);
    this.meta = new Uint8Array(this.capacity * 2);
    this.weights = new Float64Array(this.capacity);
    this.seq = new Float64Array(this.capacity);
    this.blocks = emptyBlocks(Math.ceil(this.capacity / BLOCK));
  }

  slotOf(id: RowId): number | undefined {
    return this.byId.get(id);
  }

  isAlive(slot: number): boolean {
    return (this.meta[slot * 2 + 1]! & ALIVE) !== 0;
  }

  add(x: number, y: number, z: number, series: number, size: number, id?: RowId): number {
    let slot: number;
    if (this.rolling) {
      slot = this.head;
      this.head = (this.head + 1) % this.capacity;
      if (slot < this.used && this.isAlive(slot)) {
        this.kill(slot);
        this.evicted++;
      }
    } else {
      if (this.free.length) this.reused = true;
      slot = this.free.pop() ?? this.used;
      if (slot >= this.capacity) this.grow();
    }
    if (slot >= this.used) this.used = slot + 1;
    this.meta[slot * 2 + 1] = ALIVE;
    this.alive++;
    this.ids[slot] = id;
    this.seq[slot] = this.added++;
    if (id !== undefined) this.byId.set(id, slot);
    this.set(slot, x, y, z, series, size);
    return slot;
  }

  set(slot: number, x: number, y: number, z: number, series: number, size: number): void {
    if (!this.hasOrigin) {
      this.origin[0] = x;
      this.origin[1] = y;
      this.origin[2] = z;
      this.hasOrigin = true;
    }
    const i = slot * 3;
    this.values[i] = x;
    this.values[i + 1] = y;
    this.values[i + 2] = z;
    this.positions[i] = x - this.origin[0];
    this.positions[i + 1] = y - this.origin[1];
    this.positions[i + 2] = z - this.origin[2];
    this.sizes[slot] = size;
    this.meta[slot * 2] = series;
    this.touch(slot);
  }

  setFlag(slot: number, flag: number, on: boolean): void {
    const i = slot * 2 + 1;
    const next = on ? this.meta[i]! | flag : this.meta[i]! & ~flag;
    if (next === this.meta[i]) return;
    this.meta[i] = next;
    this.mark(slot);
  }

  /** Live slots in the order their rows arrived. */
  inOrder(): number[] {
    const out: number[] = [];
    const start = this.rolling && this.used === this.capacity ? this.head : 0;
    for (let i = 0; i < this.used; i++) {
      const slot = (start + i) % this.used;
      if (this.isAlive(slot)) out.push(slot);
    }
    if (this.reused) out.sort((a, b) => this.seq[a]! - this.seq[b]!);
    return out;
  }

  setSize(slot: number, size: number): void {
    if (this.sizes[slot] === Math.fround(size)) return;
    this.sizes[slot] = size;
    this.mark(slot);
  }

  remove(id: RowId): boolean {
    const slot = this.byId.get(id);
    if (slot === undefined) return false;
    this.kill(slot);
    if (!this.rolling) this.free.push(slot);
    return true;
  }

  clear(): void {
    this.meta.fill(0);
    this.ids = [];
    this.byId.clear();
    this.free = [];
    this.used = this.alive = this.head = 0;
    this.reused = false;
    this.hasOrigin = false;
    this.blocks = emptyBlocks(this.blocks.length / 6);
    this.staleBlocks.clear();
    this.clearDirty();
  }

  /** `[min x, min y, min z, max x, max y, max z]`, or null when empty. */
  bounds(): number[] | null {
    for (const b of this.staleBlocks) this.rebuildBlock(b);
    this.staleBlocks.clear();
    if (this.alive === 0) return null;
    const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let b = 0; b * BLOCK < this.used; b++) {
      for (let a = 0; a < 3; a++) {
        out[a] = Math.min(out[a]!, this.blocks[b * 6 + a]!);
        out[a + 3] = Math.max(out[a + 3]!, this.blocks[b * 6 + a + 3]!);
      }
    }
    return out;
  }

  /** Ranges of slots `[from, to)` that changed since the last call. */
  takeDirty(): [number, number][] {
    const out: [number, number][] = [];
    if (this.dirtyMax >= 0) out.push([this.dirtyMin, this.dirtyMax + 1]);
    if (this.wrapMax >= 0) out.push([0, this.wrapMax + 1]);
    this.clearDirty();
    return out;
  }

  private clearDirty(): void {
    this.dirtyMin = Infinity;
    this.dirtyMax = this.wrapMax = -Infinity;
  }

  private mark(slot: number): void {
    // A write far below the current range is the far side of a ring wrap.
    if (this.rolling && this.dirtyMax >= 0 && slot < this.dirtyMin - BLOCK) this.wrapMax = Math.max(this.wrapMax, slot);
    else {
      this.dirtyMin = Math.min(this.dirtyMin, slot);
      this.dirtyMax = Math.max(this.dirtyMax, slot);
    }
  }

  private touch(slot: number): void {
    this.mark(slot);
    this.staleBlocks.add(Math.floor(slot / BLOCK));
  }

  private kill(slot: number): void {
    const id = this.ids[slot];
    if (id !== undefined && this.byId.get(id) === slot) this.byId.delete(id);
    this.ids[slot] = undefined;
    this.meta[slot * 2 + 1] = 0;
    this.alive--;
    this.touch(slot);
  }

  private rebuildBlock(b: number): void {
    const end = Math.min(this.used, (b + 1) * BLOCK);
    const at = b * 6;
    this.blocks.fill(Infinity, at, at + 3);
    this.blocks.fill(-Infinity, at + 3, at + 6);
    for (let s = b * BLOCK; s < end; s++) {
      if (!this.isAlive(s)) continue;
      for (let a = 0; a < 3; a++) {
        const v = this.values[s * 3 + a]!;
        if (v < this.blocks[at + a]!) this.blocks[at + a] = v;
        if (v > this.blocks[at + a + 3]!) this.blocks[at + a + 3] = v;
      }
    }
  }

  private grow(): void {
    const capacity = this.capacity * 2;
    const values = new Float64Array(capacity * 3);
    const positions = new Float32Array(capacity * 3);
    const sizes = new Float32Array(capacity);
    const meta = new Uint8Array(capacity * 2);
    values.set(this.values);
    positions.set(this.positions);
    sizes.set(this.sizes);
    meta.set(this.meta);
    const weights = new Float64Array(capacity);
    const seq = new Float64Array(capacity);
    weights.set(this.weights);
    seq.set(this.seq);
    const blocks = emptyBlocks(Math.ceil(capacity / BLOCK));
    blocks.set(this.blocks);
    Object.assign(this, { capacity, values, positions, sizes, meta, weights, seq, blocks });
  }
}

function emptyBlocks(n: number): Float64Array {
  const out = new Float64Array(n * 6);
  for (let b = 0; b < n; b++) {
    out.fill(Infinity, b * 6, b * 6 + 3);
    out.fill(-Infinity, b * 6 + 3, b * 6 + 6);
  }
  return out;
}
