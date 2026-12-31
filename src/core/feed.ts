/** `received → queued → committed`: the bounded queue, snapshots, pause and counters of one plot. */
import { BoundedQueue, type Overflow } from "./queue.ts";

export interface FeedStats {
  queueDepth: number;
  droppedRows: number;
  aggregatedRows: number;
  rowsPerSecond: number;
  commitTimeMs: number;
  latencyMs: { p50: number; p95: number };
}

export interface Commit {
  rows: number;
  /** Totals so far, when rows were newly dropped or aggregated. */
  overflow: { dropped: number; aggregated: number } | null;
}

export class Feed<Entry, Snapshot> {
  paused = false;
  private queue: BoundedQueue<Entry>;
  private snapshot: Snapshot[] | null = null;
  private wake: () => void;
  private queuedAt: number[] = [];
  private latencies: number[] = [];
  private recent: [number, number][] = [];
  private commitTime = 0;
  private reported = 0;

  constructor(limit: number, overflow: Overflow | undefined, merge: (into: Entry, next: Entry) => Entry | null, wake: () => void) {
    this.queue = new BoundedQueue<Entry>(limit, overflow, merge);
    this.wake = wake;
  }

  setOverflow(overflow: Overflow): void {
    this.queue.setOverflow(overflow);
  }

  push(entry: Entry): void {
    this.queue.push(entry);
  }

  /** Replace everything on the next commit. Queued entries belong to the old data. */
  replace(rows: Snapshot[]): void {
    this.queue.clear();
    this.snapshot = rows;
    this.arrived(rows.length);
  }

  /** Note arrival for rate and latency, and ask for a frame. */
  arrived(rows: number): void {
    const now = performance.now();
    this.recent.push([now, rows]);
    while (this.recent.length && this.recent[0]![0] < now - 1000) this.recent.shift();
    if (this.queuedAt.length < 200) this.queuedAt.push(now);
    if (!this.paused) this.wake();
  }

  /** Apply what is waiting. Returns null when there is nothing. */
  commit(reset: (rows: Snapshot[]) => void, apply: (entry: Entry) => void): Commit | null {
    if (!this.snapshot && !this.queue.size) return null;
    const start = performance.now();
    let rows = 0;
    if (this.snapshot) {
      const snapshot = this.snapshot;
      this.snapshot = null;
      reset(snapshot);
      rows += snapshot.length;
    }
    rows += this.queue.drain(apply);
    const now = performance.now();
    this.commitTime = now - start;
    for (const t of this.queuedAt.splice(0)) this.latencies.push(now - t);
    this.latencies.splice(0, Math.max(0, this.latencies.length - 200));
    const { dropped, aggregated } = this.queue.counters;
    const overflow = dropped + aggregated > this.reported ? { dropped, aggregated } : null;
    this.reported = dropped + aggregated;
    return { rows, overflow };
  }

  stats(): FeedStats {
    const now = performance.now();
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const at = (q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
    return {
      queueDepth: this.queue.size,
      droppedRows: this.queue.counters.dropped,
      aggregatedRows: this.queue.counters.aggregated,
      rowsPerSecond: this.recent.reduce((sum, [t, n]) => (t > now - 1000 ? sum + n : sum), 0),
      commitTimeMs: this.commitTime,
      latencyMs: { p50: at(0.5), p95: at(0.95) },
    };
  }

  clear(): void {
    this.queue.clear();
    this.snapshot = null;
  }
}
