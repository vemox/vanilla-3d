/** Builds site/dist from the compiled library. Node built-ins only: the library allows no other tools. */
import process from "node:process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sizes } from "../scripts/size.mjs";
import { entries } from "../changelog/sync.mjs";
import { seoFiles } from "./docs-kit/seo.js";
import { paddleEnv, paddleTag } from "./docs-kit/paddle/config.js";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
if (!existsSync(at("dist/index.js"))) {
  console.error("dist/ is missing: run `npm run build` first.");
  process.exit(1);
}
const out = at("site/dist");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const [from, to] of [["site/index.html", "index.html"], ["site/logo.svg", "logo.svg"], ["site/app", "app"], ["site/docs-kit", "docs-kit"], ["dist", "lib"]])
  cpSync(at(from), `${out}/${to}`, { recursive: true });
rmSync(`${out}/docs-kit/verify`, { recursive: true, force: true });
const page = paddleTag(readFileSync(at("site/index.html"), "utf8"), paddleEnv(at(".env")), console.log);
writeFileSync(`${out}/index.html`, page);

const releases = new Map();
for (const [id, label] of [["components", "Library"], ["docs", "Docs site"]]) {
  for (const { name, date, body } of entries(id)) {
    const [intro, ...groups] = body.split(/^### /m);
    const release = releases.get(name) ?? { version: name, date: null, parts: [] };
    release.date ??= date;
    release.parts.push({ id, label, intro: intro.trim(), groups: groups.map((text) => {
      const [title, ...rest] = text.split("\n");
      return { title: title.trim(), items: rest.join("\n").split(/^- /m).slice(1).map((item) => item.replace(/\s+/g, " ").trim()) };
    }) });
    releases.set(name, release);
  }
}
const pkg = JSON.parse(readFileSync(at("package.json"), "utf8"));
const meta = {
  version: pkg.version,
  largestKb: Math.ceil(Math.max(...sizes(at("dist")).map((plot) => plot.bytes)) / 1000),
  releases: [...releases.values()].sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true })),
};
writeFileSync(`${out}/app/meta.js`, `export default ${JSON.stringify(meta)};\n`);
writeFileSync(`${out}/.nojekyll`, "");
for (const [file, text] of seoFiles(page, { name: "Vanilla 3D", base: "https://vemox.github.io/vanilla-3d/" })) writeFileSync(`${out}/${file}`, text);
console.log(`site/dist is ready (${pkg.version})`);
