#!/usr/bin/env node
// Fails when any `var(--name)` used under src/ has no definition anywhere.
//
// Scans src/**/*.css plus .ts/.tsx sources (inline style strings, canvas
// theme lookups). A custom property counts as defined when some CSS file
// declares `--name:` or some TS/TSX file sets it (`"--name": …` in a style
// object or `setProperty("--name", …)`). Usages with a fallback
// (`var(--x, …)`) are still checked: the fallback hides the bug in one theme.
//
// Usage: node scripts/check-css-vars.mjs   (exit 1 + list when undefined)

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const srcDir = join(root, "src");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(css|tsx?)$/.test(name)) out.push(path);
  }
  return out;
}

const files = walk(srcDir);
const defined = new Set();
/** @type {Map<string, string[]>} */
const used = new Map();

const USE = /var\(\s*(--[A-Za-z0-9_-]+)/g;
const CSS_DEF = /(--[A-Za-z0-9_-]+)\s*:/g;
const TS_DEF = /["'`](--[A-Za-z0-9_-]+)["'`](?:\s+as\s+\w+\s*\])?\s*[:,\]]/g;

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const isCss = file.endsWith(".css");
  for (const m of text.matchAll(isCss ? CSS_DEF : TS_DEF)) defined.add(m[1]);
  // Template literals like `--track-${n}` define/use a family; treat the
  // prefix as defined if any member is.
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    for (const m of line.matchAll(USE)) {
      const name = m[1];
      const where = `${relative(root, file)}:${i + 1}`;
      if (!used.has(name)) used.set(name, []);
      used.get(name).push(where);
    }
  });
}

const missing = [...used.entries()]
  .filter(([name]) => !defined.has(name))
  // `var(--track-` from a template literal: accept when any --track-N exists.
  .filter(([name]) => !(name.endsWith("-") && [...defined].some((d) => d.startsWith(name))))
  .sort(([a], [b]) => a.localeCompare(b));

if (missing.length) {
  console.error(`Undefined CSS custom properties (${missing.length}):`);
  for (const [name, wheres] of missing) {
    console.error(`  ${name}  ${wheres.slice(0, 4).join(", ")}${wheres.length > 4 ? ` (+${wheres.length - 4})` : ""}`);
  }
  process.exit(1);
}
console.log(`css vars ok: ${used.size} used, all defined`);
