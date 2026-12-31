export interface Label {
  /** Centre, in CSS pixels. */
  x: number;
  y: number;
  text: string;
  priority: number;
}

export interface Placed extends Label {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Keep labels by priority; drop those that overlap a kept one or leave the plot. */
export function placeLabels(
  labels: readonly Label[],
  measure: (text: string) => number,
  height: number,
  bounds: { width: number; height: number },
  dpr: number,
  taken: readonly Placed[] = [],
): Placed[] {
  const out: Placed[] = [];
  const snap = (v: number): number => Math.round(v * dpr) / dpr;
  const occupied: Placed[] = [...taken];
  for (const label of [...labels].sort((a, b) => b.priority - a.priority)) {
    const width = Math.ceil(measure(label.text));
    const left = snap(label.x - width / 2);
    const top = snap(label.y - height / 2);
    if (left < 0 || top < 0 || left + width > bounds.width || top + height > bounds.height) continue;
    if (occupied.some((o) => left < o.left + o.width + 2 && left + width + 2 > o.left && top < o.top + o.height && top + height > o.top)) continue;
    const placed = { ...label, left, top, width, height };
    occupied.push(placed);
    out.push(placed);
  }
  return out;
}

/** DOM elements that are reused from frame to frame. Text goes in through textContent only. */
export function labelLayer(parent: HTMLElement): { show(placed: readonly Placed[]): void; destroy(): void } {
  const layer = document.createElement("div");
  layer.className = "v3d-labels";
  layer.setAttribute("aria-hidden", "true");
  parent.append(layer);
  const pool: HTMLSpanElement[] = [];
  return {
    show(placed) {
      while (pool.length < placed.length) {
        const span = document.createElement("span");
        span.className = "v3d-label";
        layer.append(span);
        pool.push(span);
      }
      pool.forEach((span, i) => {
        const p = placed[i];
        span.hidden = !p;
        if (!p) return;
        if (span.textContent !== p.text) span.textContent = p.text;
        span.style.transform = `translate(${p.left}px, ${p.top}px)`;
      });
    },
    destroy() {
      layer.remove();
    },
  };
}
