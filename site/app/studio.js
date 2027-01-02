/** The 3D part of the theme studio: plot variables, preview scenes, checks and export. */
import { contrast, ensure, fromOklch, parseRgb, toOklch } from "../docs-kit/studio/colour.js";
import { decode } from "../docs-kit/studio/codec.js";
import { build, derive, slugOf, valueOf } from "../docs-kit/studio/model.js";
import { TOKEN } from "../docs-kit/studio/tokens.js";
import { h } from "../docs-kit/dom.js";
import { onTheme, theme } from "../docs-kit/theme.js";
import { VARS } from "../lib/core/theme.js";
import { mountPlot, shown } from "./plots.js";

const SCHEMES = ["light", "dark"];
const SERIES = Array.from({ length: 12 }, (_, i) => `series-${i + 1}`);
const ADAPTER = {
  background: "--vui-surface-elevated",
  foreground: "--vui-foreground",
  "muted-color": "--vui-text-muted",
  "series-1": "--vui-primary",
  "border-color": "--vui-border",
  "tooltip-background": "--vui-surface-elevated",
  "tooltip-color": "--vui-foreground",
  "tooltip-border-color": "--vui-border",
  "font-family": "--vui-font-sans",
};
const named = (prefix) => Object.keys(VARS).filter((name) => name.startsWith(prefix));
const GROUPS = [
  { id: "v3d-data", name: "Data colours", parts: [["Series", SERIES], ["Colour scale", named("colormap-")]] },
  { id: "v3d-surface", name: "Surface", parts: [["Card", ["background", "border-color", "border-radius", "plot-height"]], ["Text", ["foreground", "muted-color", "font-family", "font-size", "font-weight"]]] },
  { id: "v3d-scene", name: "Axes and camera", parts: [["Axes and grid", ["axis-color", "axis-width", "grid-color", "grid-width"]], ["Camera", named("camera-")]] },
  { id: "v3d-light", name: "Light", parts: [["Light and shading", ["ambient", "gloss", "shininess", "rim-light", "floor-glow", "light-color", "light-azimuth", "light-elevation"]]] },
  { id: "v3d-marks", name: "Marks", parts: [["Points and lines", ["point-size", "line-width", "bubble-max-size", "bubble-outline-width", "bar-ratio", "wireframe-color"]], ["Large clouds", named("cloud-")], ["Hover and selection", ["hover-color", "selection-color", "selection-ring-width", "dim-opacity"]], ["Colour bar and motion", ["colorbar-width", "colorbar-height", "update-duration"]]] },
  { id: "v3d-tooltip", name: "Tooltip", parts: [["Tooltip", named("tooltip-")]] },
];
const CHOICES = { "cloud-color": [["height", "By height"], ["series", "Series 1"]] };

