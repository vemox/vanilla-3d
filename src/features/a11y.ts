const PAGE = 20;

export interface TableSource {
  columns: string[];
  count(): number;
  rows(from: number, to: number): string[][];
}

/** Live-region announcements (at most one per two seconds) and a paginated table of exact values. */
export function a11y(card: HTMLElement, source: TableSource): { announce(text: string): void; refresh(): void; destroy(): void } {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text = ""): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const live = make("div", "v3d-sr-only");
  live.setAttribute("aria-live", "polite");
  const details = make("details", "v3d-data");
  const table = make("table");
  const previous = make("button", "", "Previous");
  const next = make("button", "", "Next");
  const status = make("span");
  previous.type = next.type = "button";
  const nav = make("div", "v3d-data-nav");
  nav.append(previous, status, next);
  details.append(make("summary", "", "Data table"), table, nav);
  card.append(live, details);

  let page = 0;
  const refresh = (): void => {
    if (!details.open) return;
    const pages = Math.max(1, Math.ceil(source.count() / PAGE));
    page = Math.min(page, pages - 1);
    const line = (cells: string[], tag: "th" | "td"): HTMLTableRowElement => {
      const tr = make("tr");
      for (const cell of cells) tr.append(make(tag, "", cell));
      return tr;
    };
    table.replaceChildren(line(source.columns, "th"), ...source.rows(page * PAGE, (page + 1) * PAGE).map((r) => line(r, "td")));
    status.textContent = `Page ${page + 1} of ${pages}`;
    previous.disabled = page === 0;
    next.disabled = page >= pages - 1;
  };
  details.addEventListener("toggle", refresh);
  previous.addEventListener("click", () => (page--, refresh()));
  next.addEventListener("click", () => (page++, refresh()));

  let last = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    announce(text) {
      clearTimeout(timer);
      const wait = Math.max(0, last + 2000 - Date.now());
      timer = setTimeout(() => {
        last = Date.now();
        live.textContent = text;
      }, wait);
    },
    refresh,
    destroy() {
      clearTimeout(timer);
      live.remove();
      details.remove();
    },
  };
}
