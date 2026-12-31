import type { OrbitCamera } from "../core/camera.ts";

export interface ControlHooks {
  changed(): void;
  /** Pointer position in CSS pixels, or null when it left. */
  hover(point: [number, number] | null): void;
  click(point: [number, number], additive: boolean): void;
  step(direction: 1 | -1): void;
  confirm(): void;
  escape(): void;
  reset(): void;
}

/**
 * Orbit and zoom by mouse, touch and keyboard. The page still scrolls: the wheel
 * zooms only with Ctrl or while the plot has focus, and vertical swipes pass through.
 */
export function controls(element: HTMLElement, camera: OrbitCamera, hooks: ControlHooks): () => void {
  const abort = new AbortController();
  const { signal } = abort;
  const pointers = new Map<number, [number, number]>();
  let travelled = 0;
  element.tabIndex = 0;
  element.style.touchAction = "pan-y";

  const local = (e: PointerEvent): [number, number] => {
    const rect = element.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };
  const turn = (azimuth: number, elevation: number, immediate = false): void => {
    camera.set({ azimuth: camera.target.azimuth + azimuth, elevation: camera.target.elevation + elevation }, immediate);
    hooks.changed();
  };
  const zoom = (factor: number): void => {
    camera.set({ distance: camera.target.distance * factor });
    hooks.changed();
  };
  const spread = (): number => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0;
  };

  element.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    pointers.set(e.pointerId, local(e));
    travelled = 0;
    element.setPointerCapture(e.pointerId);
  }, { signal });
  element.addEventListener("pointermove", (e) => {
    const now = local(e);
    const before = pointers.get(e.pointerId);
    if (!before) return hooks.hover(now);
    const span = spread();
    pointers.set(e.pointerId, now);
    travelled += Math.abs(now[0] - before[0]) + Math.abs(now[1] - before[1]);
    if (pointers.size === 2) {
      const next = spread();
      if (span && next) zoom(span / next);
    } else if (travelled > 3) {
      hooks.hover(null);
      turn((before[0] - now[0]) * 0.4, (now[1] - before[1]) * 0.4, true);
    }
  }, { signal });
  const up = (e: PointerEvent): void => {
    if (pointers.delete(e.pointerId) && e.type === "pointerup" && travelled <= 3)
      hooks.click(local(e), e.shiftKey || e.ctrlKey || e.metaKey);
  };
  element.addEventListener("pointerup", up, { signal });
  element.addEventListener("pointercancel", up, { signal });
  element.addEventListener("pointerleave", () => hooks.hover(null), { signal });
  element.addEventListener("wheel", (e) => {
    if (!e.ctrlKey && document.activeElement !== element) return;
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.0012));
  }, { signal, passive: false });
  element.addEventListener("dblclick", () => hooks.reset(), { signal });
  element.addEventListener("keydown", (e) => {
    if (e.target !== element) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => turn(-8, 0), ArrowRight: () => turn(8, 0),
      ArrowUp: () => turn(0, 6), ArrowDown: () => turn(0, -6),
      "+": () => zoom(0.85), "=": () => zoom(0.85), "-": () => zoom(1.18),
      "]": () => hooks.step(1), "[": () => hooks.step(-1),
      Enter: () => hooks.confirm(), Escape: () => hooks.escape(), "0": () => hooks.reset(),
    };
    const action = actions[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  }, { signal });
  return () => abort.abort();
}
