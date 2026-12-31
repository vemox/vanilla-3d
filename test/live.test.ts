import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { fromAsyncIterable, fromEventSource, fromFetchStream, fromMessagePort, fromWebSocket, type LiveSink, type StreamStatus } from "../src/live/index.ts";

type Row = { x: number; n?: number };

function sink() {
  const rows: Row[] = [];
  const statuses: StreamStatus[] = [];
  const errors: Error[] = [];
  let destroy = (): void => {};
  let overflow = "";
  const target: LiveSink<Row> = {
    appendData: (row) => void rows.push(row),
    on: (_, fn) => ((destroy = fn), () => (destroy = () => {})),
    setOverflow: (o) => (overflow = o),
    reportStream: (status, error) => void (error ? errors.push(error) : statuses.push(status)),
  };
  return { target, rows, statuses, errors, destroy: () => destroy(), overflow: () => overflow };
}

class FakeSocket {
  static all: FakeSocket[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: unknown }) => void;
  onclose?: () => void;
  closed = false;
  url: string;
  constructor(url: string) {
    this.url = url;
    FakeSocket.all.push(this);
  }
  close(): void {
    this.closed = true;
  }
  send(data: unknown): void {
    this.onmessage?.({ data });
  }
}

const socket = (t: TestContext, options: object = {}, url: string | ((n?: number) => string) = "ws://x") => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  FakeSocket.all = [];
  const s = sink();
  const stream = fromWebSocket(s.target, url, { WebSocket: FakeSocket as unknown as typeof WebSocket, random: () => 1, ...options });
  return { s, stream, last: () => FakeSocket.all.at(-1)! };
};
const settle = () => new Promise((done) => setImmediate(done));

test("bad messages are counted and the stream goes on", (t) => {
  const { s, stream, last } = socket(t, { overflow: "drop-newest" });
  last().onopen!();
  for (const data of ['{"x":1}', "not json", "7", '{"x":2}']) last().send(data);
  assert.deepEqual(s.rows.map((r) => r.x), [1, 2]);
  assert.equal(stream.stats.badMessages, 2);
  assert.equal(s.errors.length, 2);
  assert.equal(stream.status, "open");
  assert.equal(s.overflow(), "drop-newest");
  stream.close();
});

test("reconnects with doubling delays, resumes from the sequence, drops late rows", (t) => {
  const { s, stream, last } = socket(t, { sequence: (r: Row) => r.n, backoff: { baseMs: 100, maxMs: 300 } }, (n?: number) => `ws://x?after=${n ?? ""}`);
  last().send('{"x":1,"n":5}');
  for (const [i, delay] of [100, 200, 300, 300].entries()) {
    last().onclose!();
    assert.equal(stream.status, "reconnecting");
    t.mock.timers.tick(delay - 1);
    assert.equal(FakeSocket.all.length, i + 1);
    t.mock.timers.tick(1);
    assert.equal(FakeSocket.all.length, i + 2);
  }
  assert.equal(last().url, "ws://x?after=5");
  last().send('{"x":2,"n":5}');
  last().send('{"x":3,"n":4}');
  last().send('{"x":4,"n":6}');
  assert.deepEqual(s.rows.map((r) => r.x), [1, 4]);
  assert.equal(stream.stats.duplicateMessages, 2);
  // A message reset the backoff.
  last().onclose!();
  t.mock.timers.tick(100);
  assert.equal(stream.stats.reconnects, 5);
  stream.close();
});

test("an open but silent stream turns stale and recovers", (t) => {
  const { s, stream, last } = socket(t, { staleMs: 1000 });
  last().onopen!();
  t.mock.timers.tick(1000);
  assert.equal(stream.status, "stale");
  last().send('{"x":1}');
  assert.equal(stream.status, "open");
  assert.deepEqual(s.statuses, ["connecting", "open", "stale", "open"]);
  stream.close();
});

test("destroying the plot closes the stream, also while it waits to reconnect", (t) => {
  const { s, stream, last } = socket(t);
  last().onclose!();
  s.destroy();
  t.mock.timers.tick(60_000);
  assert.equal(FakeSocket.all.length, 1);
  assert.equal(stream.status, "closed");
  stream.close();

  const open = socket({ mock: { timers: { enable() {} } } } as unknown as TestContext);
  open.s.destroy();
  assert.ok(open.last().closed);
  open.last().send('{"x":9}');
  assert.equal(open.s.rows.length, 0);
});

test("gives up after maxRetries", (t) => {
  const { stream, last } = socket(t, { maxRetries: 1 });
  last().onclose!();
  t.mock.timers.tick(500);
  last().onclose!();
  assert.equal(stream.status, "closed");
});

test("an event source is closed and reopened under the same backoff", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const made: { closed: boolean; onerror?: () => void; emit?: (e: { data: string }) => void }[] = [];
  class Fake {
    closed = false;
    emit?: (e: { data: string }) => void;
    constructor() {
      made.push(this);
    }
    addEventListener(_: string, fn: (e: { data: string }) => void): void {
      this.emit = fn;
    }
    close(): void {
      this.closed = true;
    }
  }
  const s = sink();
  const stream = fromEventSource(s.target, "/e", { EventSource: Fake as unknown as typeof EventSource, random: () => 1 });
  made[0]!.emit!({ data: '{"x":1}' });
  made[0]!.onerror!();
  t.mock.timers.tick(500);
  assert.ok(made[0]!.closed);
  assert.equal(made.length, 2);
  assert.equal(s.rows.length, 1);
  stream.close();
});

test("NDJSON over a real server: split lines, a reconnect, then close", async () => {
  let requests = 0;
  const server = createServer((_, res) => {
    requests++;
    res.writeHead(200);
    res.write('{"x":1}\n{"x"');
    setTimeout(() => res.end(':2}\n\n{"x":3}'), 5);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const s = sink();
  await new Promise<void>((done) => {
    const stream = fromFetchStream(s.target, `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, {
      backoff: { baseMs: 5 },
      onStatus: () => {},
      parse: (line) => {
        const row = JSON.parse(line as string) as Row;
        if (s.rows.length === 5) queueMicrotask(() => (stream.close(), done()));
        return row;
      },
    });
  });
  assert.deepEqual(s.rows.slice(0, 6).map((r) => r.x), [1, 2, 3, 1, 2, 3]);
  assert.equal(requests, 2);
  server.closeAllConnections();
  server.close();
});

test("an async iterable ends closed, and closing returns the iterator", async () => {
  const s = sink();
  const finite = fromAsyncIterable(s.target, (async function* () {
    yield { x: 1 };
    yield '{"x":2}';
  })());
  for (let i = 0; i < 5; i++) await settle();
  assert.equal(finite.status, "closed");
  assert.equal(s.rows.length, 2);

  let returned = false;
  const endless = fromAsyncIterable(sink().target, {
    [Symbol.asyncIterator]: () => ({
      next: async () => ({ done: false as const, value: { x: 1 } }),
      return: async () => ((returned = true), { done: true as const, value: undefined }),
    }),
  });
  // Yields to macrotasks, so this resolves although the source never waits.
  await settle();
  endless.close();
  assert.ok(returned);
});

test("a message port delivers objects", async () => {
  const s = sink();
  const channel = new MessageChannel();
  const stream = fromMessagePort(s.target, channel.port1 as unknown as MessagePort);
  channel.port2.postMessage({ x: 1 });
  for (let i = 0; i < 20 && !s.rows.length; i++) await settle();
  assert.equal(s.rows.length, 1);
  stream.close();
  channel.port2.close();
});
