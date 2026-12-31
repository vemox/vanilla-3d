/** The plots: sample data, live creation and theming. */
import * as library from "../lib/index.js";
import { bar3D, bubble3D, line3D, parametricCurve3D, scatter3D } from "../lib/index.js";
import { prng } from "../lib/core/prng.js";
import { onTheme, theme } from "../docs-kit/theme.js";
import { CATALOG } from "./catalog.js";
import { dashboard, tour } from "./compose.js";
import { SAMPLES } from "./samples.js";

export function points(count = 600, seed = 7) {
  const random = prng(seed);
  const spread = () => (random() + random() + random() - 1.5) * 1.6;
  const centres = [[2, 3, 2], [6, 6, 5], [8, 2, 7]];
  return Array.from({ length: count }, (_, i) => {
    const [x, y, z] = centres[i % 3];
    return { id: `p${i}`, series: ["alpha", "beta", "gamma"][i % 3], x: x + spread(), y: y + spread(), z: z + spread(), value: 1 + random() * 20 };
  });
}
const paths = () => ["a", "b"].flatMap((series, s) => Array.from({ length: 80 }, (_, i) => ({ series, x: i / 8, y: Math.sin(i / 9 + s * 2) * 3, z: Math.cos(i / 11 + s) * 3 })));
export const helix = (samples = 300) => [{ id: "helix", from: 0, to: Math.PI * 8, samples, fn: (t) => [Math.cos(t), t / 8, Math.sin(t)] }];
const bars = () => ["Q1", "Q2", "Q3", "Q4"].flatMap((x, i) => ["North", "South", "East"].flatMap((z, j) => ["2025", "2026"].map((series, k) => ({ x, z, series, value: 4 + ((i * 7 + j * 5 + k * 3) % 11) }))));

export const PLOTS = {
  scatter3D: { make: scatter3D, data: () => points() },
  bubble3D: { make: bubble3D, data: () => points(90, 3) },
  line3D: { make: line3D, data: paths },
  parametricCurve3D: { make: parametricCurve3D, data: () => helix() },
  bar3D: { make: bar3D, data: bars },
  ...Object.fromEntries(Object.keys(CATALOG).map((id) => [id, { make: library[id], data: () => SAMPLES[id] }])),
  dashboard3D: { make: dashboard, data: () => undefined },
  storyTour3D: { make: tour, data: () => undefined },
};

const live = new Set();
let scheme = theme.scheme;
onTheme(() => {
  if (scheme === theme.scheme && !live.size) return;
  scheme = theme.scheme;
  // After the page's variables have changed, the plots read them again.
  requestAnimationFrame(() => { for (const plot of live) { plot.update({ theme: scheme }); plot.restyle(); } });
});

/** Puts a plot into `host`. Returns the plot and how to remove it. */
export function mountPlot(id, host, { height = 360, data, ...options } = {}) {
  const box = document.createElement("div");
  box.className = "v3d-box";
  box.style.height = `${height}px`;
  host.append(box);
  const plot = PLOTS[id].make(box, { theme: theme.scheme, data: data ?? PLOTS[id].data(), ...options });
  live.add(plot);
  // Pages are built before they are attached, and a detached plot cannot read CSS variables.
  const attached = new ResizeObserver(() => { if (box.isConnected) { attached.disconnect(); plot.restyle(); } });
  attached.observe(box);
  return { plot, destroy() { attached.disconnect(); live.delete(plot); plot.destroy(); box.remove(); } };
}
