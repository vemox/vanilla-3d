import meta from "./meta.js";
import { mountPlot, PLOTS, points } from "./plots.js";
import { EVENTS, METHODS, OPTIONS } from "./reference.js";
import { guides, rich } from "./guides.js";
import { VARS } from "../lib/core/theme.js";
import { h } from "../docs-kit/dom.js";

const PACKAGE = "@vemox/vanilla-3d";
const ABOUT = {
  scatter3D: ["3D scatter", "Points", "Points in three dimensions, coloured by series."],
  bubble3D: ["3D bubble", "Points", "Points whose area follows a fourth value."],
  line3D: ["3D line", "Lines", "One line per series, through its rows in arrival order."],
  parametricCurve3D: ["Parametric curve", "Lines", "Curves from a function of t."],
  bar3D: ["3D bar", "Bars", "Bars on a grid of two categories, grouped, stacked or as percent."],
};
export const items = Object.entries(ABOUT).map(([id, [title, group, summary]]) => ({ id, name: id, title, group, summary, keywords: [id, "3d", group.toLowerCase()], href: `#/plots/${id}` }));

const KNOBS = {
  scatter3D: ["point-size"], bubble3D: ["bubble-max-size"], line3D: ["line-width", "point-size"], parametricCurve3D: ["line-width"], bar3D: ["bar-ratio", "ambient"],
};
const LIVE = {
  scatter3D: "plot.appendData({ x: 2, y: 1, z: 4 });", bubble3D: "plot.appendData({ x: 2, y: 1, z: 4, value: 8 });",
  line3D: 'plot.appendData({ x: 11, y: 0, z: 1, series: "a" });', parametricCurve3D: 'plot.appendData({ id: "helix", to: Math.PI * 10 });',
  bar3D: 'plot.appendData({ x: "Q1", z: "North", series: "2026", value: 12 });',
};
const SAMPLE = {
  scatter3D: "[{ x: 1, y: 2, z: 3 }, { x: 2, y: 1, z: 4 }]", bubble3D: "[{ x: 1, y: 2, z: 3, value: 10 }]",
  line3D: '[{ x: 0, y: 0, z: 0, series: "a" }, { x: 1, y: 2, z: 1, series: "a" }]',
  parametricCurve3D: '{ id: "helix", from: 0, to: 25, fn: (t) => [Math.cos(t), t / 8, Math.sin(t)] }',
  bar3D: '[{ x: "Q1", z: "North", value: 8 }, { x: "Q2", z: "North", value: 11 }]',
};
const source = (id, extra = "") => `import { ${id} } from "${PACKAGE}/${id}";\nimport "${PACKAGE}/style.css";\n\nconst plot = ${id}(element, {\n  data: ${SAMPLE[id]},${extra}\n});`;

function code(id, values) {
  const style = KNOBS[id].filter((name) => values[name] !== undefined).map((name) => `"${name}": ${values[name]}`);
  const extra = [values.theme ? `\n  theme: "${values.theme}",` : "", values.mode ? `\n  mode: "${values.mode}",` : "", style.length ? `\n  style: { ${style.join(", ")} },` : ""].join("");
  return source(id, extra);
}
const draw = (id, host, options) => mountPlot(id, host, options).destroy;

