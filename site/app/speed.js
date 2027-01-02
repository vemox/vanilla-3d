import { benchPage, frame, time } from "../docs-kit/pages/bench.js";
import { h } from "../docs-kit/dom.js";
import { prng } from "../lib/core/prng.js";
import { mountPlot, points } from "./plots.js";

const whole = new Intl.NumberFormat("en-US");
const HEIGHT = 198;
const TURNS = 30;
const BUDGET = 1500;
const ROLLING = 10_000;

/** Waits for the plot to draw again after `before` draws. A plot that is scrolled out of view does not draw. */
async function drawn(plot, before, stopped) {
  const limit = performance.now() + 30_000;
  while (plot.getDiagnostics().draws <= before) {
    if (stopped()) return;
    if (performance.now() > limit) throw new Error("the preview was not drawn");
    await frame();
  }
}

async function shown(id, stage, stopped, options) {
  const mounted = mountPlot(id, stage, { height: HEIGHT, table: false, ...options });
  await drawn(mounted.plot, 0, stopped);
  return mounted;
}

function cloud(count) {
  const random = prng(7);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  const z = new Float32Array(count);
  const series = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    const group = i % 3;
    series[i] = group;
    x[i] = group * 3 + random() * 3 + random();
    y[i] = group * 2 + random() * 3 + random();
    z[i] = 5 - group * 2 + random() * 3 + random();
  }
  return { x, y, z, series };
}

async function turn(plot, stopped) {
  const spent = [];
  const start = performance.now();
  let last = start;
  for (let i = 0; i < TURNS && !stopped() && (i < 5 || last - start < BUDGET); i++) {
    plot.setCamera({ azimuth: (i * 6) % 360 });
    await frame();
    const now = performance.now();
    spent.push(now - last);
    last = now;
  }
  const middle = spent.sort((a, b) => a - b)[spent.length >> 1] ?? 0;
  return { turn: middle, fps: middle ? 1000 / middle : 0 };
}

async function large(count, { stage, stopped }) {
  const arrays = cloud(count);
  const { plot, destroy } = await shown("scatter3D", stage, stopped, { data: points(12) });
  try {
    const before = plot.getDiagnostics().draws;
    const start = performance.now();
    plot.setArrays(arrays);
    await drawn(plot, before, stopped);
    const first = performance.now() - start;
    return { first, ...(await turn(plot, stopped)) };
  } finally {
    destroy();
  }
}

async function rows(count, { stage, stopped }) {
  const data = points(count);
  const start = performance.now();
  const { plot, destroy } = await shown("scatter3D", stage, stopped, { data });
  try {
    const first = performance.now() - start;
    const extra = points(100, 11).map((point, i) => ({ ...point, id: `extra${i}` }));
    const before = plot.getDiagnostics().draws;
    const sent = performance.now();
    plot.appendData(extra);
    plot.flush();
    await drawn(plot, before, stopped);
    const append = performance.now() - sent;
    return { first, append, ...(await turn(plot, stopped)) };
  } finally {
    destroy();
  }
}

const KINDS = ["scatter3D", "bar3D", "line3D", "bubble3D", "surface3D", "knot3D", "pie3D", "parametricCurve3D"];

async function many(count, { stage, stopped }) {
  const columns = 4;
  const height = Math.floor(HEIGHT / Math.ceil(count / columns));
  const grid = h("div", { class: "bench-grid" });
  stage.append(grid);
  const slots = Array.from({ length: count }, () => grid.appendChild(h("div")));
  const mounted = [];
  try {
    const start = performance.now();
    for (const [i, slot] of slots.entries()) mounted.push(mountPlot(KINDS[i % KINDS.length], slot, { height, table: false }));
    const mount = performance.now() - start;
    for (const { plot } of mounted) await drawn(plot, 0, stopped);
    const first = performance.now() - start;
    const destroy = time(() => {
      for (const one of mounted.splice(0)) one.destroy();
    });
    return { mount, first, destroy };
  } finally {
    for (const one of mounted) one.destroy();
    grid.remove();
  }
}

