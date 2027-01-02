import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

test("the build makes the docs folder when it is missing", (t) => {
  const copy = mkdtempSync(join(tmpdir(), "v3d-build-"));
  t.after(() => rmSync(copy, { recursive: true, force: true }));
  for (const path of ["src", "scripts", "package.json", "tsconfig.json"]) cpSync(join(root, path), join(copy, path), { recursive: true });
  symlinkSync(join(root, "node_modules"), join(copy, "node_modules"), "junction");
  execFileSync(process.execPath, [join(copy, "scripts/build.mjs")], { stdio: "pipe" });
  assert.ok(existsSync(join(copy, "docs/css-variables.md")));
});
