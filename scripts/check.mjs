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
    console.log(`FAIL  ${name}: ${error.message.split("\n").join(" ")}`);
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

await check("a live source feeds the plot, reports status and closes on destroy", `
  const { fromAsyncIterable } = await import("../dist/live/index.js");
  const { plot } = mount({ live: { mode: "rolling", maxPoints: 100 } });
  const seen = []; plot.on("streamstatus", (s) => seen.push(s));
  let returned = false;
  async function* feed() { try { for (let i = 0; ; i++) { yield { x: i, y: i % 7, z: 0 }; await new Promise((r) => setTimeout(r, 1)); } } finally { returned = true; } }
  const stream = fromAsyncIterable(plot, feed());
  // Wait for the window to overflow; how fast timers run depends on the machine.
  for (const end = Date.now() + 15000; Date.now() < end && plot.getDiagnostics().droppedRows === 0;) await new Promise((r) => setTimeout(r, 50));
  await frames();
  const points = plot.getDiagnostics().points; plot.destroy();
  await new Promise((r) => setTimeout(r, 50));
  return points === 100 && returned && stream.status === "closed" && seen.includes("open") && seen.at(-1) !== "reconnecting";`);

/** Count pixels of one pure colour in the exported image. */
const count = `async (plot, test) => {
  const image = await createImageBitmap(await plot.exportPNG());
  const c = new OffscreenCanvas(image.width, image.height).getContext("2d"); c.drawImage(image, 0, 0);
  const p = c.getImageData(0, 0, image.width, image.height).data;
  let n = 0; for (let i = 0; i < p.length; i += 4) if (test(p[i], p[i + 1], p[i + 2])) n++;
  return n;
}`;
const red = "(r, g, b) => r > 200 && g < 40 && b < 40";

await check("bubble area follows value, bad values are skipped, a new maximum rescales", `
  const count = ${count};
  const { plot } = await mountAs("bubble3D", { data: [{ id: "a", x: 1, y: 1, z: 1, value: 100 }, { x: 0, y: 0, z: 0, value: -1 }, { x: 0, y: 0, z: 0 }],
    domain: { x: [0, 2], y: [0, 2], z: [0, 2] }, style: { "series-1": "red", background: "black", "bubble-max-size": 60, "bubble-outline-width": 0, ambient: 1, "floor-glow": 0 } });
  await frames();
  const big = await count(plot, ${red});
  plot.appendData({ id: "b", x: 0, y: 2, z: 0, series: 1, value: 400 }); await frames();
  const small = await count(plot, ${red});
  const d = plot.getDiagnostics(); plot.destroy();
  const ratio = big / small;
  return (d.skippedRows === 2 && Math.abs(big - Math.PI * 900) < 200 && ratio > 3.4 && ratio < 4.6) || { big, small, skipped: d.skippedRows };`);

await check("a lit bubble keeps its area and gets a highlight and a shaded side", `
  const count = ${count};
  const { plot } = await mountAs("bubble3D", { data: [{ id: "a", x: 1, y: 1, z: 1, value: 100 }], domain: { x: [0, 2], y: [0, 2], z: [0, 2] },
    style: { "series-1": "red", background: "black", "bubble-max-size": 60, "bubble-outline-width": 0, "floor-glow": 0, "axis-width": 0, "grid-width": 0 } });
  await frames();
  const all = await count(plot, (r) => r > 60);
  const light = await count(plot, (r, g) => r > 200 && g > 90);
  const shade = await count(plot, (r, g) => r > 60 && r < 215 && g < 60);
  plot.destroy();
  return (Math.abs(all - Math.PI * 900) < 200 && light > 20 && shade > 200) || { all, light, shade };`);

await check("a line joins the rows of a series in both renderers and follows upserts", `
  const count = ${count};
  const out = [];
  for (const renderer of ["auto", "canvas2d"]) {
    const { plot } = await mountAs("line3D", { renderer, data: [{ id: "a", x: 0, y: 1, z: 1 }, { id: "b", x: 2, y: 1, z: 1 }],
      domain: { x: [0, 2], y: [0, 2], z: [0, 2] }, style: { "series-1": "red", background: "black", "line-width": 4, "point-size": 1, "camera-azimuth": 0, "camera-elevation": 0 } });
    await frames();
    const flat = await count(plot, ${red});
    plot.upsertData({ id: "b", x: 0.2, y: 1, z: 1 }); await frames();
    const short = await count(plot, ${red});
    out.push(flat > 300 && short < flat / 4 ? true : { renderer, flat, short }); plot.destroy();
  }
  return out.every((v) => v === true) || out;`);

