/** Screenshot the demo at DPR 1 and 2, dark and light, and compare with the goldens. `--update` rewrites them. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { open } from "./browser.mjs";
import { diff } from "./png.mjs";

const at = (p) => fileURLToPath(new URL(`../test/${p}`, import.meta.url));
const update = process.argv.includes("--update");
mkdirSync(at("golden"), { recursive: true });
mkdirSync(at("out"), { recursive: true });
let failed = 0;
for (const plot of ["scatter3D", "bubble3D", "line3D", "parametricCurve3D", "bar3D", "surface3D", "wireframe3D", "contour3D", "text3D"]) for (const dpr of [1, 2]) {
  for (const scheme of ["dark", "light"]) {
    const browser = await open({ dpr, scheme });
    await browser.goto(`demos/${plot}.html`);
    await browser.evaluate("new Promise(r => setTimeout(r, 500))");
    const shot = await browser.screenshot();
    const name = `${plot}-${scheme}-${dpr}x.png`;
    writeFileSync(at(`out/${name}`), shot);
    if (browser.errors.length) {
      console.log(`${name}: page errors, not compared`);
    } else if (update || !existsSync(at(`golden/${name}`))) {
      writeFileSync(at(`golden/${name}`), shot);
      console.log(`${name}: golden written (not compared)`);
    } else {
      const n = diff(readFileSync(at(`golden/${name}`)), shot);
      failed += n ? 1 : 0;
      console.log(`${name}: ${n} differing pixels`);
    }
    if (browser.errors.length) { failed++; console.error(browser.errors.join("\n")); }
    await browser.close();
  }
}
process.exitCode = failed ? 1 : 0;
