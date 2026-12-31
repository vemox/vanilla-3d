import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { problems } from "../../changelog/sync.mjs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("every plot in src/plots has a docs page", () => {
  const plots = readdirSync(new URL("../../src/plots", import.meta.url)).map((file) => file.replace(/\.ts$/, "")).sort();
  const listed = [...read("site/app/content.js").matchAll(/^ {2}(\w+): \["[^"]+", "[^"]+", "/gm)].map((found) => found[1]).sort();
  assert.deepEqual(listed, plots);
});

test("the changelog folder follows the package version and CHANGELOG.md matches it", () => {
  assert.deepEqual(problems(), []);
});
