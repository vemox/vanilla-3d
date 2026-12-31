/** Shared context against own contexts, 30 plots. Writes docs/bench.json. */
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { open } from "./browser.mjs";

const browser = await open({ width: 1920, height: 1080 });
await browser.goto("test/check.html");
const results = {};
for (const context of ["shared", "own"]) {
  results[context] = await browser.evaluate(`(async () => {
    const host = document.querySelector("#host");
    host.style.cssText = "display:grid;grid-template-columns:repeat(6,300px);gap:4px";
    const data = Array.from({ length: 200 }, (_, i) => ({ x: Math.sin(i), y: Math.cos(i * 1.7), z: Math.sin(i * .3) }));
    const plots = Array.from({ length: 30 }, () => {
      const box = document.createElement("div"); box.style.cssText = "width:300px;height:200px"; host.append(box);
      return scatter3D(box, { data, context: "${context}", table: false, style: { "plot-height": 200 } });
    });
    await frames(10);
    const times = []; let last = performance.now();
    for (let f = 0; f < 90; f++) {
      plots.forEach((p) => p.setCamera({ azimuth: f }));
      await new Promise(requestAnimationFrame);
      const now = performance.now(); times.push(now - last); last = now;
    }
    const live = plots.filter((p) => p.getDiagnostics().contextLosses === 0).length;
    plots.forEach((p) => p.destroy()); host.textContent = "";
    times.sort((a, b) => a - b);
    return { plots: 30, p50Ms: +times[45].toFixed(1), p95Ms: +times[85].toFixed(1), plotsWithoutContextLoss: live };
  })()`);
}
const report = {
  machine: `${cpus().length} x ${cpus()[0].model}, no GPU (SwiftShader software rendering)`,
  browser: await browser.evaluate("navigator.userAgent"),
  note: "Not the reference hardware. These numbers say nothing about the frame budgets on integrated graphics.",
  dashboard30: results,
};
writeFileSync(fileURLToPath(new URL("../docs/bench.json", import.meta.url)), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(results));
await browser.close();
