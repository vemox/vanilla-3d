/** Generate export lists, styles module and variable docs, then compile. */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const write = (path, text) => {
  let old = "";
  try { old = readFileSync(at(path), "utf8"); } catch {}
  if (old === text) return;
  mkdirSync(dirname(at(path)), { recursive: true });
  writeFileSync(at(path), text);
};

const plots = readdirSync(at("src/plots")).filter((f) => f.endsWith(".ts")).map((f) => f.slice(0, -3)).sort();
write("src/index.ts", plots.map((p) => `export * from "./plots/${p}.ts";\n`).join(""));

const css = readFileSync(at("src/style.css"), "utf8");
write("src/styles.ts", `// Generated from style.css by scripts/build.mjs.
export const css: string = ${JSON.stringify(css)};

/** Add the stylesheet to the document once. */
export function injectStyles(target: Document = document): HTMLStyleElement {
  const id = "vanilla-3d-styles";
  const old = target.getElementById(id);
  if (old) return old as HTMLStyleElement;
  const style = target.createElement("style");
  style.id = id;
  style.textContent = css;
  target.head.append(style);
  return style;
}
`);

const entry = (path) => ({ types: `./dist/${path}.d.ts`, default: `./dist/${path}.js` });
const pkg = JSON.parse(readFileSync(at("package.json"), "utf8"));
pkg.exports = {
  ".": entry("index"),
  ...Object.fromEntries(plots.map((p) => [`./${p}`, entry(`plots/${p}`)])),
  "./live": entry("live/index"),
  "./loaders": entry("loaders/index"),
  "./styles": entry("styles"),
  "./style.css": { types: "./dist/style.css.d.ts", default: "./dist/style.css" },
  "./package.json": "./package.json",
};
write("package.json", JSON.stringify(pkg, null, 2) + "\n");
write("jsr.json", JSON.stringify({
  $schema: "https://jsr.io/schema/config-file.v1.json",
  name: pkg.name,
  version: pkg.version,
  license: pkg.license,
  exports: {
    ".": "./src/index.ts",
    ...Object.fromEntries(plots.map((p) => [`./${p}`, `./src/plots/${p}.ts`])),
    "./live": "./src/live/index.ts",
    "./loaders": "./src/loaders/index.ts",
    "./styles": "./src/styles.ts",
  },
  publish: { include: ["src/**/*.ts", "README.md", "LICENSE", "jsr.json"] },
}, null, 2) + "\n");

rmSync(at("dist"), { recursive: true, force: true });
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
execFileSync(process.execPath, [tsc, "-p", at("tsconfig.json")], { stdio: "inherit" });
for (const file of readdirSync(at("dist"), { recursive: true }).filter((f) => f.endsWith(".js"))) {
  const code = readFileSync(at(`dist/${file}`), "utf8");
  writeFileSync(at(`dist/${file}`), code.replace(/^[ \t]*\/\*[\s\S]*?\*\/[ \t]*\r?\n|^[ \t]*\/\/.*\r?\n|^[ \t]+/gm, ""));
}
copyFileSync(at("src/style.css"), at("dist/style.css"));
writeFileSync(at("dist/style.css.d.ts"), "export {};\n");

const { VARS } = await import("../dist/core/theme.js");
const show = (v) => (Array.isArray(v) ? v.map((x) => `\`${x}\``).join(" / ") : `\`${v}\``);
write("docs/css-variables.md", `# CSS variables

Generated from \`src/core/theme.ts\`. Order: option in code, \`--v3d-*\`, \`--charts-*\`, theme.
Colour defaults are listed as dark / light / high contrast.

| Variable | Type | Default | Range | Falls back to | Effect |
|---|---|---|---|---|---|
${Object.entries(VARS).map(([n, s]) => `| \`--v3d-${n}\` | ${s.type} | ${show(s.value)} | ${s.min === undefined ? "" : `${s.min} – ${s.max}`} | ${s.charts ? `\`--charts-${s.charts}\`` : ""} | ${s.help} |`).join("\n")}
`);
console.log(`dist/ is ready: ${plots.length} plot(s)`);
