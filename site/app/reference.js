/** Option, method and event tables, written from the types in src/. Update them when the types change. */
import { CATALOG } from "./catalog.js";

const row = (name, type, text, def) => ({ name, type, text, def });
const SHARED = [
  row("theme", '"light" | "dark" | "high-contrast"', "Base colours. CSS variables win over it.", "system"),
  row("style", "Record<name, string | number>", "Appearance overrides that win over CSS variables."),
  row("ariaLabel", "string", "What screen readers call the plot."),
  row("table", "boolean", "A data table with exact values under the plot.", "true"),
  row("context", '"shared" | "own"', "Share one WebGL context between plots, or use an own one.", '"shared"'),
  row("renderer", '"auto" | "canvas2d"', "Force the Canvas 2D renderer.", '"auto"'),
  row("live.queueLimit", "number", "Rows that may wait for the next frame.", "100000"),
  row("live.overflow", '"drop-oldest" | "drop-newest" | "aggregate" | "error"', "What happens when the queue is full.", '"drop-oldest"'),
];
const POINTS = [
  row("data", "PointRow[] | PointColumns", "Rows with `x`, `y`, `z`, or one array per column."),
  row("labels", "[string, string, string]", "Axis titles."),
  row("domain", "{ x?, y?, z? }", "Fixed domains. An axis left out follows the data."),
  row("live.mode", '"append" | "rolling"', "Rolling keeps the newest `maxPoints` rows.", '"append"'),
  row("live.maxPoints", "number", "Size of the rolling window."),
];
export const OPTIONS = {
  scatter3D: [...POINTS, ...SHARED],
  bubble3D: [...POINTS, ...SHARED],
  line3D: [...POINTS, ...SHARED],
  parametricCurve3D: [row("data", "Curve | Curve[]", "`{ id, fn(t), from, to, samples?, series? }`. Non-finite results leave a gap."), ...POINTS.slice(1, 3), ...SHARED],
  bar3D: [
    row("data", "BarRow[]", "`{ x, z, value, series? }`."),
    row("mode", '"grouped" | "stacked" | "percent"', "How series share a place.", '"grouped"'),
    row("labels", "[string, string, string]", "Axis titles: x, value, z."),
    row("domain", "[number, number]", "Fixed value domain."),
    ...SHARED,
  ],
};
const COMMON = [
  row("on(event, fn)", "() => void", "Listen. Returns how to stop."),
  row("pause() · resume() · flush()", "void", "Hold back, continue or apply queued rows now."),
  row("setCamera(c) · flyTo(c, ms) · resetCamera()", "void", "Move the view: `azimuth`, `elevation`, `distance`."),
  row("restyle() · resize()", "void", "Read CSS variables again, or measure the container again."),
  row("setOverflow(rule)", "void", "Change what happens when the queue is full, as `live.overflow` does."),
  row("reportStream(status, error?)", "void", "Send `streamstatus`, or only `error` if one is given, for a source of your own."),
  row("exportPNG() · exportJSON()", "Promise<Blob> · string", "A picture, or the data with camera and selection."),
  row("getDiagnostics()", "Diagnostics", "Renderer, row counts, draws and context losses."),
  row("destroy()", "void", "Remove the plot and release everything."),
];
const UPDATE = row("update(patch)", "void", "Change options of a live plot. `data`, `context`, `renderer` and `live` stay as they are.");
export const METHODS = {
  line3D: [row("setData · appendData · upsertData", "void", "Replace, add, or add and replace by `id`."), row("patchData · removeData · applyBatch · clear", "void", "Change or remove rows by `id`."), row("select(ids)", "void", "Select rows by `id`, or `null` for none."), UPDATE, ...COMMON],
  parametricCurve3D: [row("setData · upsertData · removeData · clear", "void", "Replace, add or remove curves."), row("appendData({ id, to })", "void", "Continue a curve up to a larger `t`."), row("select(id)", "void", "Select a whole curve."), UPDATE, ...COMMON],
  bar3D: [row("setData · appendData · removeData · clear", "void", "A bar with the same `x`, `z` and `series` is replaced."), row("select(keys)", "void", "Select bars by key."), row("update(patch)", "void", "Change `mode`, `labels`, `domain`, `theme`, `style` or `ariaLabel`."), ...COMMON],
};
METHODS.bubble3D = METHODS.line3D;
METHODS.scatter3D = [
  row("setArrays(arrays)", "void", "Draw typed arrays `{ x, y, z, series?, bounds? }`, up to hundreds of millions of points. The arrays are kept, not copied. Each point takes 8 bytes of graphics memory, hover reads a sample, and selection and `appendData` need rows."),
  ...METHODS.line3D,
];
export const EVENTS = [
  row("hover · click", "point | bar | null", "What is under the pointer, or was clicked."),
  row("select", "array", "The selection changed by the reader."),
  row("datacommit", "{ rows, total }", "Queued rows were applied."),
  row("overflow", "{ dropped, aggregated }", "The queue was full."),
  row("streamstatus · error", "string · Error", "State of a `./live` source, and failures."),
  row("destroy", "null", "Sent once."),
];