async function live(batch, { stage, stopped }) {
  const random = prng(5);
  let next = 0;
  const make = (count) => Array.from({ length: count }, () => ({ id: `r${next++}`, x: random() * 10, y: random() * 10, z: random() * 10 }));
  const { plot, destroy } = await shown("scatter3D", stage, stopped, { data: make(ROLLING), live: { mode: "rolling", maxPoints: ROLLING } });
  try {
    const applied = [];
    const pictured = [];
    const since = performance.now();
    for (let i = 0; i < 20 && !stopped() && (i < 3 || performance.now() - since < BUDGET); i++) {
      const incoming = make(batch);
      const before = plot.getDiagnostics().draws;
      const start = performance.now();
      plot.appendData(incoming);
      plot.flush();
      applied.push(performance.now() - start);
      await drawn(plot, before, stopped);
      pictured.push(performance.now() - start);
    }
    const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
    return { apply: middle(applied), picture: middle(pictured) };
  } finally {
    destroy();
  }
}

const TURNING = [
  { id: "turn", label: "Frame while turning" },
  { id: "fps", label: "Frames a second", unit: "fps" },
];

const suites = [
  {
    id: "large",
    title: "Large clouds",
    caseLabel: "Points from typed arrays",
    note: "First picture is the time from setArrays to the next drawn frame. Turning is the middle of up to thirty frames.",
    columns: [{ id: "first", label: "First picture", primary: true }, ...TURNING],
    warmup: (env) => large(10_000, env),
    cases: [100_000, 500_000, 1_000_000, 5_000_000, 10_000_000].map((count) => ({ id: `large-${count}`, label: `${whole.format(count)} points`, heavy: count === 500_000 || count > 1_000_000, run: (env) => large(count, env) })),
  },
  {
    id: "rows",
    title: "Row data",
    caseLabel: "Rows in a scatter plot",
    note: "One object per point, with picking and tooltips. Append adds 100 rows.",
    columns: [{ id: "first", label: "First picture", primary: true }, { id: "append", label: "Append" }, ...TURNING],
    cases: [1000, 10_000, 100_000].map((count) => ({ id: `rows-${count}`, label: `${whole.format(count)} rows`, heavy: count > 10_000, run: (env) => rows(count, env) })),
  },
  {
    id: "many",
    title: "Many plots",
    caseLabel: "Plots at once",
    note: "Eight plot types side by side, sharing one WebGL context.",
    columns: [
      { id: "mount", label: "Mount" },
      { id: "first", label: "All pictures", primary: true },
      { id: "destroy", label: "Destroy" },
    ],
    cases: [4, 8, 16].map((count) => ({ id: `many-${count}`, label: `${count} plots`, heavy: count > 8, run: (env) => many(count, env) })),
  },
  {
    id: "live",
    title: "Live data",
    caseLabel: "New rows per update",
    note: "A rolling scatter plot that holds 10,000 rows. Middle of up to twenty updates.",
    columns: [
      { id: "apply", label: "Apply" },
      { id: "picture", label: "Until drawn", primary: true },
    ],
    cases: [1, 100, 1000].map((batch) => ({ id: `live-${batch}`, label: `${whole.format(batch)} ${batch === 1 ? "row" : "rows"}`, run: (env) => live(batch, env) })),
  },
];

const SPEC = {
  id: "3d",
  title: "Benchmark",
  lead: "Live timings for large clouds, row data, many plots and streaming, measured in this browser.",
  stage: true,
  headlines: [
    { case: "large-1000000", metric: "first", label: "1M points, first picture", note: "From typed arrays" },
    { case: "large-1000000", metric: "fps", label: "1M points, turning", note: "Camera moving" },
    { case: "many-8", metric: "first", label: "8 plots", note: "Mounted and drawn" },
    { case: "live-100", metric: "picture", label: "100 live rows", note: "Appended and drawn" },
  ],
  suites,
  method: [
    { title: "How it is measured", body: "Pictures are timed to the frame that draws them, so the smallest possible value is one screen refresh. Keep the preview in view while a test runs: a plot that is scrolled away does not draw. The quick test leaves out the biggest sizes." },
    { title: "Large data", body: "While the camera moves, a plot fed by setArrays draws a sample. The rest follows when it rests. The frame time is therefore the cost of turning, not of the full picture." },
  ],
};

export const speedGuide = { id: "speed", title: "Benchmark", lead: SPEC.lead, sections: () => [], page: (context) => benchPage(context, SPEC) };
