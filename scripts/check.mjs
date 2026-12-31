/** Interaction, fallback, context loss and leak checks in a real browser. */
import assert from "node:assert/strict";
import { open } from "./browser.mjs";

const browser = await open();
await browser.goto("test/check.html");
let failed = 0;
async function check(name, body) {
  try {
    await browser.evaluate('document.querySelector("#host").textContent = ""');
    assert.deepEqual(await browser.evaluate(`(async () => { ${body} })()`), true);
    console.log(`pass  ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL  ${name}: ${error.message.split("\n").slice(0, 6).join(" ")}`);
  }
}
const rows = `[{id:"a",x:0,y:0,z:0},{id:"b",x:1,y:1,z:1},{id:"c",x:.5,y:.5,z:.5}]`;

await check("appends are queued, then committed once per frame", `
  const { plot } = mount({ data: ${rows} }); await frames();
  let commits = 0; plot.on("datacommit", () => commits++);
  for (let i = 0; i < 50; i++) plot.appendData({ x: .2, y: .2, z: i / 50 });
  const before = plot.getDiagnostics(); await frames();
  const after = plot.getDiagnostics(); plot.destroy();
  return before.points === 3 && before.queueDepth === 50 && after.points === 53 && commits === 1;`);

await check("upsert, patch, remove, duplicate and bad rows", `
  const { plot } = mount({ data: ${rows} });
  plot.applyBatch([{ op: "upsert", rows: { id: "a", x: 2, y: 0, z: 0 } }, { op: "patch", changes: [{ id: "b", y: 9 }] }, { op: "remove", ids: ["c"] }]);
  plot.appendData([{ id: "a", x: 1, y: 1, z: 1 }, { x: NaN, y: 0, z: 0 }]); plot.flush();
  const data = JSON.parse(plot.exportJSON()).data, d = plot.getDiagnostics(); plot.destroy();
  return data.length === 2 && data[0].x === 2 && data[1].y === 9 && d.skippedRows === 2;`);

await check("pause holds the view, the queue stays bounded, rolling keeps the newest", `
  const { plot } = mount({ live: { mode: "rolling", maxPoints: 10 } });
  plot.pause();
  for (let i = 0; i < 25; i++) plot.appendData({ x: i, y: 0, z: 0 });
  await frames();
  const held = plot.getDiagnostics(); plot.resume(); await frames();
  const d = plot.getDiagnostics(), xs = JSON.parse(plot.exportJSON()).data.map((p) => p.x); plot.destroy();
  return held.points === 0 && held.queueDepth === 10 && d.droppedRows === 15 && xs.length === 10 && Math.min(...xs) === 15;`);

await check("hover, click and keyboard select the exact row", `
  const { box, plot } = mount({ data: [{ id: "only", x: 1, y: 1, z: 1 }], domain: { x: [0, 2], y: [0, 2], z: [0, 2] } });
  await frames();
  const stage = box.querySelector(".v3d-stage"), r = stage.getBoundingClientRect();
  const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, pointerId: 1, button: 0 };
  let hovered, picked; plot.on("hover", (p) => (hovered = p)); plot.on("select", (s) => (picked = s));
  stage.dispatchEvent(new PointerEvent("pointermove", at)); await frames();
  const tip = box.querySelector(".v3d-tooltip").textContent;
  stage.setPointerCapture = () => {};
  stage.dispatchEvent(new PointerEvent("pointerdown", at)); stage.dispatchEvent(new PointerEvent("pointerup", at));
  const clicked = picked?.[0]?.id;
  stage.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  stage.dispatchEvent(new KeyboardEvent("keydown", { key: "]" }));
  stage.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  const ok = hovered?.id === "only" && tip.includes("only") && clicked === "only" && picked[0].id === "only"; plot.destroy();
  return ok;`);

await check("idle plots draw nothing; variables apply after a style change", `
  const { box, plot } = mount({ data: ${rows} }); await frames(5);
  const a = plot.getDiagnostics().draws; await frames(10);
  const idle = plot.getDiagnostics().draws === a;
  box.style.setProperty("--v3d-background", "color-mix(in oklab, red, red)"); await frames();
  const bg = getComputedStyle(box.querySelector(".v3d-card")).backgroundColor; plot.destroy();
  return idle && bg === "rgb(255, 0, 0)";`);

await check("shared, own and Canvas 2D renderers put pixels on screen", `
  const out = [];
  for (const [options, kind] of [[{}, "webgl2-shared"], [{ context: "own" }, "webgl2-own"], [{ renderer: "canvas2d" }, "canvas2d"]]) {
    const { plot } = mount({ ...options, data: ${rows}, style: { "series-1": "red", background: "black" } }); await frames();
    const image = await createImageBitmap(await plot.exportPNG());
    const c = new OffscreenCanvas(image.width, image.height).getContext("2d"); c.drawImage(image, 0, 0);
    const px = c.getImageData(0, 0, image.width, image.height).data;
    let red = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] < 40) red++;
    out.push(plot.getDiagnostics().renderer === kind && red > 20); plot.destroy();
  }
  return out.every(Boolean) || out;`);

await check("the shared context recovers from loss", `
  const real = OffscreenCanvas.prototype.getContext; let gl;
  OffscreenCanvas.prototype.getContext = function (...a) { const c = real.apply(this, a); if (a[0] === "webgl2") gl = c; return c; };
  const { plot } = mount({ data: ${rows} }); await frames();
  const lose = gl.getExtension("WEBGL_lose_context"); lose.loseContext(); await new Promise((r) => setTimeout(r, 100));
  lose.restoreContext(); await new Promise((r) => setTimeout(r, 100)); await frames();
  const restored = !gl.isContextLost() && gl.getError() === gl.NO_ERROR && plot.getDiagnostics().contextLosses === 1;
  const draws = plot.getDiagnostics().draws; plot.destroy(); OffscreenCanvas.prototype.getContext = real;
  return restored && draws >= 2;`);

await check("100 create and destroy cycles leave no nodes behind, destroy is idempotent", `
  const before = document.getElementsByTagName("*").length;
  for (let i = 0; i < 100; i++) { const { box, plot } = mount({ data: ${rows} }); if (i % 10 === 0) await frames(1); plot.destroy(); plot.destroy(); box.remove(); }
  return document.getElementsByTagName("*").length === before;`);

if (browser.errors.length) { failed++; console.log(browser.errors.slice(0, 3).join("\n")); }
await browser.close();
process.exitCode = failed ? 1 : 0;