const AXES = [
  row("labels", "[string, string, string]", "Axis titles."),
  row("domain", "{ x?, y?, z? }", "Fixed domains. An axis left out follows the data."),
];
const VALUE = [
  row("labels", "[string, string, string]", "Axis titles: x, value, z."),
  row("domain", "[number, number]", "Fixed value domain."),
  row("maxRows", "number", "Keep only the newest rows."),
];
const FIGURE_METHODS = [
  row("setData(data)", "void", "Replace everything."),
  row("appendData · upsertData", "void", "Add rows, or add and replace by `id`."),
  row("patchData · removeData · applyBatch · clear", "void", "Change or remove rows by `id`."),
  row("update(patch)", "void", "Change options of a live plot, such as `theme`, `style` or `labels`."),
  row("select(keys)", "void", "Select by key, or `null` for none."),
  ...COMMON,
];
const GRID_METHODS = [
  row("setData(data) · appendData(rows)", "void", "Replace the grid, or add rows at the far end."),
  row("patchData(region) · clear()", "void", "Replace a block of values, or empty the grid."),
  row("update(patch)", "void", "Change options of a live plot."),
  row("select(keys)", "void", "Select by key, or `null` for none."),
  ...COMMON,
];

for (const [id, entry] of Object.entries(CATALOG)) {
  if (entry.kind === "dashboard") {
    OPTIONS[id] = [
      row("panels", "{ id, title, create(container), span? }[]", "The panels. `create` returns an object with `destroy()`."),
      row("columns", "number", "Columns of the grid.", "2"),
    ];
    METHODS[id] = [
      row("add(panel) · remove(id)", "void", "Add or replace a panel, or take one away."),
      row("panel(id)", "object | undefined", "What `create` returned."),
      row("destroy()", "void", "Destroy every panel and remove the grid."),
    ];
    continue;
  }
  if (entry.kind === "tour") {
    OPTIONS[id] = [
      row("plot", "{ flyTo, select }", "The plot the steps move and select in."),
      row("steps", "{ title, text?, camera?, select?, duration?, enter? }[]", "The steps. `duration` is in milliseconds while playing, 4000 if left out."),
      row("autoplay", "boolean", "Start playing at once.", "false"),
    ];
    METHODS[id] = [
      row("go(index) · next() · previous()", "void", "Move to a step."),
      row("play() · pause()", "void", "Step through on its own, or stop."),
      row("index()", "number", "The current step, from 0."),
      row("destroy()", "void", "Remove the controls. The plot stays."),
    ];
    continue;
  }
  const own = (entry.options ?? []).map(([name, , type, def, text]) => row(name, type, text, def));
  if (entry.kind === "grid") {
    OPTIONS[id] = [row("data", "GridData", "`{ x, z, values }`, one row of values per `z`."), ...own, ...VALUE, ...SHARED];
    METHODS[id] = GRID_METHODS;
  } else if (entry.kind === "text") {
    OPTIONS[id] = [row("data", "TextRow[]", "`{ x, y, z, text, id?, series?, priority? }`."), ...own, ...AXES, row("live.maxPoints", "number", "Keep only the newest labels."), ...SHARED];
    METHODS[id] = FIGURE_METHODS;
  } else {
    OPTIONS[id] = [
      row("data", entry.data[0], entry.data[1]),
      ...own,
      ...(entry.equal ? [] : AXES),
      row("live.maxRows", "number", "Keep only the newest rows."),
      ...(entry.animated ? [row("play", "boolean", "Run the animation. Stays still when the reader asks for reduced motion.", "true")] : []),
      ...SHARED,
    ];
    METHODS[id] = FIGURE_METHODS;
  }
}
