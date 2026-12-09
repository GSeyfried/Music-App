#!/usr/bin/env node
// Check every relative markdown link (file and #anchor) in docs/, README.md and AGENTS.md.
// Usage: npm run docs:links   (exits 1 when something is broken; prints one line per problem)
// Fast and dependency-free: reads only *.md under docs/ plus the two root files.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith(".md")) files.push(p);
  }
};
walk(path.join(ROOT, "docs"));
files.push(path.join(ROOT, "README.md"), path.join(ROOT, "AGENTS.md"));

// GitHub-style heading slugs, with -1, -2 suffixes for repeats.
const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
const anchorCache = new Map();
function anchors(file) {
  if (anchorCache.has(file)) return anchorCache.get(file);
  const set = new Set();
  const counts = {};
  let inCode = false;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (/^```/.test(line)) inCode = !inCode;
    if (inCode) continue;
    const m = /^#{1,6}\s+(.*)$/.exec(line);
    if (!m) continue;
    const s = slug(m[1].replace(/`/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"));
    const c = counts[s] ?? 0;
    counts[s] = c + 1;
    set.add(c ? `${s}-${c}` : s);
  }
  anchorCache.set(file, set);
  return set;
}

let bad = 0;
for (const file of files) {
  let inCode = false;
  fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (/^```/.test(line)) inCode = !inCode;
    if (inCode) return;
    const re = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
    let m;
    while ((m = re.exec(line))) {
      const href = m[1];
      if (/^(https?:|mailto:|#$)/.test(href)) continue;
      let [p, a] = href.split("#");
      p = p.replace(/:\d+(-\d+)?$/, ""); // file.ts:12 style links
      const target = p ? path.resolve(path.dirname(file), decodeURIComponent(p)) : file;
      const where = `${path.relative(ROOT, file)}:${i + 1}`;
      if (!fs.existsSync(target)) {
        console.log(`MISSING ${where} -> ${href}`);
        bad++;
      } else if (a && target.endsWith(".md") && !anchors(target).has(a)) {
        console.log(`ANCHOR  ${where} -> ${href}`);
        bad++;
      }
    }
  });
}
console.log(`docs links: ${bad} broken in ${files.length} files`);
process.exit(bad ? 1 : 0);