await check("a parametric curve extends, is replaced and removed, and rejects bad input", `
  const fn = (t) => [t, t % 2, 0];
  const { plot } = await mountAs("parametricCurve3D", { data: { id: "a", fn, from: 0, to: 10, samples: 11 } });
  await frames();
  const points = () => (plot.flush(), plot.getDiagnostics().points);
  const out = [points()];
  plot.appendData({ id: "a", to: 15 }); plot.appendData({ id: "a", to: 12 }); out.push(points());
  plot.upsertData({ id: "a", fn, from: 0, to: 1, samples: 3 }); out.push(points());
  let code; try { plot.setData([{ id: "b", fn, from: 1, to: 0 }]); } catch (e) { code = e.code; } out.push(code, points());
  plot.removeData(["a"]); out.push(points()); plot.destroy();
  return String(out) === "11,16,3,invalid-input,3,0" || out;`);

await check("bars upsert by key, tween, stack and are picked by ray in both renderers", `
  const out = [];
  for (const renderer of ["auto", "canvas2d"]) {
    const { box, plot } = await mountAs("bar3D", { renderer, data: [{ x: "a", z: "p", value: 5 }, { x: "a", z: "p", series: "s", value: 3 }],
      mode: "stacked", domain: [0, 10], style: { "series-1": "red", background: "black", ambient: 1, "camera-azimuth": 0, "camera-elevation": 0, "update-duration": "200ms" } });
    await frames();
    const count = ${count};
    const before = await count(plot, ${red});
    plot.appendData({ x: "a", z: "p", value: 1 }); await frames(2);
    const during = plot.getDiagnostics().draws;
    await new Promise((r) => setTimeout(r, 400)); await frames();
    const after = await count(plot, ${red});
    const animated = plot.getDiagnostics().draws > during;
    const rest = plot.getDiagnostics().draws; await frames(10);
    const idle = plot.getDiagnostics().draws === rest;
    let hit; plot.on("hover", (p) => (hit = p));
    const stage = box.querySelector(".v3d-stage"), r = stage.getBoundingClientRect();
    stage.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.58, bubbles: true, pointerId: 1 }));
    await frames();
    const state = { bars: plot.getDiagnostics().bars, shrunk: after < before / 3, animated, idle, hit: hit?.x };
    out.push(state.bars === 2 && state.shrunk && animated && idle && hit?.x === "a" ? true : { renderer, before, after, ...state });
    plot.destroy();
  }
  return out.every((v) => v === true) || out;`);

await check("surface and wireframe: live rows scroll, regions patch, holes, picking, bad input", `
  const count = ${count};
  const out = [];
  for (const [name, renderer] of [["surface3D", "auto"], ["surface3D", "canvas2d"], ["wireframe3D", "auto"]]) {
    const { box, plot } = await mountAs(name, { renderer, maxRows: 3, fill: "solid", domain: [0, 2],
      data: { x: [0, 1, 2], z: [0, 1, 2], values: [[1, 1, 1], [1, 1, 1], [1, 1, 1]] },
      style: { "series-1": "red", "wireframe-color": "red", background: "black", ambient: 1, "camera-azimuth": 0, "camera-elevation": 60, "line-width": 4 } });
    await frames();
    const full = await count(plot, ${red});
    let hit; plot.on("click", (p) => (hit = p));
    const stage = box.querySelector(".v3d-stage"), r = stage.getBoundingClientRect();
    stage.setPointerCapture = () => {};
    const at = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, pointerId: 1, button: 0 };
    stage.dispatchEvent(new PointerEvent("pointerdown", at)); stage.dispatchEvent(new PointerEvent("pointerup", at));
    plot.patchData({ column: 0, row: 0, values: [[NaN, NaN, NaN], [NaN, NaN, NaN]] }); await frames();
    const holed = await count(plot, ${red});
    plot.appendData([{ z: 3, values: [1, 1, 1] }, { z: 1, values: [1, 1, 1] }, { z: 4, values: [1] }]); await frames();
    const d = plot.getDiagnostics(), z = JSON.parse(plot.exportJSON()).data.z;
    let code; try { plot.setData({ x: [1, 0], z: [0, 1], values: [1, 1, 1, 1] }); } catch (e) { code = e.code; }
    const ok = full > 200 && holed < full * 0.6 && hit?.y === 1 && d.rows === 3 && d.skippedRows === 2 && String(z) === "1,2,3" && code === "invalid-input";
    out.push(ok || { name, renderer, full, holed, hit, rows: d.rows, skipped: d.skippedRows, z, code }); plot.destroy();
  }
  return out.every((v) => v === true) || out;`);

