import { V3DError } from "../core/errors.ts";

export interface Dashboard3DPanel {
  id: string;
  title: string;
  create(container: HTMLElement): { destroy(): void };
  span?: number;
}

export interface Dashboard3DOptions {
  panels?: readonly Dashboard3DPanel[];
  columns?: number;
}

export interface Dashboard3DHandle {
  add(panel: Dashboard3DPanel): void;
  remove(id: string): void;
  panel<H extends { destroy(): void }>(id: string): H | undefined;
  destroy(): void;
}

export function dashboard3D(container: HTMLElement, options: Dashboard3DOptions = {}): Dashboard3DHandle {
  if (!(container instanceof HTMLElement)) throw new V3DError("invalid-input", "3D dashboard: container must be an element");
  const root = document.createElement("div");
  root.className = "v3d-dashboard";
  root.style.setProperty("--v3d-dashboard-columns", String(Math.max(1, options.columns ?? 2)));
  container.append(root);
  const panels = new Map<string, { element: HTMLElement; handle: { destroy(): void } }>();

  const remove = (id: string): void => {
    const panel = panels.get(id);
    if (!panel) return;
    panel.handle.destroy();
    panel.element.remove();
    panels.delete(id);
  };

  const add = (panel: Dashboard3DPanel): void => {
    remove(panel.id);
    const element = document.createElement("section");
    element.className = "v3d-dashboard__panel";
    element.setAttribute("aria-label", panel.title);
    element.style.gridColumn = `span ${Math.max(1, panel.span ?? 1)}`;
    const title = document.createElement("h3");
    title.className = "v3d-dashboard__title";
    title.textContent = panel.title;
    const body = document.createElement("div");
    body.className = "v3d-dashboard__body";
    element.append(title, body);
    root.append(element);
    panels.set(panel.id, { element, handle: panel.create(body) });
  };

  options.panels?.forEach(add);

  return {
    add,
    remove,
    panel: <H extends { destroy(): void }>(id: string): H | undefined => panels.get(id)?.handle as H | undefined,
    destroy(): void {
      for (const id of [...panels.keys()]) remove(id);
      root.remove();
    },
  };
}
