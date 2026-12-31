export function tooltip(parent: HTMLElement): { show(lines: string[], x: number, y: number): void; hide(): void; destroy(): void } {
  const box = document.createElement("div");
  box.className = "v3d-tooltip";
  box.setAttribute("role", "tooltip");
  box.hidden = true;
  parent.append(box);
  let shown = "";
  return {
    show(lines, x, y) {
      const key = lines.join("\n");
      if (key !== shown) {
        shown = key;
        box.textContent = key;
      }
      box.hidden = false;
      // Flip to the other side of the pointer rather than leave the plot.
      const dpr = window.devicePixelRatio || 1;
      const snap = (v: number): number => Math.round(v * dpr) / dpr;
      const left = x + 12 + box.offsetWidth > parent.clientWidth ? x - 12 - box.offsetWidth : x + 12;
      const top = y + 12 + box.offsetHeight > parent.clientHeight ? y - 12 - box.offsetHeight : y + 12;
      box.style.transform = `translate(${snap(Math.max(0, left))}px, ${snap(Math.max(0, top))}px)`;
    },
    hide() {
      box.hidden = true;
    },
    destroy() {
      box.remove();
    },
  };
}
