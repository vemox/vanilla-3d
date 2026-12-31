import { V3DError } from "./errors.ts";

export type Overflow = "drop-oldest" | "drop-newest" | "aggregate" | "error";

export interface QueueCounters {
  dropped: number;
  aggregated: number;
}

/**
 * Bounded FIFO between `appendData` and the frame that commits it.
 * A circular array, so that dropping the oldest row costs O(1).
 */
export class BoundedQueue<T> {
  readonly counters: QueueCounters = { dropped: 0, aggregated: 0 };
  private items: (T | undefined)[] = [];
  private start = 0;
  private count = 0;

  private limit: number;
  private overflow: Overflow;
  private merge: ((into: T, row: T) => T | null) | undefined;

  constructor(limit: number, overflow: Overflow = "drop-oldest", merge?: (into: T, row: T) => T | null) {
    this.limit = Math.max(1, Math.floor(limit));
    this.overflow = overflow;
    this.merge = merge;
  }

  get size(): number {
    return this.count;
  }

  setOverflow(overflow: Overflow): void {
    this.overflow = overflow;
  }

  push(row: T): void {
    if (this.count < this.limit) {
      this.items[(this.start + this.count) % this.limit] = row;
      this.count++;
      return;
    }
    if (this.overflow === "error") throw new V3DError("queue-overflow", `queue limit of ${this.limit} rows reached`);
    if (this.overflow === "drop-newest") {
      this.counters.dropped++;
      return;
    }
    if (this.overflow === "aggregate" && this.merge) {
      const last = (this.start + this.count - 1) % this.limit;
      const merged = this.merge(this.items[last] as T, row);
      if (merged !== null) {
        this.items[last] = merged;
        this.counters.aggregated++;
        return;
      }
    }
    this.items[this.start] = row;
    this.start = (this.start + 1) % this.limit;
    this.counters.dropped++;
  }

  /** Remove every row, oldest first. */
  drain(fn: (row: T) => void): number {
    const n = this.count;
    for (let i = 0; i < n; i++) {
      const at = (this.start + i) % this.limit;
      const row = this.items[at] as T;
      this.items[at] = undefined;
      fn(row);
    }
    this.start = 0;
    this.count = 0;
    return n;
  }

  clear(): void {
    this.items = [];
    this.start = 0;
    this.count = 0;
  }
}
