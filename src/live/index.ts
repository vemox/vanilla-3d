/**
 * Stream adapters. They feed `appendData`, so queueing, overflow and drawing stay
 * with the plot. Static plots never load this module.
 *
 * Messages are applied in arrival order. With `sequence`, a message whose number
 * is not above the highest one seen (late or repeated) is dropped and counted.
 * Authentication is the caller's: cookies, headers in `init`, or the URL.
 */
import { prng } from "../core/prng.ts";
import type { Overflow } from "../core/queue.ts";

export type StreamStatus = "connecting" | "open" | "stale" | "reconnecting" | "closed";

/** What a source needs from a plot handle. */
export interface LiveSink<R> {
  appendData(rows: R): void;
  on(event: "destroy", fn: () => void): () => void;
  setOverflow?(overflow: Overflow): void;
  reportStream?(status: StreamStatus, error?: Error): void;
}

export interface StreamOptions<R> {
  /** Turn a message into rows. Return `undefined` to ignore it (a heartbeat). Strings are JSON by default. */
  parse?: (message: unknown) => R | undefined;
  overflow?: Overflow;
  sequence?: (rows: R) => number;
  /** Silence after which an open stream counts as stale. 0 turns it off. */
  staleMs?: number;
  reconnect?: boolean;
  maxRetries?: number;
  backoff?: { baseMs?: number; maxMs?: number };
  /** Source of jitter, in [0, 1). */
  random?: () => number;
  onStatus?: (status: StreamStatus) => void;
  onError?: (error: Error) => void;
}

export interface Stream {
  readonly status: StreamStatus;
  readonly stats: { messages: number; badMessages: number; duplicateMessages: number; reconnects: number; lastSequence: number | undefined };
  /** Safe to call more than once. */
  close(): void;
}

interface Link {
  opened(): void;
  message(raw: unknown): void;
  /** The connection broke, or a network stream ended: try again. */
  failed(error?: Error): void;
  /** A finite source is used up. */
  ended(): void;
}

/** Starts one connection attempt and returns how to drop it. */
type Attempt = (link: Link, lastSequence: number | undefined) => () => void;

const asError = (value: unknown): Error => (value instanceof Error ? value : new Error(String(value)));

function connect<R>(sink: LiveSink<R>, options: StreamOptions<R>, attempt: Attempt, defaults: { reconnect: boolean; staleMs: number }): Stream {
  const reconnect = options.reconnect ?? defaults.reconnect;
  const staleMs = options.staleMs ?? defaults.staleMs;
  const base = options.backoff?.baseMs ?? 500;
  const max = options.backoff?.maxMs ?? 30_000;
  const random = options.random ?? prng(Date.now());
  const parse = options.parse ?? ((m: unknown): R => (typeof m === "string" ? JSON.parse(m) : m) as R);
  const stats: Stream["stats"] = { messages: 0, badMessages: 0, duplicateMessages: 0, reconnects: 0, lastSequence: undefined };
  let status: StreamStatus = "connecting";
  let retries = 0;
  let generation = 0;
  let dispose = (): void => {};
  let retry: ReturnType<typeof setTimeout> | undefined;
  let stale: ReturnType<typeof setTimeout> | undefined;

  const report = (error: Error): void => {
    options.onError?.(error);
    sink.reportStream?.(status, error);
  };
  const enter = (next: StreamStatus): void => {
    if (next === status) return;
    status = next;
    options.onStatus?.(next);
    sink.reportStream?.(next);
  };
  const watch = (): void => {
    clearTimeout(stale);
    if (staleMs > 0) stale = setTimeout(() => enter("stale"), staleMs);
  };
  /** Forget the current attempt. Its late callbacks are ignored from here on. */
  const drop = (): void => {
    generation++;
    clearTimeout(stale);
    try {
      dispose();
    } catch (error) {
      report(asError(error));
    }
    dispose = () => {};
  };

  const close = (): void => {
    if (status === "closed") return;
    clearTimeout(retry);
    drop();
    enter("closed");
    unsubscribe();
  };

  const receive = (raw: unknown): void => {
    stats.messages++;
    // Only a message proves the connection works; a server that accepts and hangs up must not reset the backoff.
    retries = 0;
    enter("open");
    watch();
    try {
      const rows = parse(raw);
      if (rows === undefined) return;
      if (typeof rows !== "object" || rows === null) throw new Error("message is not a row or a set of rows");
      if (options.sequence) {
        const n = options.sequence(rows);
        if (stats.lastSequence !== undefined && n <= stats.lastSequence) {
          stats.duplicateMessages++;
          return;
        }
        if (Number.isFinite(n)) stats.lastSequence = n;
      }
      sink.appendData(rows);
    } catch (error) {
      // One bad message never stops the stream.
      stats.badMessages++;
      report(asError(error));
    }
  };

  const fail = (error?: Error): void => {
    drop();
    if (error) report(error);
    if (!reconnect || retries >= (options.maxRetries ?? Infinity)) return close();
    const delay = Math.min(max, base * 2 ** retries++) * (0.5 + random() / 2);
    enter("reconnecting");
    retry = setTimeout(() => {
      stats.reconnects++;
      start();
    }, delay);
  };

  const start = (): void => {
    const mine = ++generation;
    const current = (): boolean => mine === generation && status !== "closed";
    const link: Link = {
      opened() {
        if (!current()) return;
        enter("open");
        watch();
      },
      message(raw) {
        if (current()) receive(raw);
      },
      failed(error) {
        if (current()) fail(error);
      },
      ended() {
        if (current()) close();
      },
    };
    try {
      dispose = attempt(link, stats.lastSequence);
    } catch (error) {
      fail(asError(error));
    }
  };

  const unsubscribe = sink.on("destroy", close);
  if (options.overflow) sink.setOverflow?.(options.overflow);
  options.onStatus?.(status);
  sink.reportStream?.(status);
  start();

  return {
    get status() {
      return status;
    },
    stats,
    close,
  };
}