await check("contour levels follow live rows, are picked in both renderers and reject bad input", `
  const count = ${count};
  const out = [];
  for (const renderer of ["auto", "canvas2d"]) {
    const { box, plot } = await mountAs("contour3D", { renderer, color: "solid", levels: [0.5], maxRows: 3, domain: [0, 1],
      data: { x: [0, 1], z: [0, 1], values: [[0, 1], [0, 1]] },
      style: { "series-1": "red", "hover-color": "lime", background: "black", "line-width": 4, "camera-azimuth": 0, "camera-elevation": 89 } });
    await frames();
    const drawn = await count(plot, ${red});
    let hit; plot.on("hover", (p) => (hit = p));
    const stage = box.querySelector(".v3d-stage"), r = stage.getBoundingClientRect();
    stage.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, pointerId: 1 }));
    await frames();
    const marked = await count(plot, (r, g, b) => g > 200 && r < 40);
    plot.appendData([{ z: 2, values: [0, 0] }, { z: 2, values: [0, 1] }, { z: 3, values: [0, 0] }]); await frames();
    const d = plot.getDiagnostics(), z = JSON.parse(plot.exportJSON()).data.z;
    plot.update({ levels: [5] }); await frames();
    const none = await count(plot, (r, g, b) => (r > 200 && g < 40) || (g > 200 && r < 40));
    let code; try { plot.setData({ x: [1, 0], z: [0, 1], values: [1, 1, 1, 1] }); } catch (e) { code = e.code; }
    const ok = drawn > 100 && marked > 100 && hit?.level === 0.5 && d.levels === 1 && d.skippedRows === 1 && String(z) === "1,2,3" && none === 0 && code === "invalid-input";
    out.push(ok || { renderer, drawn, marked, hit, d, z, none, code }); plot.destroy();
  }
  return out.every((v) => v === true) || out;`);

await check("text labels upsert, patch and remove, stay text, are picked and never overlap", `
  const out = [];
  for (const renderer of ["auto", "canvas2d"]) {
    const { box, plot } = await mountAs("text3D", { renderer, live: { maxPoints: 3 }, domain: { x: [0, 2], y: [0, 2], z: [0, 2] },
      style: { "camera-azimuth": 0, "camera-elevation": 0 }, data: [{ id: "a", x: 1, y: 1, z: 1, text: "<b>first</b>", priority: 2 }, { id: "b", x: 1, y: 1, z: 1, text: "hidden behind", priority: 1 }, { x: 0, y: 0, z: 0, text: 5 }] });
    await frames();
    const shown = () => [...box.querySelectorAll(".v3d-text:not([hidden])")].map((e) => e.textContent);
    const first = String(shown()), html = box.querySelector(".v3d-text b");
    let clicked; plot.on("click", (p) => (clicked = p));
    const stage = box.querySelector(".v3d-stage"), label = box.querySelector(".v3d-text").getBoundingClientRect();
    stage.setPointerCapture = () => {};
    const at = { clientX: label.left + label.width / 2, clientY: label.top + label.height / 2, bubbles: true, pointerId: 1, button: 0 };
    stage.dispatchEvent(new PointerEvent("pointerdown", at)); stage.dispatchEvent(new PointerEvent("pointerup", at));
    await frames();
    const state = box.querySelector(".v3d-text").dataset.state;
    plot.applyBatch([{ op: "upsert", rows: { id: "b", x: 2, y: 2, z: 1, text: "moved" } }, { op: "patch", changes: [{ id: "a", text: "renamed" }, { id: "none", x: 1 }] }]);
    await frames();
    const second = shown().sort().join();
    plot.appendData([{ id: "c", x: 0, y: 0, z: 0, text: "c" }, { id: "d", x: 2, y: 0, z: 1, text: "d" }, { id: "d", x: 0, y: 0, z: 0, text: "again" }]); await frames();
    const d = plot.getDiagnostics();
    plot.removeData(["c", "d", "b"]); await frames();
    const ok = first === "<b>first</b>" && !html && clicked?.id === "a" && state === "selected" && second === "moved,renamed" &&
      d.texts === 3 && d.evictedRows === 1 && d.skippedRows === 3 && plot.getDiagnostics().texts === 0 && shown().length === 0;
    out.push(ok || { renderer, first, state, second, clicked, d }); plot.destroy();
  }
  return out.every((v) => v === true) || out;`);

