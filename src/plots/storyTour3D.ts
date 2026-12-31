import type { CameraState } from "../core/camera.ts";
import { V3DError } from "../core/errors.ts";

export interface StoryTour3DStep {
  title: string;
  text?: string;
  camera?: Partial<CameraState>;
  select?: string | readonly string[] | null;
  duration?: number;
  enter?(): void;
}

export interface StoryTour3DPlot {
  flyTo(camera: Partial<CameraState>, ms?: number): Promise<void>;
  select(target: string | readonly string[] | null): void;
}

export interface StoryTour3DOptions {
  plot?: StoryTour3DPlot;
  steps?: readonly StoryTour3DStep[];
  autoplay?: boolean;
}

export interface StoryTour3DHandle {
  go(index: number): void;
  next(): void;
  previous(): void;
  play(): void;
  pause(): void;
  index(): number;
  destroy(): void;
}

export function storyTour3D(container: HTMLElement, options: StoryTour3DOptions = {}): StoryTour3DHandle {
  if (!(container instanceof HTMLElement)) throw new V3DError("invalid-input", "3D story tour: container must be an element");
  const steps = options.steps ?? [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  const root = document.createElement("div");
  root.className = "v3d-tour";
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", "Story tour");
  const title = document.createElement("strong");
  title.className = "v3d-tour__title";
  const text = document.createElement("p");
  text.className = "v3d-tour__text";
  text.setAttribute("aria-live", "polite");
  const controls = document.createElement("div");
  controls.className = "v3d-tour__controls";
  const count = document.createElement("span");
  count.className = "v3d-tour__count";

  let at = 0;
  let timer = 0;

  const button = (label: string, action: () => void): HTMLButtonElement => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = "v3d-tour__button";
    element.textContent = label;
    element.addEventListener("click", action, { signal: abort.signal });
    return element;
  };

  const show = (index: number): void => {
    if (!steps.length) return;
    at = Math.min(steps.length - 1, Math.max(0, Math.floor(index)));
    const step = steps[at]!;
    title.textContent = step.title;
    text.textContent = step.text ?? "";
    count.textContent = `${at + 1} / ${steps.length}`;
    back.disabled = at === 0;
    forward.disabled = at === steps.length - 1;
    step.enter?.();
    if (step.select !== undefined) options.plot?.select(step.select);
    if (step.camera) void options.plot?.flyTo(step.camera, reduced.matches ? 0 : 900);
  };

  const pause = (): void => {
    clearTimeout(timer);
    timer = 0;
    toggle.textContent = "Play";
  };

  const tick = (): void => {
    timer = window.setTimeout(() => {
      if (at >= steps.length - 1) return pause();
      show(at + 1);
      tick();
    }, steps[at]?.duration ?? 4000);
  };

  const play = (): void => {
    if (timer || !steps.length) return;
    if (at >= steps.length - 1) show(0);
    toggle.textContent = "Pause";
    tick();
  };

  const go = (index: number): void => {
    pause();
    show(index);
  };

  const back = button("Previous", () => go(at - 1));
  const forward = button("Next", () => go(at + 1));
  const toggle = button("Play", () => (timer ? pause() : play()));
  controls.append(back, toggle, forward, count);
  root.append(title, text, controls);
  container.append(root);
  show(0);
  if (options.autoplay) play();

  return {
    go,
    next: () => go(at + 1),
    previous: () => go(at - 1),
    play,
    pause,
    index: () => at,
    destroy(): void {
      pause();
      abort.abort();
      root.remove();
    },
  };
}
