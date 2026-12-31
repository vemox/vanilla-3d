/** The pages of the plots listed in catalog.js: controls, code and tables, built from their entries. */
import { CATALOG } from "./catalog.js";
import { mountPlot } from "./plots.js";
import { EVENTS, METHODS, OPTIONS } from "./reference.js";
import { rich } from "./guides.js";
import { VARS } from "../lib/core/theme.js";

const PACKAGE = "@vemox/vanilla-3d";
const COMPOSED = new Set(["dashboard", "tour"]);

const choice = (name, choices) => ({ name, kind: "choice", choices });
const text = (name) => ({ name, kind: "text" });
const number = (name) => ({ name, kind: "number" });
const flag = (name) => ({ name, kind: "boolean" });

const list = (value) => String(value).split(",").map((part) => part.trim()).filter(Boolean);
const numbers = (value) => {
  const out = list(value).map(Number);
  return out.length && out.every(Number.isFinite) ? out : undefined;
};
const range = (value) => {
  const out = numbers(value);
  return out?.length === 2 && out[0] < out[1] ? out : undefined;
};

/** Turns what a control holds into what the option takes. `undefined` leaves the option out. */
function parse(kind, type, value) {
  if (value === undefined || value === "") return undefined;
  if (kind === "l") {
    if (type === "[number, number]") return range(value);
    if (type === "[number, number, number]") return numbers(value)?.length === 3 ? numbers(value) : undefined;
    return numbers(value);
  }
  if (kind === "s") return list(value).length ? list(value) : undefined;
  if (kind === "b") return value === true ? true : undefined;
  if (kind === "n" && type.startsWith("number |")) {
    const out = numbers(value);
    return out && (out.length === 1 ? out[0] : out);
  }
  if (type === "string | number") return Number.isFinite(Number(value)) ? Number(value) : value;
  return value;
}

const controlFor = ([name, kind, type]) => {
  if (kind === "c") return choice(name, type.split(" | "));
  if (kind === "b") return flag(name);
  if (kind === "n" && !type.startsWith("number |")) return number(name);
  return text(name);
};

const styled = (entry) => (entry.style ?? []).filter((name) => VARS[name]);
const domainKind = (entry) => (entry.kind === "grid" ? "value" : entry.equal ? "none" : "axes");

function knobs(entry) {
  if (entry.kind === "dashboard") return [choice("theme", ["light", "dark", "high-contrast"]), number("columns")];
  if (entry.kind === "tour") return [choice("theme", ["light", "dark", "high-contrast"]), flag("autoplay")];
  const domain = domainKind(entry);
  return [
    choice("theme", ["light", "dark", "high-contrast"]),
    ...(entry.options ?? []).filter(([, kind]) => kind !== "-").map(controlFor),
    ...(domain === "none" ? [] : [text("labels")]),
    ...(domain === "axes" ? [text("domain.x"), text("domain.y"), text("domain.z")] : []),
    ...(domain === "value" ? [text("domain"), number("maxRows")] : []),
    ...(entry.kind === "text" ? [number("live.maxPoints")] : []),
    ...(entry.kind === "figure" ? [number("live.maxRows")] : []),
    ...(entry.animated ? [choice("play", ["true", "false"])] : []),
    choice("table", ["true", "false"]),
    choice("renderer", ["auto", "canvas2d"]),
    choice("context", ["shared", "own"]),
    text("ariaLabel"),
    number("live.queueLimit"),
    choice("live.overflow", ["drop-oldest", "drop-newest", "aggregate", "error"]),
    ...styled(entry).map((name) => (VARS[name].type === "color" || VARS[name].type === "font" ? text(name) : number(name))),
  ];
}

/** The options that the controls have set, in the shape the plot takes. */
function chosen(entry, values) {
  const out = {};
  if (values.theme) out.theme = values.theme;
  if (entry.kind === "dashboard") return values.columns >= 1 ? { ...out, columns: values.columns } : out;
  if (entry.kind === "tour") return values.autoplay === true ? { ...out, autoplay: true } : out;
  for (const [name, kind, type] of entry.options ?? []) {
    const value = kind === "-" ? undefined : parse(kind, type, values[name]);
    if (value !== undefined) out[name] = value;
  }
  const labels = values.labels ? list(values.labels) : [];
  if (labels.length === 3) out.labels = labels;
  if (domainKind(entry) === "value" && range(values.domain ?? "")) out.domain = range(values.domain);
  if (domainKind(entry) === "axes") {
    const domain = Object.fromEntries(["x", "y", "z"].map((axis) => [axis, range(values[`domain.${axis}`] ?? "")]).filter(([, value]) => value));
    if (Object.keys(domain).length) out.domain = domain;
  }
  if (values.maxRows >= 1) out.maxRows = values.maxRows;
  for (const name of ["play", "table"]) if (values[name]) out[name] = values[name] === "true";
  for (const name of ["renderer", "context", "ariaLabel"]) if (values[name]) out[name] = values[name];
  const live = Object.fromEntries(["maxPoints", "maxRows", "queueLimit", "overflow"]
    .map((name) => [name, values[`live.${name}`]])
    .filter(([name, value]) => (name === "overflow" ? value : value >= 1)));
  if (Object.keys(live).length) out.live = live;
  const style = Object.fromEntries(styled(entry).filter((name) => values[name] !== undefined && values[name] !== "").map((name) => [name, values[name]]));
  if (Object.keys(style).length) out.style = style;
  return out;
}

