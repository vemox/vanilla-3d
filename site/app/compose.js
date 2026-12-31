import { dashboard3D, pie3D, stem3D, storyTour3D } from "../lib/index.js";
import { SAMPLES } from "./samples.js";

const forward = (plots, destroy) => ({
  update: (patch) => plots.forEach((plot) => plot.update(patch)),
  restyle: () => plots.forEach((plot) => plot.restyle()),
  destroy,
});

export function dashboard(box, { theme, columns }) {
  const short = Number.parseInt(box.style.height, 10) < 300;
  box.style.height = "auto";
  const plots = [];
  const height = short ? 128 : 224;
  const panel = (id, title, make, data) => ({ id, title, create: (body) => {
    body.style.height = `${height}px`;
    const plot = make(body, { theme, data, table: false, style: { "plot-height": height } });
    plots.push(plot);
    return plot;
  } });
  const board = dashboard3D(box, { ...(columns ? { columns } : {}), panels: [panel("share", "Share", pie3D, SAMPLES.pie3D), panel("values", "Values", stem3D, SAMPLES.stem3D)] });
  return forward(plots, () => board.destroy());
}

export function tour(box, { theme, autoplay }) {
  const stage = document.createElement("div");
  const height = Math.round(Number.parseInt(box.style.height, 10) * 0.66);
  stage.style.height = `${height}px`;
  box.style.height = "auto";
  box.append(stage);
  const plot = stem3D(stage, { theme, data: SAMPLES.stem3D, table: false, style: { "plot-height": height } });
  const story = storyTour3D(box, { plot, autoplay: Boolean(autoplay), steps: [
    { title: "Overview", text: "All points from the front.", camera: { azimuth: 35, elevation: 22 } },
    { title: "From above", text: "The same points seen from the top.", camera: { azimuth: 0, elevation: 80 } },
    { title: "From the side", text: "Heights are easiest to compare here.", camera: { azimuth: 90, elevation: 5 } },
  ] });
  return forward([plot], () => { story.destroy(); plot.destroy(); });
}
