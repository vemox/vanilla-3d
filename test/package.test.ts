import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { VARS } from "../src/core/theme.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const source = (): string =>
  readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.(ts|css)$/.test(f) && !f.endsWith("theme.ts"))
    .map((f) => readFileSync(join(root, "src", f), "utf8")).join("\n");

test("every variable is used and documented", () => {
  const code = source();
  const docs = readFileSync(join(root, "docs/css-variables.md"), "utf8");
  for (const name of Object.keys(VARS)) {
    assert.ok(docs.includes(`\`--v3d-${name}\``), `${name} is undocumented`);
    const used = code.includes(`"${name}"`) || new RegExp(`style\\.${name}\\b`).test(code) || (name.startsWith("series-") && code.includes("`series-${"));
    assert.ok(used, `${name} is unused`);
  }
});

test("the export map lists every plot and every target exists", () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  for (const file of readdirSync(join(root, "src/plots"))) assert.ok(pkg.exports[`./${file.slice(0, -3)}`]);
  for (const target of Object.values(pkg.exports))
    for (const path of typeof target === "string" ? [target] : Object.values(target as Record<string, string>))
      assert.ok(existsSync(join(root, path)), path);
});

test("a packed install imports one subpath from a fresh folder without side effects", () => {
  const dir = mkdtempSync(join(tmpdir(), "v3d-consumer-"));
  const run = (cmd: string, args: string[], cwd: string): string => execFileSync(cmd, args, { cwd, encoding: "utf8" });
  const tarball = run("npm", ["pack", "--ignore-scripts", "--silent", "--pack-destination", dir], root).trim();
  writeFileSync(join(dir, "package.json"), '{"type":"module"}');
  run("npm", ["install", "--offline", "--no-audit", "--no-fund", join(dir, tarball)], dir);
  const code = `const m = await import("@vemox/vanilla-3d/scatter3D"); console.log(typeof m.scatter3D, typeof globalThis.document)`;
  assert.equal(run("node", ["--input-type=module", "-e", code], dir).trim(), "function undefined");
  rmSync(dir, { recursive: true, force: true });
});
