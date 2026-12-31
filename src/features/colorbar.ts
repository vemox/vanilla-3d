/** A small key for a colormap: gradient with the values at both ends. */
export function colorbar(parent: HTMLElement): { show(colors: readonly string[], min: string, max: string): void; hide(): void; destroy(): void } {
  const box = document.createElement("div");
  box.className = "v3d-colorbar";
  box.hidden = true;
  const high = document.createElement("span"), bar = document.createElement("i"), low = document.createElement("span");
  box.append(high, bar, low);
  parent.append(box);
  let shown = "";
  return {
    show(colors, min, max) {
      box.hidden = false;
      const key = `${colors.join()}|${min}|${max}`;
      if (key === shown) return;
      shown = key;
      bar.style.background = `linear-gradient(to top, ${colors.join(", ")})`;
      low.textContent = min;
      high.textContent = max;
    },
    hide() {
      box.hidden = true;
    },
    destroy() {
      box.remove();
    },
  };
}
