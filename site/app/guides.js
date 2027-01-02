import { codeBlock } from "../docs-kit/code.js";
import { h } from "../docs-kit/dom.js";
import { VARS } from "../lib/core/theme.js";
import { CATALOG } from "./catalog.js";
import { apiReference } from "../docs-kit/api.js";
import { speedGuide } from "./speed.js";
import { licensingGuide } from "../docs-kit/pages/licensing.js";
import { pricing } from "./pricing.js";

/** Plain text with `code` spans. */
export const rich = (text) => String(text).split("`").map((part, i) => (i % 2 ? h("code", {}, part) : part));
rich.row = (row) => ({ ...row, text: rich(row.text) });
const p = (text) => h("p", { class: "dk-prose" }, rich(text));
const js = (code) => codeBlock(code, { label: "Code" }).el;

export const guides = [
  {
    id: "start", title: "Getting started", lead: "Install, mount a plot and remove it again.",
    sections: () => [
      { title: "Status", body: p(`Vanilla 3D is an early release. ${Object.keys(CATALOG).length + 5} plots exist, all partial, and the API may change.`) },
      { title: "First plot", body: js('import { scatter3D } from "@vemox/vanilla-3d";\nimport "@vemox/vanilla-3d/style.css";\n\nconst plot = scatter3D(document.querySelector("#points"), { data: [{ x: 1, y: 2, z: 3 }] });\nplot.destroy();') },
      { title: "Without a bundler", body: [p("Import one plot through an import map and add the styles from code."), js('import { scatter3D } from "@vemox/vanilla-3d/scatter3D";\nimport { injectStyles } from "@vemox/vanilla-3d/styles";\n\ninjectStyles();')] },
      { title: "Size", body: p("A plot takes the height of its container. If the container has none, `--v3d-plot-height` applies.") },
      { title: "License", body: h("p", { class: "dk-prose" }, "Free for noncommercial use under PolyForm Noncommercial. Commercial use needs a license from Vemox: see the ", h("a", { href: "#/pricing" }, "pricing page"), " or ", h("a", { href: "#/guides/licensing" }, "find the license you need"), ".") },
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
    id: "loaders", title: "Mesh files", lead: "Read OBJ, PLY and STL files into a mesh.",
    sections: () => [
      { title: "Parsers", body: [p("`parseOBJ(text)` and `parsePLY(text)` take a string. PLY has to be the ASCII form. `parseSTL(input)` takes a string or an `ArrayBuffer`. All return `{ positions, indices, values? }`."), js('import { parseSTL } from "@vemox/vanilla-3d/loaders";\nimport { mesh3D } from "@vemox/vanilla-3d/mesh3D";\nimport "@vemox/vanilla-3d/style.css";\n\nconst response = await fetch("part.stl");\nconst plot = mesh3D(element, { data: parseSTL(await response.arrayBuffer()) });')] },
      { title: "Where the mesh goes", body: p("`mesh3D`, `wireOverlay`, `femMesh3D` and `scalarOnMesh3D` take this shape.") },
    ],
  },
  {
    id: "theming", title: "CSS variables", lead: "Every colour and size the plots read.",
    sections: () => [
      { title: "Order", body: p("An option in code wins, then `--v3d-*`, then `--charts-*`, then the theme. For the flat look without lighting, set `--v3d-ambient: 1` and `--v3d-floor-glow: 0`.") },
      { title: "Variables", body: apiReference([{ title: "CSS variables", rows: Object.entries(VARS).map(([name, spec]) => ({ name: `--v3d-${name}`, type: spec.type, def: Array.isArray(spec.value) ? spec.value[1] : String(spec.value), text: rich(spec.help) })) }], { label: "CSS variables", columns: [["name", "Variable"], ["type", "Type"], ["def", "Light default"], ["text", "What it does"]] }) },
    ],
  },
  speedGuide,
  licensingGuide(pricing),
];
