/** Fails on anything that breaks the hard constraints. */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export function audit(root) {
  const problems = [];
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  if (Object.keys(pkg.dependencies ?? {}).length) problems.push("package.json has runtime dependencies");
  const extra = Object.keys(pkg.devDependencies ?? {}).filter((d) => !["typescript", "@types/node"].includes(d));
  if (extra.length) problems.push(`extra dev dependencies: ${extra}`);
  for (const entry of readdirSync(join(root, "src"), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(root, path);
    if (/\.[cm]?js$/.test(name)) problems.push(`${name}: JavaScript file in src/`);
    const text = readFileSync(path, "utf8");
    if (name.endsWith(".ts")) {
      for (const [, spec] of text.matchAll(/(?:from\s+|import\s*\(?\s*)["']([^"']+)["']/g))
        if (!spec.startsWith(".")) problems.push(`${name}: bare or remote import "${spec}"`);
      if (text.includes("Math.random")) problems.push(`${name}: Math.random`);
    }
    if (name !== join("src", "core", "theme.ts") && /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(\s*\d/.test(text))
      problems.push(`${name}: colour literal outside the theme module`);
  }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = audit(fileURLToPath(new URL("..", import.meta.url)));
  for (const p of problems) console.error(p);
  console.log(problems.length ? `audit: ${problems.length} problem(s)` : "audit: pass");
  process.exitCode = problems.length ? 1 : 0;
}