const isColour = (name) => VARS[name]?.type === "color";
const shortOf = (name) => (name.startsWith("--v3d-") ? name.slice(6) : "");
const valid = (name, value) => Boolean(VARS[name]) && typeof value === "string" && value.trim().length > 0 && value.length <= 300 && !/[;{}<>\\@]|\/\*|url\s*\(|image-set|expression|javascript/i.test(value);
const labelOf = (name) => {
  const text = name.startsWith("series-") ? `Series ${name.slice(7)}` : name.replaceAll("-", " ").replace("color", "colour");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const fallback = (name, scheme) => {
  const { value } = VARS[name];
  return Array.isArray(value) ? value[scheme === "dark" ? 0 : 1] : String(value);
};

const empty = () => ({ all: {}, light: {}, dark: {} });
const partOf = (state) => state.parts.v3d ?? empty();

function sanitizePart(input) {
  const part = empty();
  for (const scope of ["all", ...SCHEMES])
    for (const [name, value] of Object.entries(input?.[scope] ?? {}))
      if (valid(name, value) && isColour(name) === (scope !== "all")) part[scope][name] = value.trim();
  return part;
}

function withSetting(state, name, value, scheme) {
  const part = sanitizePart(partOf(state));
  const scope = isColour(name) ? scheme : "all";
  if (value) part[scope][name] = value;
  else delete part[scope][name];
  const { v3d: _, ...others } = state.parts;
  const plain = ["all", ...SCHEMES].every((one) => !Object.keys(part[one]).length);
  return { ...state, parts: plain ? others : { ...others, v3d: part } };
}

/** What a plot reads for one variable: the reader's value, else the site token it follows, else the library default. */
function nowOf(state, built, name, scheme) {
  const own = partOf(state)[isColour(name) ? scheme : "all"][name];
  if (own) return own;
  const token = ADAPTER[name];
  return token ? valueOf(built, token, scheme) : fallback(name, scheme);
}

const seriesOf = (state, built, scheme) => SERIES.map((name) => nowOf(state, built, name, scheme));

function variables(state, built, scheme) {
  const part = partOf(state);
  const followed = Object.keys(ADAPTER).map((name) => [name, valueOf(built, ADAPTER[name], scheme)]);
  return Object.fromEntries(Object.entries({ ...Object.fromEntries(followed), ...part.all, ...part[scheme] }).map(([name, value]) => [`--v3d-${name}`, value]));
}

const plain = (value) => value;
function audit(state, built, read = plain) {
  return SCHEMES.flatMap((scheme) => {
    const card = read(nowOf(state, built, "background", scheme));
    return seriesOf(state, built, scheme).map(read).flatMap((colour, i) => {
      if (!parseRgb(colour) || !parseRgb(card)) return [];
      const ratio = contrast(colour, card);
      return [{ kind: "line", label: `Series ${i + 1} on the card`, scheme, fg: `--v3d-${SERIES[i]}`, bg: "--v3d-background", min: 3, ratio, ok: ratio >= 2.995 }];
    });
  });
}

function repair(state, row, read = plain, built) {
  const name = shortOf(row.fg ?? "");
  if (!VARS[name]) return state;
  const colour = read(nowOf(state, built, name, row.scheme));
  const card = read(nowOf(state, built, "background", row.scheme));
  if (!parseRgb(colour) || !parseRgb(card)) return state;
  return withSetting(state, name, ensure(colour, [card], 3), row.scheme);
}

function repairs(before, after, builtBefore, builtAfter) {
  return SCHEMES.flatMap((scheme) => {
    const card = nowOf(after, builtAfter, "background", scheme);
    const old = seriesOf(before, builtBefore, scheme);
    return seriesOf(after, builtAfter, scheme).flatMap((to, i) =>
      to === old[i] || !parseRgb(to) || !parseRgb(old[i]) || !parseRgb(card) ? [] : [{ token: `--v3d-${SERIES[i]}`, scheme, from: old[i], to, min: 3, was: contrast(old[i], card), now: contrast(to, card) }]);
  });
}

function surprise(part, random) {
  const turn = 30 + Math.floor(random() * 300);
  const next = sanitizePart(part);
  for (const scheme of SCHEMES)
    for (const name of SERIES.slice(1)) {
      const [L, C, H] = toOklch(fallback(name, scheme));
      next[scheme][name] = fromOklch([L, C, (H + turn) % 360]);
    }
  return next;
}

const TABS = [{ group: "Plots", items: GROUPS.map(({ id, name }) => [id, name]) }];

function panels({ store, scheme, resolve, live, part, note, controls, colourField, h: el, valueOf: read, build: made }) {
  const own = (name) => partOf(store.state)[isColour(name) ? scheme() : "all"][name] ?? "";
  const set = (name, value) => store.set(withSetting(store.state, name, value, scheme()), name);
  const card = () => resolve(nowOf(store.state, made(store.state), "background", scheme()));

  function control(name) {
    const spec = VARS[name];
    if (spec.type === "color") {
      const inherited = () => resolve(nowOf(store.state, made(store.state), name, scheme()));
      const field = colourField({
        label: labelOf(name), note: "yours", value: own(name) || null, inherited: inherited(), ground: card,
        start: () => resolve(read(made(store.state), "--vui-foreground", scheme())),
        onInput: (value) => set(name, value), onClear: () => set(name, ""),
      });
      live.push(() => field.update({ value: own(name) || null, inherited: inherited() }));
      return field.root;
    }
    if (CHOICES[name])
      return controls.select({ label: labelOf(name), value: own(name) || fallback(name), options: CHOICES[name].map(([id, label]) => ({ id, label })), onChange: (value) => set(name, value === fallback(name) ? "" : value) });
    if (spec.type === "font" || spec.type === "text" || name === "tooltip-z-index")
      return controls.textField({ label: labelOf(name), placeholder: fallback(name), value: own(name), onChange: (value) => set(name, value.trim()) });
    const usual = Number(fallback(name));
    const unit = spec.type === "length" ? "px" : spec.type === "time" ? "ms" : "";
    const step = spec.max <= 1 ? 0.05 : spec.max <= 8 ? 0.1 : spec.type === "time" ? 50 : 1;
    const value = parseFloat(own(name));
    return controls.slider({
      label: labelOf(name), min: spec.min, max: spec.max, step, value: Number.isFinite(value) ? value : usual,
      format: (next) => `${Number(Number(next).toFixed(2))}${unit ? ` ${unit}` : ""}`,
      onInput: (next) => set(name, Number(next) === usual ? "" : `${Number(Number(next).toFixed(2))}${unit}`),
    });
  }

  const setting = (name) => el("div", {}, control(name), note(VARS[name].help));
  return Object.fromEntries(GROUPS.map((group) => [group.id, () => group.parts.map(([title, names]) => part(isColour(names[0]) ? `${title}, in ${scheme()}` : title, names.map(setting)))]));
}

function checks({ part, table, rows }) {
  return [part("Plot series on the card", table(rows.filter((one) => one.kind === "line"), "Contrast"))];
}

const TITLES = { scatter3D: "3D scatter", bubble3D: "3D bubble", line3D: "3D line", bar3D: "3D bar", surface3D: "Surface", wireframe3D: "Wireframe", contour3D: "3D contour", pie3D: "3D pie", forceGraph3D: "Force graph", globe3D: "Globe", histogram3D: "3D histogram", area3D: "3D area", waterfall3D: "Waterfall", radar3D: "3D radar", sankey3D: "3D sankey", parametricCurve3D: "Parametric curve" };
const SCENE_PLOTS = {
  dashboard: { title: "Telemetry", lead: "Four plots that share one theme.", plots: ["scatter3D", "bar3D", "surface3D", "pie3D"], size: "sp-two" },
  wall: { title: "Plot wall", lead: "Twelve kinds of plots with one theme.", plots: ["scatter3D", "line3D", "bar3D", "bubble3D", "surface3D", "wireframe3D", "contour3D", "pie3D", "area3D", "radar3D", "forceGraph3D", "globe3D"], size: "sp-wall" },
  points: { title: "Points and lines", lead: "Series colours, axes and hover rings.", plots: ["scatter3D", "bubble3D", "line3D", "parametricCurve3D"], size: "sp-two" },
  surfaces: { title: "Surfaces", lead: "The colour scale, light and wireframes.", plots: ["surface3D", "wireframe3D", "contour3D", "histogram3D"], size: "sp-two" },
};
const SCENES = [["dashboard", "Dashboard"], ["wall", "Plot wall"], ["points", "Points and lines"], ["surfaces", "Surfaces"]].map(([id, label]) => ({ id, label }));

const mounted = new Set();

function makeScene(id, { scheme }) {
  const scene = SCENE_PLOTS[id] ?? SCENE_PLOTS.dashboard;
  const slots = scene.plots.map((plot) => h("div", { class: "sp-chart", "data-name": TITLES[plot] ?? plot, "data-plot": plot }, h("h2", { class: "v3d-scene__title" }, TITLES[plot] ?? plot)));
  for (const slot of slots)
    requestAnimationFrame(() => {
      if (slot.isConnected) mounted.add(mountPlot(slot.dataset.plot, slot, { height: scene.size === "sp-wall" ? 220 : 300, table: false, theme: scheme() }));
    });
  return h("div", { class: "sp-page" }, h("header", { class: "sp-head" }, h("div", {}, h("h1", {}, scene.title), h("p", {}, scene.lead))), h("div", { class: scene.size }, slots));
}

const ordered = (values) => Object.fromEntries(Object.keys(VARS).filter((name) => name in values).map((name) => [`--v3d-${name}`, values[name]]));

function resolved(state) {
  const built = build(state);
  const part = partOf(state);
  const out = empty();
  for (const [name, source] of Object.entries(ADAPTER)) {
    if (!TOKEN.get(source).scheme) out.all[name] = valueOf(built, source);
    else for (const scheme of SCHEMES) out[scheme][name] = valueOf(built, source, scheme);
  }
  Object.assign(out.all, part.all);
  for (const scheme of SCHEMES) Object.assign(out[scheme], part[scheme]);
  return out;
}

const rule = (selector, values, pad = "") => {
  const lines = Object.entries(values).map(([name, value]) => `${pad}  ${name}: ${value};`);
  return lines.length ? `${pad}${selector} {\n${lines.join("\n")}\n${pad}}` : "";
};

function toCss(state) {
  const { all, light, dark } = resolved(state);
  const where = state.selector;
  const each = (prefix) => where.split(",").map((one) => (one.trim() === ":root" ? prefix.trim() : `${prefix}${one.trim()}`)).join(", ");
  const parts = [`/* ${state.name}, a theme for @vemox/vanilla-3d. Load it after the library styles. */`];
  if (state.mode === "light" || state.mode === "dark") parts.push(rule(where, ordered({ ...all, ...(state.mode === "dark" ? dark : light) })));
  else if (state.mode === "system") parts.push(rule(where, ordered({ ...all, ...light })), `@media (prefers-color-scheme: dark) {\n${rule(where, ordered(dark), "  ")}\n}`);
  else parts.push(rule(where, ordered(all)), rule(where === ":root" ? ':root, [data-theme="light"]' : each('[data-theme="light"] '), ordered(light)), rule(each('[data-theme="dark"] '), ordered(dark)));
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

function toSetup(state) {
  const scheme = state.mode === "light" || state.mode === "dark" ? `"${state.mode}"` : state.mode === "system" ? 'matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"' : 'document.documentElement.dataset.theme === "dark" ? "dark" : "light"';
  return `import { scatter3D } from "@vemox/vanilla-3d";\nimport "@vemox/vanilla-3d/style.css";\nimport "./${slugOf(state.name)}.css";\n\nconst scheme = () => ${scheme};\n\nconst plot = scatter3D(document.querySelector("#points"), { theme: scheme(), data: rows });\n\nfunction repaint() {\n  plot.update({ theme: scheme() });\n  plot.restyle();\n}\n`;
}

const toJson = (state) => `${JSON.stringify({ name: state.name, ...resolved(state) }, null, 2)}\n`;

export const plugin = {
  id: "v3d",
  engine: { sanitize: sanitizePart, audit, repair, repairs, surprise },
  tabs: TABS,
  panels,
  checks,
  scenes: SCENES,
  preview: {
    make: makeScene,
    clear() {
      for (const one of mounted) one.destroy();
      mounted.clear();
    },
    paint(scheme) {
      requestAnimationFrame(() => {
        for (const { plot } of mounted) {
          plot.update({ theme: scheme });
          plot.restyle();
        }
      });
    },
    partAt: (target) => (target instanceof Element ? target.closest(".sp-chart") : null),
    nameOf: (el) => el.dataset.name ?? "Plot",
    tokensOf: () => ({ tokens: [...new Set(Object.values(ADAPTER))], tab: "v3d-data" }),
  },
  variables,
  validVariable: (name, value) => valid(shortOf(name), value),
  changes(state) {
    const part = partOf(state);
    return new Set(["all", ...SCHEMES].flatMap((scope) => Object.keys(part[scope]))).size;
  },
  rows(state, built) {
    const [light, dark] = SCHEMES.map((scheme) => seriesOf(state, built, scheme));
    const ratios = audit(state, built).map((row) => row.ratio);
    return [{ label: "Plot series 1 to 12", light, dark, contrast: ratios.length ? Math.min(...ratios) : 21 }];
  },
  importJson(state, value) {
    const part = sanitizePart(value);
    let next = state;
    for (const scope of ["all", ...SCHEMES]) for (const [name, one] of Object.entries(part[scope])) next = withSetting(next, name, one, scope);
    return { state: next, taken: ["all", ...SCHEMES].reduce((sum, scope) => sum + Object.keys(value?.[scope] ?? {}).length, 0), refused: [] };
  },
  importVariable(state, name, value, schemes) {
    const short = shortOf(name);
    if (!VARS[short] || value === `var(${ADAPTER[short]})`) return null;
    if (!valid(short, value)) return false;
    return (isColour(short) ? schemes : ["all"]).reduce((next, scheme) => withSetting(next, short, value, scheme), state);
  },
  exports: [
    { id: "css", label: "CSS", language: "css", type: "text/css", scoped: true, file: (state) => `${slugOf(state.name)}.css`, text: toCss },
    { id: "setup", label: "Setup", language: "js", type: "text/javascript", file: () => "setup.js", text: toSetup },
    { id: "json", label: "JSON", language: "json", type: "application/json", file: (state) => `${slugOf(state.name)}.json`, text: toJson },
  ],
};

/** Puts the reader's worn plot variables on every plot of the docs site. */
export function wearPlots() {
  const style = document.createElement("style");
  document.head.append(style);
  const lines = (values) => Object.entries(values).filter(([name, value]) => valid(shortOf(name), value)).map(([name, value]) => `${name}:${value};`).join("");
  const paint = (code) => {
    const worn = decode(code);
    const built = worn && derive(worn).built;
    style.textContent = worn
      ? `:root:not([data-theme="dark"]) .v3d-box,[data-theme="light"] .v3d-box{${lines(variables(worn, built, "light"))}}[data-theme="dark"] .v3d-box{${lines(variables(worn, built, "dark"))}}`
      : "";
    for (const plot of shown()) plot.restyle();
  };
  paint(theme.code);
  onTheme((current) => paint(current.code));
}
