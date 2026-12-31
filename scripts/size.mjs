/** Gzip size of each plot's import graph. Fails on a budget break, or a plot importing a plot or ./live. */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

export const BUDGET = { simple: 45_000 };

export function graph(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const code = readFileSync(entry, "utf8");
  for (const [, spec] of code.matchAll(/(?:^|\n)\s*(?:import|export)\b[^;'"]*?["'](\.[^"']+)["']/g))
    graph(resolve(dirname(entry), spec), seen);
  return seen;
}

export function sizes(dist) {
  return readdirSync(join(dist, "plots")).filter((f) => f.endsWith(".js")).map((file) => {
    const entry = join(dist, "plots", file);
    const files = [...graph(entry)];
    const bytes = files.reduce((sum, f) => sum + gzipSync(readFileSync(f)).length, 0);
    const foreign = files.filter((f) => f !== entry && (f.includes(`${sep}plots${sep}`) || f.endsWith("registry.js") || f.includes(`${sep}live${sep}`)));
    return { plot: file.slice(0, -3), bytes, budget: BUDGET.simple, files: files.length, foreign };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let ok = true;
  for (const r of sizes(fileURLToPath(new URL("../dist", import.meta.url)))) {
    const pass = r.bytes <= r.budget && !r.foreign.length;
    ok &&= pass;
    console.log(`size: ${r.plot} ${(r.bytes / 1000).toFixed(1)} kB of ${r.budget / 1000} kB, ${r.files} files, ${pass ? "pass" : "FAIL"}`);
  }
  process.exitCode = ok ? 0 : 1;
}