await check("typed arrays are drawn in full, picked, and replaced by rows", `
  const count = 600000, x = new Float32Array(count), y = new Float32Array(count), z = new Float32Array(count);
  for (let i = 1; i < count; i++) { x[i] = (i * 0.754877666) % 1; y[i] = (i * 0.569840291) % 1; z[i] = (i * 0.3618) % 1; }
  x[0] = y[0] = z[0] = .5;
  const out = [];
  for (const options of [{}, { renderer: "canvas2d" }]) {
    const { box, plot } = mount({ ...options, style: { "colormap-low": "red", "colormap-mid": "red", "colormap-high": "red", "cloud-depth-shade": 0, "cloud-fog": 0 } });
    plot.setArrays({ x, y, z });
    for (let i = 0; i < 20; i++) await frames();
    const image = await createImageBitmap(await plot.exportPNG());
    const c = new OffscreenCanvas(image.width, image.height).getContext("2d"); c.drawImage(image, 0, 0);
    const px = c.getImageData(0, 0, image.width, image.height).data;
    let red = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] < 40) red++;
    const stage = box.querySelector(".v3d-stage"), r = stage.getBoundingClientRect();
    let hovered; plot.on("hover", (p) => (hovered = p));
    stage.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, pointerId: 1 }));
    await frames();
    const marked = !box.querySelector(".v3d-marker").hidden && box.querySelector(".v3d-tooltip").textContent.includes("x:");
    const total = plot.getDiagnostics().points;
    let refused = false; try { plot.appendData({ x: 0, y: 0, z: 0 }); } catch (e) { refused = e.code === "invalid-input"; }
    plot.setData([{ x: 1, y: 1, z: 1 }]); await frames();
    out.push(red > 1000, hovered?.x !== undefined, marked, total === count, refused, plot.getDiagnostics().points === 1);
    plot.destroy();
  }
  return out.every(Boolean) || out;`);

await check("a plot made in a detached container reads its CSS once it is on the page", `
  const rules = document.createElement("style");
  rules.textContent = ".late { width: 400px; height: 500px; --v3d-background: black; --v3d-series-1: red; --v3d-camera-azimuth: 80; --v3d-camera-elevation: 50 }";
  document.head.append(rules);
  const shot = async (attachFirst) => {
    const box = document.createElement("div"); box.className = "late";
    const host = document.querySelector("#host"); host.textContent = "";
    if (attachFirst) host.append(box);
    const plot = scatter3D(box, { data: ${rows} });
    if (!attachFirst) host.append(box);
    await frames(6);
    const card = box.querySelector(".v3d-card"), png = await (await plot.exportPNG()).arrayBuffer();
    const out = [card.clientHeight, card.style.getPropertyValue("--_v3d-background"), new Uint8Array(png).join()];
    plot.destroy();
    return out;
  };
  const early = await shot(true), late = await shot(false);
  rules.remove();
  return String(early) === String(late) || { early: early.slice(0, 2), late: late.slice(0, 2), samePicture: early[2] === late[2] };`);

if (browser.errors.length) { failed++; console.log(browser.errors.slice(0, 3).join("\n")); }
await browser.close();
process.exitCode = failed ? 1 : 0;
