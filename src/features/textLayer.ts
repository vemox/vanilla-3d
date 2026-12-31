import type { Placed } from "./labels.ts";

export interface TextBox extends Placed {
  state: "" | "selected" | "hovered";
}

export function textLayer(parent: HTMLElement): { show(boxes: readonly TextBox[]): void; destroy(): void } {
  const layer = document.createElement("div");
  layer.className = "v3d-texts";
  layer.setAttribute("aria-hidden", "true");
  parent.append(layer);
  const pool: HTMLSpanElement[] = [];
  return {
    show(boxes) {
      while (pool.length < boxes.length) {
        const span = document.createElement("span");
        span.className = "v3d-text";
        layer.append(span);
        pool.push(span);
      }
      pool.forEach((span, i) => {
        const box = boxes[i];
        span.hidden = !box;
        if (!box) return;
        if (span.textContent !== box.text) span.textContent = box.text;
        if (span.dataset.state !== box.state) span.dataset.state = box.state;
        span.style.transform = `translate(${box.left}px, ${box.top}px)`;
      });
    },
    destroy() {
      layer.remove();
    },
  };
}
