/** `make dev`: build the site, serve it, and build again when a source file changes. Reload the page to see it. */
import process from "node:process";
import { execSync } from "node:child_process";
import { watch } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const build = () => {
  try {
    execSync("npm run site:build", { cwd: root, stdio: "inherit" });
    return true;
  } catch {
    console.error("The build failed. Fix the error and save again.");
    return false;
  }
};
if (!build()) process.exit(1);
await import("./serve.mjs");

// src/index.ts and src/styles.ts are written by the build itself.
const generated = /^(index|styles)\.ts$/;
let timer;
for (const folder of ["src", "site/app", "site/docs-kit", "changelog"]) {
  watch(root + folder, { recursive: true }, (_event, file) => {
    if (folder === "src" && generated.test(file ?? "")) return;
    clearTimeout(timer);
    timer = setTimeout(build, 200);
  });
}