function page(item) {
  const id = item.id;
  return {
    knobs: [
      { name: "theme", kind: "choice", choices: ["light", "dark", "high-contrast"] },
      ...(id === "bar3D" ? [{ name: "mode", kind: "choice", choices: ["grouped", "stacked", "percent"] }] : []),
      ...KNOBS[id].map((name) => ({ name, kind: "number" })),
    ],
    code: (values) => code(id, values),
    render(host, values) {
      const style = Object.fromEntries(KNOBS[id].filter((name) => values[name] !== undefined).map((name) => [name, values[name]]));
      return draw(id, host, { style, ...(values.theme ? { theme: values.theme } : {}), ...(values.mode ? { mode: values.mode } : {}) });
    },
    install: [
      { label: "This plot only", code: `import { ${id} } from "${PACKAGE}/${id}";\nimport "${PACKAGE}/style.css";` },
      { label: "All plots", code: `import { ${id} } from "${PACKAGE}";\nimport "${PACKAGE}/style.css";` },
    ],
    usage: { title: "Add data and clean up", text: "Changes are queued and drawn once per frame.", code: `${source(id)}\n\n${LIVE[id]}\n\n// when the view goes away\nplot.destroy();` },
    variants: [],
    api: [{ title: "Options", rows: OPTIONS[id].map(rich.row) }, { title: "Methods", rows: METHODS[id].map(rich.row) }, { title: "Events", rows: EVENTS.map(rich.row) }],
    tokens: () => ["background", "foreground", "series-1", "series-2", "grid-color", "axis-color", ...KNOBS[id]].map((name) => ({ name: `--v3d-${name}`, text: VARS[name].help })),
    themingText: "Set these variables on the container or any parent, then call `restyle()`. A value of “not set” means the theme decides.",
    a11y: {
      text: "The plot takes keyboard focus, announces changes to screen readers and has a data table with exact values. The wheel zooms only with Ctrl or while the plot has focus, so the page still scrolls.",
      keys: [["Arrow keys", "Orbit"], ["+ and -", "Zoom"], ["[ and ]", "Step through the data"], ["Enter", "Select"], ["Escape", "Clear the selection"], ["0 or double click", "Reset the view"]],
    },
    related: items.filter((other) => other.id !== id).map((other) => ({ title: other.title, href: other.href })),
  };
}

/** The large plot on the start page, with a switch for live data. */
function bench() {
  const node = h("div", { class: "v3d-hero" });
  const host = h("div");
  const count = h("p", { role: "status" });
  const button = h("button", { type: "button", class: "dk-btn", "aria-pressed": "false" }, "Start live data");
  node.append(host, h("div", { class: "v3d-hero__bar" }, button, count));
  const { plot, destroy } = mountPlot("scatter3D", host, { height: 420, data: points(1500), labels: ["length", "height", "depth"], live: { maxPoints: 5000 } });
  plot.on("datacommit", ({ total }) => (count.textContent = `${total.toLocaleString("en")} points`));
  count.textContent = "1,500 points";
  let timer = 0;
  let seed = 10;
  const stop = () => { clearInterval(timer); timer = 0; button.textContent = "Start live data"; button.setAttribute("aria-pressed", "false"); };
  button.addEventListener("click", () => {
    if (timer) return stop();
    button.textContent = "Stop live data";
    button.setAttribute("aria-pressed", "true");
    timer = setInterval(() => plot.appendData(points(30, (seed += 1)).map(({ id, ...row }) => row)), 100);
  });
  return { node, destroy() { stop(); destroy(); } };
}

export const content = {
  path: "plots",
  studio: false,
  noun: { one: "plot", many: "plots" },
  tagline: "3D plots on canvas",
  items,
  mount: (item, host, { compact = false } = {}) => draw(item.id, host, { height: compact ? 190 : 360, table: !compact }),
  page,
  // The start page shows `bench` instead of an editable call; the kit still asks for one.
  calls: [{ name: "scatter3D", args: [], mount: () => ({ destroy() {} }) }],
  guides,
  releases: () => meta.releases.map(({ version, date, parts }) => ({
    version, date, intro: [], groups: [],
    parts: parts.map((part) => ({ ...part, intro: part.intro ? rich(part.intro) : [], groups: part.groups.map((group) => ({ title: group.title, items: group.items.map(rich) })) })),
  })),
  claim: "3D plots on canvas in plain TypeScript. Early development, not published yet.",
  install: `npm install ${PACKAGE}`,
  benchTitle: "Drag to turn it",
  bench,
  galleryTitle: "All of them, drawn live",
  colourText: "One colour goes in and the page follows, including the first series of every plot.",
  usage: { title: "Use it", text: "The package is not on npm yet. Until the first release, clone the repository and run npm run build.", code: source("scatter3D") },
  facts: [
    { label: "Plots", value: String(Object.keys(PLOTS).length), source: "all still partial" },
    { label: "Runtime dependencies", value: "0", source: "checked by the audit on every test run" },
    { label: "Largest single plot", value: `${meta.largestKb} kB`, source: "gzip, from scripts/size.mjs" },
  ],
  sister: { title: "Vanilla Charts", text: "2D charts on canvas." },
};