const literal = (value) => {
  if (Array.isArray(value)) return `[${value.map(literal).join(", ")}]`;
  if (value && typeof value === "object") return `{ ${Object.entries(value).map(([key, inner]) => `${/^\w+$/.test(key) ? key : `"${key}"`}: ${literal(inner)}`).join(", ")} }`;
  return JSON.stringify(value);
};

const imports = (id) => `import { ${id} } from "${PACKAGE}/${id}";\nimport "${PACKAGE}/style.css";`;
const extras = (options) => Object.entries(options).map(([name, value]) => `\n  ${name}: ${literal(value)},`).join("");

function source(id, entry, options = {}) {
  if (entry.kind === "dashboard") {
    const { theme, ...rest } = options;
    const themed = theme ? `, theme: "${theme}"` : "";
    return `import { dashboard3D } from "${PACKAGE}/dashboard3D";\nimport { pie3D } from "${PACKAGE}/pie3D";\nimport { stem3D } from "${PACKAGE}/stem3D";\nimport "${PACKAGE}/style.css";\n\nconst board = dashboard3D(element, {${extras(rest)}
  panels: [
    { id: "share", title: "Share", create: (body) => pie3D(body, { data: [{ label: "North", value: 3 }, { label: "South", value: 5 }]${themed} }) },
    { id: "values", title: "Values", create: (body) => stem3D(body, { data: [{ x: 0, y: 2, z: 0 }, { x: 1, y: 4, z: 1 }]${themed} }) },
  ],
});`;
  }
  if (entry.kind === "tour") {
    const { theme, ...rest } = options;
    return `import { storyTour3D } from "${PACKAGE}/storyTour3D";\nimport { stem3D } from "${PACKAGE}/stem3D";\nimport "${PACKAGE}/style.css";\n
const plot = stem3D(element, {
  data: [{ x: 0, y: 2, z: 0 }, { x: 1, y: 4, z: 1 }],${theme ? `\n  theme: "${theme}",` : ""}
});
const tour = storyTour3D(controls, {
  plot,${extras(rest)}
  steps: [
    { title: "Overview", camera: { azimuth: 35, elevation: 22 } },
    { title: "From above", camera: { azimuth: 0, elevation: 80 } },
  ],
});`;
  }
  return `${imports(id)}\n\nconst plot = ${id}(element, {\n  data: ${entry.sample},${extras(options)}\n});`;
}

const usage = (id, entry) => {
  if (entry.kind === "dashboard") return { title: "Change panels and clean up", text: "A panel owns what its `create` returns and destroys it with the panel.", code: `${source(id, entry)}\n\nboard.remove("share");\n\n// when the view goes away\nboard.destroy();` };
  if (entry.kind === "tour") return { title: "Step through and clean up", text: "The tour moves the camera of the plot it was given. It does not destroy that plot.", code: `${source(id, entry)}\n\ntour.next();\n\n// when the view goes away\ntour.destroy();\nplot.destroy();` };
  return { title: "Add data and clean up", text: "Changes are queued and drawn once per frame.", code: `${source(id, entry)}\n\n${entry.append}\n\n// when the view goes away\nplot.destroy();` };
};

export function entryPage(item, related) {
  const id = item.id;
  const entry = CATALOG[id];
  const composed = COMPOSED.has(entry.kind);
  const tokens = composed ? ["background", "foreground", "muted-color", "border-color", "border-radius"] : ["background", "foreground", ...styled(entry).filter((name) => name !== "background" && name !== "foreground")];
  const loaders = entry.kind === "figure" && entry.data[0] === "MeshData";
  return {
    knobs: knobs(entry),
    code: (values) => source(id, entry, chosen(entry, values)),
    render: (host, values) => mountPlot(id, host, chosen(entry, values)).destroy,
    install: [
      { label: "This plot only", code: imports(id) },
      { label: "All plots", code: `import { ${id} } from "${PACKAGE}";\nimport "${PACKAGE}/style.css";` },
      ...(loaders ? [{ label: "File loaders", code: `import { parseOBJ, parsePLY, parseSTL } from "${PACKAGE}/loaders";` }] : []),
    ],
    usage: usage(id, entry),
    variants: [],
    api: [{ title: "Options", rows: OPTIONS[id].map(rich.row) }, { title: "Methods", rows: METHODS[id].map(rich.row) }, ...(composed ? [] : [{ title: "Events", rows: EVENTS.map(rich.row) }])],
    tokens: () => tokens.map((name) => ({ name: `--v3d-${name}`, text: VARS[name].help })),
    themingText: "Set these variables on the container or any parent, then call `restyle()`. A value of “not set” means the theme decides.",
    a11y: composed
      ? { text: "Every control is a native button or heading, and each plot inside keeps its own keyboard access and data table.", keys: [["Tab", "Move between controls and plots"], ["Enter or Space", "Press a button"]] }
      : {
          text: "The plot takes keyboard focus, announces changes to screen readers and has a data table with exact values. The wheel zooms only with Ctrl or while the plot has focus, so the page still scrolls.",
          keys: [["Arrow keys", "Orbit"], ["+ and -", "Zoom"], ["[ and ]", "Step through the data"], ["Enter", "Select"], ["Escape", "Clear the selection"], ["0 or double click", "Reset the view"]],
        },
    related,
  };
}
