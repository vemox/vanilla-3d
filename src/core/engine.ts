import { deviceSize } from "./device.ts";

/** One frame loop, one ResizeObserver and one IntersectionObserver for the page. */
export interface EngineItem {
  readonly element: HTMLElement;
  /** Commit queued data and advance motion. Returns true while more frames are needed. */
  update(dt: number): boolean;
  draw(): void;
  resize(width: number, height: number, dpr: number): void;
  restyle(): void;
  fail(error: unknown): void;
  dirty: boolean;
  visible: boolean;
}

const items = new Map<Element, EngineItem>();
let raf = 0;
let last = 0;
let resizer: ResizeObserver | null = null;
let watcher: IntersectionObserver | null = null;
let mutations: MutationObserver | null = null;
let abort: AbortController | null = null;
/** Containers and cards whose class or style decide one item's appearance. */
const owners = new WeakMap<Node, EngineItem>();

export function request(): void {
  if (!raf && !document.hidden && items.size) raf = requestAnimationFrame(frame);
}

function guard(item: EngineItem, fn: () => void): void {
  try {
    fn();
  } catch (error) {
    item.dirty = false;
    item.fail(error);
  }
}

function frame(now: number): void {
  raf = 0;
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
  let again = false;
  for (const item of items.values()) {
    guard(item, () => {
      if (item.update(dt)) again = true;
      if (item.dirty && item.visible) {
        item.dirty = false;
        item.draw();
      }
    });
  }
  // Idle: no frame, no timer.
  last = again ? now : 0;
  if (again) request();
}

function restyleAll(): void {
  for (const item of items.values()) guard(item, () => item.restyle());
  request();
}

function restyled(records: MutationRecord[]): void {
  const changed = new Set<EngineItem>();
  for (const record of records) {
    if (record.target === document.documentElement) return restyleAll();
    const item = owners.get(record.target);
    if (item && items.has(item.element)) changed.add(item);
  }
  for (const item of changed) guard(item, () => item.restyle());
  // Restyling writes the card's style; that must not come back as a change.
  mutations?.takeRecords();
  request();
}

const WATCH = { attributes: true, attributeFilter: ["class", "style"] };

function start(): void {
  abort = new AbortController();
  const { signal } = abort;
  resizer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const item = items.get(entry.target);
      if (!item) continue;
      const css = entry.contentBoxSize[0]!;
      const device = entry.devicePixelContentBoxSize?.[0];
      const dpr = window.devicePixelRatio || 1;
      guard(item, () => {
        item.resize(deviceSize(css.inlineSize, device?.inlineSize, dpr), deviceSize(css.blockSize, device?.blockSize, dpr), dpr);
        // Resizing clears the canvas, so paint before the browser does.
        if (item.visible) {
          item.update(0);
          item.dirty = false;
          item.draw();
        }
      });
    }
  });
  watcher = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const item = items.get(entry.target);
      if (!item) continue;
      item.visible = entry.isIntersecting;
      if (item.visible) item.dirty = true;
    }
    request();
  });
  mutations = new MutationObserver(restyled);
  mutations.observe(document.documentElement, WATCH);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", restyleAll, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = last = 0;
      } else request();
    },
    { signal },
  );
}

export function register(item: EngineItem, styled: readonly Element[] = []): () => void {
  if (!abort) start();
  for (const node of styled) {
    owners.set(node, item);
    mutations!.observe(node, WATCH);
  }
  items.set(item.element, item);
  try {
    resizer!.observe(item.element, { box: "device-pixel-content-box" });
  } catch {
    resizer!.observe(item.element);
  }
  watcher!.observe(item.element);
  request();
  return () => {
    items.delete(item.element);
    resizer?.unobserve(item.element);
    watcher?.unobserve(item.element);
    if (items.size) return;
    cancelAnimationFrame(raf);
    raf = last = 0;
    resizer?.disconnect();
    watcher?.disconnect();
    mutations?.disconnect();
    abort?.abort();
    resizer = watcher = mutations = abort = null;
  };
}
