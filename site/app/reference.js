/** Option, method and event tables, written from the types in src/. Update them when the types change. */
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
  row("exportPNG() · exportJSON()", "Promise<Blob> · string", "A picture, or the data with camera and selection."),
  row("getDiagnostics()", "Diagnostics", "Renderer, row counts, draws and context losses."),
  row("destroy()", "void", "Remove the plot and release everything."),
];
export const METHODS = {
  scatter3D: [row("setData · appendData · upsertData", "void", "Replace, add, or add and replace by `id`."), row("patchData · removeData · applyBatch · clear", "void", "Change or remove rows by `id`."), row("select(ids)", "void", "Select rows by `id`, or `null` for none."), ...COMMON],
  parametricCurve3D: [row("setData · upsertData · removeData · clear", "void", "Replace, add or remove curves."), row("appendData({ id, to })", "void", "Continue a curve up to a larger `t`."), row("select(id)", "void", "Select a whole curve."), ...COMMON],
  bar3D: [row("setData · appendData · removeData · clear", "void", "A bar with the same `x`, `z` and `series` is replaced."), row("select(keys)", "void", "Select bars by key."), ...COMMON],
};
METHODS.bubble3D = METHODS.line3D = METHODS.scatter3D;
export const EVENTS = [
  row("hover · click", "point | bar | null", "What is under the pointer, or was clicked."),
  row("select", "array", "The selection changed by the reader."),
  row("datacommit", "{ rows, total }", "Queued rows were applied."),
  row("overflow", "{ dropped, aggregated }", "The queue was full."),
  row("streamstatus · error", "string · Error", "State of a `./live` source, and failures."),
  row("destroy", "null", "Sent once."),
];
