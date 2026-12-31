import { codeBlock } from "../docs-kit/code.js";
import { h } from "../docs-kit/dom.js";
import { VARS } from "../lib/core/theme.js";
import { optionTable } from "../docs-kit/pages/item.js";

/** Plain text with `code` spans. */
export const rich = (text) => String(text).split("`").map((part, i) => (i % 2 ? h("code", {}, part) : part));
rich.row = (row) => ({ ...row, text: rich(row.text) });
const p = (text) => h("p", { class: "dk-prose" }, rich(text));
const js = (code) => codeBlock(code, { label: "Code" }).el;

export const guides = [
  {
    id: "start", title: "Getting started", lead: "Install, mount a plot and remove it again.",
    sections: () => [
      { title: "Status", body: p("Vanilla 3D is in early development and not published yet. Five plots exist, all partial, and the API may change.") },
      { title: "First plot", body: js('import { scatter3D } from "@vemox/vanilla-3d";\nimport "@vemox/vanilla-3d/style.css";\n\nconst plot = scatter3D(document.querySelector("#points"), { data: [{ x: 1, y: 2, z: 3 }] });\nplot.destroy();') },
      { title: "Without a bundler", body: [p("Import one plot through an import map and add the styles from code."), js('import { scatter3D } from "@vemox/vanilla-3d/scatter3D";\nimport { injectStyles } from "@vemox/vanilla-3d/styles";\n\ninjectStyles();')] },
      { title: "Size", body: p("A plot takes the height of its container. If the container has none, `--v3d-plot-height` applies.") },
    ],
  },
  {
    id: "live", title: "Live data", lead: "Append rows, or connect a stream.",
    sections: () => [
      { title: "Append", body: [p("Rows wait in a queue and are applied once per frame. A rolling window keeps the newest rows."), js("const plot = scatter3D(element, { live: { maxPoints: 5000 } });\nplot.appendData({ x: 1, y: 2, z: 3 });")] },
      { title: "Streams", body: [p("`./live` has `fromWebSocket`, `fromEventSource`, `fromFetchStream`, `fromAsyncIterable` and `fromMessagePort`. Static plots never load it."), js('import { fromWebSocket } from "@vemox/vanilla-3d/live";\n\nconst stream = fromWebSocket(plot, "wss://example.com/points");\nstream.close();')] },
    ],
  },
  {
    id: "theming", title: "CSS variables", lead: "Every colour and size the plots read.",
    sections: () => [
      { title: "Order", body: p("An option in code wins, then `--v3d-*`, then `--charts-*`, then the theme.") },
      { title: "Variables", body: optionTable(Object.entries(VARS).map(([name, spec]) => ({ name: `--v3d-${name}`, type: spec.type, def: Array.isArray(spec.value) ? spec.value[1] : String(spec.value), text: rich(spec.help) })), "CSS variables") },
    ],
  },
];