/** A URL, or a function of the last sequence number so a server can resume. */
export type StreamUrl = string | ((lastSequence: number | undefined) => string);
const resolve = (url: StreamUrl, last: number | undefined): string => (typeof url === "function" ? url(last) : url);

export function fromWebSocket<R>(
  sink: LiveSink<R>,
  url: StreamUrl,
  options: StreamOptions<R> & { protocols?: string | string[]; WebSocket?: typeof WebSocket } = {},
): Stream {
  const Socket = options.WebSocket ?? WebSocket;
  return connect(sink, options, (link, last) => {
    const socket = new Socket(resolve(url, last), options.protocols);
    socket.onopen = () => link.opened();
    socket.onmessage = (e) => link.message(e.data);
    // An error is always followed by close.
    socket.onclose = () => link.failed();
    return () => socket.close();
  }, { reconnect: true, staleMs: 10_000 });
}

export function fromEventSource<R>(
  sink: LiveSink<R>,
  url: StreamUrl,
  options: StreamOptions<R> & { event?: string; withCredentials?: boolean; EventSource?: typeof EventSource } = {},
): Stream {
  const Source = options.EventSource ?? EventSource;
  return connect(sink, options, (link, last) => {
    const source = new Source(resolve(url, last), { withCredentials: options.withCredentials ?? false });
    source.onopen = () => link.opened();
    source.addEventListener(options.event ?? "message", (e) => link.message((e as MessageEvent).data));
    // Closed here, so that the one backoff policy applies instead of the built-in retry.
    source.onerror = () => link.failed();
    return () => source.close();
  }, { reconnect: true, staleMs: 10_000 });
}

/** Newline-delimited JSON over `fetch`. */
export function fromFetchStream<R>(
  sink: LiveSink<R>,
  url: StreamUrl,
  options: StreamOptions<R> & { init?: RequestInit; fetch?: typeof fetch } = {},
): Stream {
  const request = options.fetch ?? ((input: string, init?: RequestInit) => fetch(input, init));
  return connect(sink, options, (link, last) => {
    const abort = new AbortController();
    const run = async (): Promise<void> => {
      const response = await request(resolve(url, last), { ...options.init, signal: abort.signal });
      if (!response.ok || !response.body) throw new Error(`stream request failed with status ${response.status}`);
      link.opened();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        rest += done ? decoder.decode() : decoder.decode(value, { stream: true });
        const lines = rest.split("\n");
        rest = done ? "" : lines.pop()!;
        for (const line of lines) if (line.trim()) link.message(line);
        if (done) break;
      }
      // A network stream that ends is a lost connection, unless reconnecting is off.
      link.failed();
    };
    run().catch((error: unknown) => link.failed(asError(error)));
    return () => abort.abort();
  }, { reconnect: true, staleMs: 10_000 });
}

export function fromAsyncIterable<R>(sink: LiveSink<R>, source: AsyncIterable<unknown>, options: StreamOptions<R> = {}): Stream {
  return connect(sink, options, (link) => {
    const iterator = source[Symbol.asyncIterator]();
    let stopped = false;
    const run = async (): Promise<void> => {
      link.opened();
      for (let n = 1; !stopped; n++) {
        const next = await iterator.next();
        if (next.done) return link.ended();
        link.message(next.value);
        // A source that is always ready would otherwise keep frames from running.
        if (n % 500 === 0) await new Promise((done) => setTimeout(done, 0));
      }
    };
    run().catch((error: unknown) => link.failed(asError(error)));
    return () => {
      stopped = true;
      void iterator.return?.().catch(() => {});
    };
  }, { reconnect: false, staleMs: 10_000 });
}

/** Messages from a worker or another window. Closing the stream closes the port. */
export function fromMessagePort<R>(sink: LiveSink<R>, port: MessagePort, options: StreamOptions<R> = {}): Stream {
  return connect(sink, options, (link) => {
    port.onmessage = (e) => link.message(e.data);
    port.start();
    link.opened();
    return () => {
      port.onmessage = null;
      port.close();
    };
  }, { reconnect: false, staleMs: 0 });
}
