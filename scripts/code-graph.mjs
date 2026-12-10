#!/usr/bin/env node
// Code graph for drift audits (docs/projects/quality/README.md, DRIFT_AUDIT.md).
// Deterministic, dependency-free, incremental. No AI in the loop.
//
// Roots (explicit allowlist): src/, crates/*/src/, src-tauri/src/. Nothing else
// is walked (no target/, node_modules/, reference-packages/, music/, data/ ...).
// Git history is read with one `git log` call, cached per HEAD.
//
// Nodes: files (folder, area, language, lines, exports, setting ids, concepts,
//        community, PageRank), CSS assets imported by TS, and folders.
// Edges, each with a `type` and a `w` (weights: docs/projects/quality/graph-weights.json):
//   import   TS relative import / export-from / dynamic / CSS import; Rust `mod x;`,
//            `crate::`/`super::` paths and cross-crate `voiceloop_*::` paths.
//            Weighted by named symbols; type-only and side-effect imports count less.
//   cochange two files changed together in several commits (normalised support)
//   clone    two files share identical non-trivial source lines (copy-paste)
//   setting  two files reference the same app setting id (settings sprawl)
//   semantic two files in different folders share a concept token in their
//            filename or exported PascalCase names
//   name     two files in different folders export the same symbol name (noteName, Setting)
//   folder   folder contains file or sub-folder
//
// Usage (npm run graph -- <flags>):
//   (none)              compact summary (~40 lines), writes target/code-graph/graph.json
//   --diff              changes since the previous run's graph; the day-to-day drift check
//   --focus <x>         neighbourhood of a file / path prefix, or files of a concept
//   --check             exit 1 on a new concept module outside its designated shared
//                       folder (docs/projects/quality/graph-allowlist.json); npm run graph:check
//   --update-allowlist  record the current outside modules as known (baseline)
//   --json              print only the graph file path
//   --tests             include test files      --top N   rows per section (default 6)
// Per-file parse results are cached in target/code-graph/cache.json by mtime+size.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const T0 = performance.now();
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "target/code-graph");
const GRAPH = path.join(OUT_DIR, "graph.json");
const CACHE = path.join(OUT_DIR, "cache.json");
const QDIR = path.join(ROOT, "docs/projects/quality");
const ALLOWLIST = path.join(QDIR, "graph-allowlist.json");
const WEIGHTS = path.join(QDIR, "graph-weights.json");
const CACHE_VERSION = 5;

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : d;
};
const INCLUDE_TESTS = flag("--tests");
const TOP = Number(opt("--top", 6));
const FOCUS = opt("--focus", null);
const readJson = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return d; } };
const W = readJson(WEIGHTS, null);
if (!W) { console.error(`code-graph: missing ${path.relative(ROOT, WEIGHTS)}`); process.exit(2); }

const CONCEPTS = [
  "Keyboard", "Piano", "Staff", "Notation", "Meter", "Tuner", "Pitch", "Range", "Score",
  "Preview", "Widget", "Settings", "Course", "Scale", "Chord", "Interval", "Rhythm", "Beat",
  "Tempo", "Metronome", "Canvas", "Frame", "Session", "Attempt", "Difficulty", "Shortcut",
  "Panel", "Drawer", "Menu", "Explain", "Library", "Melody", "Start", "Grade", "Color",
  "Label", "Layout", "Loop", "Glide", "Voice", "Midi", "Mic", "Drum", "Timeline", "Clef",
  "Hold", "Steady", "Best", "Store",
];
const CONCEPT_OF = new Map(CONCEPTS.map((c) => [c.toLowerCase(), c]));

// ------------------------------------------------------------------ files
const rel = (p) => path.relative(ROOT, p).split(path.sep).join("/");
function walk(dir, exts, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.name.startsWith(".")) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, exts, out);
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}
const isTest = (r) => /\.test\.tsx?$/.test(r) || /(^|\/)tests?(\.rs|\/)/.test(r) || r.startsWith("src/test/");
let crateDirs = [];
try { crateDirs = fs.readdirSync(path.join(ROOT, "crates")).filter((d) => fs.existsSync(path.join(ROOT, "crates", d, "src"))).sort(); } catch {}
const RUST_ROOTS = [
  ...crateDirs.map((d) => ({ crate: d.replace(/-/g, "_"), dir: `crates/${d}/src` })),
  { crate: "voiceloop", dir: "src-tauri/src" },
];
const tsFiles = walk(path.join(ROOT, "src"), [".ts", ".tsx"]).map(rel).filter((r) => !r.endsWith(".d.ts"));
const rsFiles = RUST_ROOTS.flatMap((r) => walk(path.join(ROOT, r.dir), [".rs"]).map(rel));
const allFiles = [...tsFiles, ...rsFiles].filter((r) => INCLUDE_TESTS || !isTest(r)).sort();
const fileSet = new Set(allFiles);

// ------------------------------------------------------------------ parse (cached)
const cache = readJson(CACHE, {});
const cacheFiles = cache.version === CACHE_VERSION ? cache.files ?? {} : {};
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}
const TRIVIAL = /^(import\b|use\b|export\s*\{|export \* from|\}|\)|\]|pub mod\b|mod\b|#\[|\/\/|\*)/;

/** Raw, context-free facts about one file; resolution happens after. */
function parse(r) {
  const raw = fs.readFileSync(path.join(ROOT, r), "utf8");
  const src = stripComments(raw);
  const exportsSet = new Set();
  const imports = []; // { spec, names, typeOnly, side }
  if (r.endsWith(".rs")) {
    for (const m of src.matchAll(/\bpub(?:\([^)]*\))?\s+(?:async\s+)?(?:unsafe\s+)?(?:fn|struct|enum|trait|type|const|static|mod)\s+([A-Za-z_]\w*)/g)) exportsSet.add(m[1]);
    for (const m of src.matchAll(/^\s*(?:pub(?:\([^)]*\))?\s+)?mod\s+(\w+)\s*;/gm)) imports.push({ spec: `mod:${m[1]}`, names: 1 });
    for (const m of src.matchAll(/\buse\s+([^;]+);/g)) for (const p of expandUse(m[1])) imports.push({ spec: p, names: 1 });
    for (const m of src.matchAll(/\b((?:crate|super|voiceloop_\w+)(?:::\w+)+)/g)) imports.push({ spec: m[1], names: 0 });
  } else {
    for (const m of src.matchAll(/export\s+(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|interface|type|enum|abstract\s+class)\s+([A-Za-z_$][\w$]*)/g)) exportsSet.add(m[1]);
    for (const m of src.matchAll(/export\s*(?:type\s*)?\{([^}]*)\}(?!\s*from)/g))
      for (const part of m[1].split(",")) { const n = part.trim().split(/\s+as\s+/).pop()?.trim(); if (n) exportsSet.add(n); }
    for (const m of src.matchAll(/\b(import|export)\s+(type\s+)?([^;"'`]*?)\s*from\s*["']([^"']+)["']/g)) {
      if (!m[4].startsWith(".")) continue;
      const clause = m[3];
      const brace = clause.match(/\{([^}]*)\}/);
      const inner = brace ? brace[1].split(",").map((s) => s.trim()).filter(Boolean) : [];
      const outside = clause.replace(/\{[^}]*\}/, "").split(",").map((s) => s.trim()).filter(Boolean);
      const names = Math.max(1, inner.length + outside.length);
      const typeOnly = !!m[2] || (inner.length > 0 && outside.length === 0 && inner.every((n) => n.startsWith("type ")));
      imports.push({ spec: m[4], names, typeOnly });
      if (m[1] === "export") for (const n of inner) exportsSet.add(n.replace(/^type\s+/, "").split(/\s+as\s+/).pop());
    }
    for (const m of src.matchAll(/import\s*\(\s*["'](\.[^"']+)["']\s*\)/g)) imports.push({ spec: m[1], names: 1 });
    for (const m of src.matchAll(/^\s*import\s*["'](\.[^"']+)["']/gm)) imports.push({ spec: m[1], names: 1, side: true });
  }
  const strings = new Set(), templates = new Set();
  if (!r.endsWith(".rs")) {
    for (const m of raw.matchAll(/["'`]([a-zA-Z]\w*(?:\.[\w-]+)+)["'`]/g)) strings.add(m[1]);
    for (const m of raw.matchAll(/`([a-zA-Z][\w.]*\$\{[^`]*)`/g)) if (m[1].includes(".")) templates.add(m[1]);
  }
  const lineHashes = new Set();
  for (const line of src.split("\n")) {
    const t = line.trim().replace(/\s+/g, " ");
    if (t.length >= W.clone.minLineLength && !TRIVIAL.test(t)) lineHashes.add(fnv(t));
  }
  return { lines: raw.split("\n").length, exports: [...exportsSet].sort(), imports, strings: [...strings], templates: [...templates], lineHashes: [...lineHashes] };
}
function expandUse(body) {
  body = body.replace(/\s+/g, "");
  const i = body.indexOf("{");
  if (i < 0) return [body];
  let depth = 0, end = -1;
  for (let k = i; k < body.length; k++) {
    if (body[k] === "{") depth++;
    else if (body[k] === "}" && --depth === 0) { end = k; break; }
  }
  if (end < 0) return [body.slice(0, i)];
  const prefix = body.slice(0, i), parts = [];
  let cur = "";
  depth = 0;
  for (const ch of body.slice(i + 1, end)) {
    if (ch === "{") depth++;
    if (ch === "}") depth--;
    if (ch === "," && depth === 0) { parts.push(cur); cur = ""; } else cur += ch;
  }
  if (cur) parts.push(cur);
  return parts.flatMap((p) => expandUse(prefix + p));
}

const parsed = new Map();
let reparsed = 0;
const newCacheFiles = {};
for (const r of allFiles) {
  const st = fs.statSync(path.join(ROOT, r));
  const key = `${st.mtimeMs}:${st.size}`;
  let entry = cacheFiles[r];
  if (!entry || entry.key !== key) { entry = { key, ...parse(r) }; reparsed++; }
  newCacheFiles[r] = entry;
  parsed.set(r, entry);
}

// ------------------------------------------------------------------ git co-change (cached per HEAD)
let head = null;
try { head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim(); } catch {}
let commits = cache.version === CACHE_VERSION && cache.git?.head === head && cache.git?.n === W.cochange.commits && cache.git.commits?.length ? cache.git.commits : null;
if (!commits && head) {
  commits = [];
  try {
    const log = execFileSync("git", ["log", "-n", String(W.cochange.commits), "--name-only", "--pretty=format:@@", "--", "src", "crates", "src-tauri"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 });
    for (const block of log.split("@@").slice(1)) {
      const files = block.split("\n").map((s) => s.trim()).filter(Boolean);
      if (files.length) commits.push(files);
    }
  } catch {}
}
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(CACHE, JSON.stringify({ version: CACHE_VERSION, files: newCacheFiles, git: { head, n: W.cochange.commits, commits: commits ?? [] } }));

// ------------------------------------------------------------------ resolve imports
const rustMod = new Map(), rustFileMod = new Map();
for (const root of RUST_ROOTS)
  for (const r of rsFiles.filter((f) => f.startsWith(root.dir + "/"))) {
    let p = r.slice(root.dir.length + 1).replace(/\.rs$/, "").split("/");
    if (p[p.length - 1] === "mod") p.pop();
    if (p.length === 1 && (p[0] === "lib" || p[0] === "main")) p = [];
    rustFileMod.set(r, { crate: root.crate, mod: p });
    rustMod.set([root.crate, ...p].join("::"), r);
  }
const crateNames = new Set(RUST_ROOTS.map((r) => r.crate));
function resolveRust(from, spec) {
  const me = rustFileMod.get(from);
  if (!me) return null;
  if (spec.startsWith("mod:")) return rustMod.get([me.crate, ...me.mod, spec.slice(4)].join("::")) ?? null;
  let segs = spec.split("::").filter(Boolean), crate = me.crate, mod;
  if (segs[0] === "crate") { mod = []; segs = segs.slice(1); }
  else if (segs[0] === "super" || segs[0] === "self") {
    mod = [...me.mod];
    while (segs[0] === "super" || segs[0] === "self") if (segs.shift() === "super") mod.pop();
  } else if (crateNames.has(segs[0])) { crate = segs.shift(); mod = []; }
  else return null;
  while (segs.length && crateNames.has(segs[0])) { crate = segs.shift(); mod = []; } // re-exported crates
  let best = rustMod.get([crate, ...mod].join("::")) ?? null;
  for (let k = 1; k <= segs.length; k++) best = rustMod.get([crate, ...mod, ...segs.slice(0, k)].join("::")) ?? best;
  return best;
}
const assets = new Set();
function resolveTs(from, spec) {
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(from), spec));
  if (/\.(css|json|svg)$/.test(base)) {
    if (fs.existsSync(path.join(ROOT, base))) { assets.add(base); return base; }
    return null;
  }
  for (const c of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]) if (fileSet.has(c)) return c;
  return null;
}

// ------------------------------------------------------------------ settings ids
const REGISTRY = "src/settings/registry.ts";
const SETTINGS_OWNERS = new Set([REGISTRY, "src/settings/appSettings.ts"]);
const registryText = fileSet.has(REGISTRY) ? fs.readFileSync(path.join(ROOT, REGISTRY), "utf8") : "";
const settingIds = new Set();
for (const m of registryText.matchAll(/^\s*"([a-zA-Z]\w*(?:\.[\w-]+)+)"\??\s*:/gm)) settingIds.add(m[1]);
for (const m of registryText.matchAll(/\bid:\s*"([^"]+)"/g)) settingIds.add(m[1]);
// Engine-owned ("transport" source) entries are read through their `key`, not their id.
const engineOwned = new Set([...registryText.matchAll(/\bid:\s*"([^"]+)",\s*source:\s*"(?!app")/g)].map((m) => m[1]));
function settingRefs(p) {
  const found = new Set(p.strings.filter((s) => settingIds.has(s)));
  for (const t of p.templates) {
    const re = new RegExp("^" + t.split(/\$\{[^}]*\}/).map((s) => s.replace(/[.*+?^()|[\]\\]/g, "\\$&")).join("[\\w-]+") + "$");
    for (const id of settingIds) if (re.test(id)) found.add(id);
  }
  return [...found].sort();
}

// ------------------------------------------------------------------ nodes and raw edges
const folderOf = (r) => path.posix.dirname(r);
const areaOf = (r) => {
  const p = r.split("/");
  if (p[0] === "src") return p.length > 2 ? `src/${p[1]}` : "src";
  if (p[0] === "crates") return `crates/${p[1]}`;
  return p[0];
};
const short = (a) => a.replace(/^src\//, "").replace(/^crates\/voiceloop-/, "rs:").replace(/\/src\//, "/");
const splitWords = (name) =>
  name.replace(/\.(tsx?|rs)$/, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w.toLowerCase());
const semanticIgnore = new Set(W.semantic.ignoreFiles ?? []);

const nodes = new Map(), edges = [];
const importW = new Map(); // "from|to" -> weight
for (const r of allFiles) {
  const p = parsed.get(r);
  const named = p.exports.filter((e) => /^[A-Z]/.test(e) && !/^[A-Z0-9_]+$/.test(e));
  const words = [...splitWords(path.posix.basename(r)), ...named.flatMap(splitWords)];
  const concepts = semanticIgnore.has(r) ? [] : [...new Set(words.map((w) => CONCEPT_OF.get(w) ?? CONCEPT_OF.get(w.replace(/s$/, ""))).filter(Boolean))].sort();
  nodes.set(r, {
    id: r, kind: "file", lang: r.endsWith(".rs") ? "rs" : "ts", folder: folderOf(r), area: areaOf(r), lines: p.lines,
    exports: p.exports, settings: r.endsWith(".rs") || SETTINGS_OWNERS.has(r) ? [] : settingRefs(p), concepts,
  });
  const agg = new Map(); // to -> { names, typeOnly, side }
  for (const imp of p.imports) {
    const to = r.endsWith(".rs") ? resolveRust(r, imp.spec) : resolveTs(r, imp.spec);
    if (!to || to === r) continue;
    const a = agg.get(to) ?? { names: 0, typeOnly: true, side: true };
    a.names += imp.names;
    a.typeOnly &&= !!imp.typeOnly;
    a.side &&= !!imp.side;
    agg.set(to, a);
  }
  for (const [to, a] of agg) {
    const w = a.side ? W.import.sideEffect
      : Math.min(W.import.max, W.import.base + W.import.perExtraSymbol * Math.max(0, a.names - 1)) * (a.typeOnly ? W.import.typeOnlyFactor : 1);
    const wr = Math.round(w * 100) / 100;
    edges.push({ type: "import", from: r, to, w: wr, ...(a.typeOnly && !a.side ? { typeOnly: true } : {}), ...(a.side ? { sideEffect: true } : {}) });
    importW.set(`${r}|${to}`, wr);
  }
}
for (const a of [...assets].sort()) nodes.set(a, { id: a, kind: "asset", folder: folderOf(a), area: areaOf(a) });
const folders = new Set();
for (const r of allFiles) {
  let d = folderOf(r);
  edges.push({ type: "folder", from: `dir:${d}`, to: r, w: 0 });
  while (d && d !== "." && !folders.has(d)) {
    folders.add(d);
    const parent = path.posix.dirname(d);
    if (parent !== ".") edges.push({ type: "folder", from: `dir:${parent}`, to: `dir:${d}`, w: 0 });
    d = parent;
  }
}
for (const d of [...folders].sort()) nodes.set(`dir:${d}`, { id: `dir:${d}`, kind: "folder", folder: d });

const fileNodes = allFiles.map((f) => nodes.get(f));
const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const groupBy = (key) => {
  const m = new Map();
  for (const n of fileNodes) for (const k of n[key]) { if (!m.has(k)) m.set(k, []); m.get(k).push(n.id); }
  return m;
};
function pairs(groups, { sameFolder = true, maxGroup = Infinity } = {}) {
  const out = new Map();
  for (const [k, files] of groups) {
    if (files.length > maxGroup) continue;
    for (let i = 0; i < files.length; i++) for (let j = i + 1; j < files.length; j++) {
      if (!sameFolder && folderOf(files[i]) === folderOf(files[j])) continue;
      const pk = pairKey(files[i], files[j]);
      if (!out.has(pk)) out.set(pk, []);
      out.get(pk).push(k);
    }
  }
  return out;
}
const byId = groupBy("settings"), byConcept = groupBy("concepts");
const settingPairs = pairs(byId);
const byName = new Map();
for (const n of fileNodes) for (const x of n.exports) {
  if (x.length < 5 || W.name.ignore.includes(x)) continue;
  if (!byName.has(x)) byName.set(x, []);
  byName.get(x).push(n.id);
}
const namePairs = pairs(byName, { sameFolder: false, maxGroup: W.name.maxFiles });
const semPairs = pairs(byConcept, { sameFolder: false });
const lineGroups = new Map();
for (const f of allFiles) for (const h of parsed.get(f).lineHashes) { if (!lineGroups.has(h)) lineGroups.set(h, []); lineGroups.get(h).push(f); }
const clonePairs = pairs(lineGroups, { maxGroup: W.clone.maxFilesPerLine });
const round = (x) => Math.round(x * 100) / 100;
for (const [pk, ids] of [...settingPairs].sort()) { const [a, b] = pk.split("|"); edges.push({ type: "setting", from: a, to: b, w: round(Math.min(W.setting.max, W.setting.perId * ids.length)), ids }); }
for (const [pk, cs] of [...semPairs].sort()) { const [a, b] = pk.split("|"); edges.push({ type: "semantic", from: a, to: b, w: round(Math.min(W.semantic.max, W.semantic.perConcept * cs.length)), concepts: cs }); }
for (const [pk, ns] of [...namePairs].sort()) { const [a, b] = pk.split("|"); edges.push({ type: "name", from: a, to: b, w: round(Math.min(W.name.max, W.name.perName * ns.length)), names: ns }); }
for (const [pk, ls] of [...clonePairs].sort()) { const [a, b] = pk.split("|"); edges.push({ type: "clone", from: a, to: b, w: round(Math.min(W.clone.max, W.clone.perLine * ls.length)), lines: ls.length }); }

// co-change: support = shared commits / min(commits of a, commits of b)
const changes = new Map(), shared = new Map();
for (const c of commits ?? []) {
  const fs_ = [...new Set(c.filter((f) => fileSet.has(f)))].sort();
  if (fs_.length < 2 || fs_.length > W.cochange.maxFilesPerCommit) { for (const f of fs_) changes.set(f, (changes.get(f) ?? 0) + 1); continue; }
  for (const f of fs_) changes.set(f, (changes.get(f) ?? 0) + 1);
  for (let i = 0; i < fs_.length; i++) for (let j = i + 1; j < fs_.length; j++) { const k = `${fs_[i]}|${fs_[j]}`; shared.set(k, (shared.get(k) ?? 0) + 1); }
}
for (const [k, n] of [...shared].sort()) {
  if (n < W.cochange.minShared) continue;
  const [a, b] = k.split("|");
  const support = n / Math.min(changes.get(a), changes.get(b));
  edges.push({ type: "cochange", from: a, to: b, w: round(W.cochange.weight * support), commits: n });
}

// ------------------------------------------------------------------ weighted analysis
const imports = edges.filter((e) => e.type === "import" && fileSet.has(e.to));
const hasImport = new Set(imports.map((e) => pairKey(e.from, e.to)));

// PageRank over weighted imports (who is depended on).
{
  const ids = allFiles, idx = new Map(ids.map((f, i) => [f, i])), N = ids.length, d = W.pagerank.damping;
  const outW = new Float64Array(N), outs = ids.map(() => []);
  for (const e of imports) { const i = idx.get(e.from), j = idx.get(e.to); outs[i].push([j, e.w]); outW[i] += e.w; }
  let pr = new Float64Array(N).fill(1 / N);
  for (let it = 0; it < W.pagerank.iterations; it++) {
    const next = new Float64Array(N).fill((1 - d) / N);
    let dangling = 0;
    for (let i = 0; i < N; i++) if (!outW[i]) dangling += pr[i];
    for (let i = 0; i < N; i++) { next[i] += (d * dangling) / N; for (const [j, w] of outs[i]) next[j] += (d * pr[i] * w) / outW[i]; }
    pr = next;
  }
  ids.forEach((f, i) => { nodes.get(f).pagerank = Math.round(pr[i] * N * 100) / 100; });
}

// Undirected weighted graph for community detection: every evidence type plus a weak same-folder tie.
const und = new Map();
const addU = (a, b, w) => {
  if (a === b || !w) return;
  for (const [x, y] of [[a, b], [b, a]]) { if (!und.has(x)) und.set(x, new Map()); und.get(x).set(y, (und.get(x).get(y) ?? 0) + w); }
};
for (const e of edges) if (e.type !== "folder" && fileSet.has(e.from) && fileSet.has(e.to)) addU(e.from, e.to, e.w);
{
  const byFolder = new Map();
  for (const f of allFiles) { const d = folderOf(f); if (!byFolder.has(d)) byFolder.set(d, []); byFolder.get(d).push(f); }
  for (const fs_ of byFolder.values()) for (let i = 0; i < fs_.length; i++) for (let j = i + 1; j < fs_.length; j++) addU(fs_[i], fs_[j], W.folder.sibling);
}

/** Louvain modularity clustering (deterministic: fixed node order). Returns node -> community index. */
function louvain(nodeIds, adjacency, gamma) {
  const at = new Map(nodeIds.map((id, i) => [id, i]));
  let graph = nodeIds.map((id) => [...(adjacency.get(id) ?? new Map())].filter(([n]) => at.has(n)).map(([n, w]) => [at.get(n), w]));
  let selfW = nodeIds.map(() => 0);
  let membership = nodeIds.map((_, i) => i);
  for (let level = 0; level < 10; level++) {
    const n = graph.length;
    const k = graph.map((nb, i) => nb.reduce((s, [, w]) => s + w, 0) + selfW[i]);
    const m2 = k.reduce((s, x) => s + x, 0);
    if (!m2) break;
    const comm = [...Array(n).keys()], tot = [...k];
    let moved = false, improved = true;
    for (let pass = 0; improved && pass < 50; pass++) {
      improved = false;
      for (let i = 0; i < n; i++) {
        const ci = comm[i];
        const wTo = new Map();
        for (const [j, w] of graph[i]) wTo.set(comm[j], (wTo.get(comm[j]) ?? 0) + w);
        tot[ci] -= k[i];
        let best = ci, bestGain = (wTo.get(ci) ?? 0) - (gamma * tot[ci] * k[i]) / m2;
        for (const [c, w] of wTo) {
          const gain = w - (gamma * tot[c] * k[i]) / m2;
          if (gain > bestGain + 1e-12) { best = c; bestGain = gain; }
        }
        tot[best] += k[i];
        if (best !== ci) { comm[i] = best; improved = moved = true; }
      }
    }
    if (!moved) break;
    const ids = [...new Set(comm)], renum = new Map(ids.map((c, i) => [c, i]));
    membership = membership.map((c) => renum.get(comm[c]));
    const agg = ids.map(() => new Map()), aggSelf = ids.map(() => 0);
    for (let i = 0; i < n; i++) {
      const ci = renum.get(comm[i]);
      aggSelf[ci] += selfW[i];
      for (const [j, w] of graph[i]) {
        const cj = renum.get(comm[j]);
        if (ci === cj) aggSelf[ci] += w;
        else agg[ci].set(cj, (agg[ci].get(cj) ?? 0) + w);
      }
    }
    graph = agg.map((mp) => [...mp]);
    selfW = aggSelf;
  }
  return membership;
}
// Omnipresent modules (Bunch practice): very high fan-in utilities glue everything into one
// cluster, so they are left out of clustering and get a community of their own.
const fanIn = new Map();
for (const e of imports) fanIn.set(e.to, (fanIn.get(e.to) ?? 0) + 1);
const omnipresent = new Set(allFiles.filter((f) => (fanIn.get(f) ?? 0) >= W.louvain.omnipresentFanIn));
const clustered = allFiles.filter((f) => !omnipresent.has(f));
const memberOf = new Map();
louvain(clustered, und, W.louvain.resolution).forEach((c, i) => memberOf.set(clustered[i], c));
let nextC = Math.max(-1, ...memberOf.values()) + 1;
for (const f of omnipresent) memberOf.set(f, nextC++);
const membership = allFiles.map((f) => memberOf.get(f));
allFiles.forEach((f, i) => { nodes.get(f).community = membership[i]; });
const communities = new Map();
allFiles.forEach((f, i) => { if (!communities.has(membership[i])) communities.set(membership[i], []); communities.get(membership[i]).push(f); });
const communityInfo = [...communities].map(([id, files]) => {
  const areaCount = {};
  for (const f of files) areaCount[areaOf(f)] = (areaCount[areaOf(f)] ?? 0) + 1;
  const areas = Object.entries(areaCount).sort((a, b) => b[1] - a[1]);
  const top = [...files].sort((a, b) => nodes.get(b).pagerank - nodes.get(a).pagerank)[0];
  return { id, size: files.length, areas, majority: areas[0][0], majorityShare: areas[0][1] / files.length, top, files };
});
// Mixed communities: a cross-area module the folders do not show.
const mixed = communityInfo.filter((c) => !omnipresent.has(c.files[0]) && c.size >= 4 && c.areas.filter(([, n]) => n >= 2).length >= 2 && c.majorityShare < 0.75)
  .sort((a, b) => b.size - a.size);
// Misplaced: a file whose community is mostly another area, and whose ties there beat its own area's.
const tieTo = (f, pred) => [...(und.get(f) ?? new Map())].filter(([g]) => pred(g)).reduce((s, [, w]) => s + w, 0);
const misplaced = [];
for (const c of communityInfo) {
  if (c.size < 4 || c.majorityShare < 0.6) continue;
  for (const f of c.files) {
    if (areaOf(f) === c.majority || /(^|\/)(lib|main|mod)\.rs$/.test(f)) continue;
    // Shared on purpose: imported from 3+ areas.
    if (new Set(imports.filter((e) => e.to === f).map((e) => areaOf(e.from))).size >= 3) continue;
    const there = tieTo(f, (g) => nodes.get(g)?.community === c.id && areaOf(g) === c.majority);
    const home = tieTo(f, (g) => areaOf(g) === areaOf(f));
    if (there > home && there >= 1.5) misplaced.push({ file: f, to: c.majority, there: round(there), home: round(home) });
  }
}
misplaced.sort((a, b) => b.there - b.home - (a.there - a.home));

// Duplicate candidates: similar files (clone/name/setting evidence) in different folders with no import between them.
const sim = new Map();
const addSim = (e, why) => {
  if (!fileSet.has(e.from) || !fileSet.has(e.to) || folderOf(e.from) === folderOf(e.to)) return;
  // Rust <-> TS type mirrors are intentional (AGENTS.md: domain types mirrored by hand).
  if (nodes.get(e.from).lang !== nodes.get(e.to).lang) return;
  const k = pairKey(e.from, e.to);
  if (hasImport.has(k)) return;
  const s = sim.get(k) ?? { score: 0, why: [] };
  s.score += e.w;
  s.why.push(why);
  sim.set(k, s);
};
for (const e of edges) {
  if (e.type === "clone") addSim(e, `${e.lines} shared lines`);
  else if (e.type === "semantic") addSim(e, e.concepts.join("/"));
  else if (e.type === "name") addSim(e, `same name ${e.names.slice(0, 2).join("/")}`);
  else if (e.type === "setting") addSim(e, `${e.ids.length} setting${e.ids.length > 1 ? "s" : ""}`);
}
const duplicates = [...sim].map(([k, s]) => ({ pair: k.split("|"), score: round(s.score), why: s.why }))
  .filter((d) => d.why.length >= 2 || /lines|same name/.test(d.why[0]))
  .sort((a, b) => b.score - a.score || a.pair[0].localeCompare(b.pair[0]));
// Repeated snippets: the same non-trivial line in 3+ files (copy-paste helpers, magic tables).
const snippets = [...lineGroups].filter(([, fs_]) => fs_.length >= 3 && fs_.length <= 8 && new Set(fs_.map(folderOf)).size >= 1)
  .map(([h, fs_]) => ({ hash: h, files: fs_ }))
  .sort((a, b) => b.files.length - a.files.length || a.files[0].localeCompare(b.files[0]));
function snippetText(sn) {
  const src = stripComments(fs.readFileSync(path.join(ROOT, sn.files[0]), "utf8"));
  for (const line of src.split("\n")) { const t = line.trim().replace(/\s+/g, " "); if (fnv(t) === sn.hash) return t; }
  return "?";
}
// Group snippets by identical file sets so one copied block reports once.
const snippetBlocks = new Map();
for (const sn of snippets) { const k = sn.files.join(","); if (!snippetBlocks.has(k)) snippetBlocks.set(k, []); snippetBlocks.get(k).push(sn); }
const blocks = [...snippetBlocks].map(([k, list]) => ({ files: k.split(","), lines: list.length, sample: list[0] }))
  .sort((a, b) => b.files.length * b.lines - a.files.length * a.lines);
// Hidden coupling: files that keep changing together but neither imports the other.
const hidden = edges.filter((e) => e.type === "cochange" && !omnipresent.has(e.from) && !omnipresent.has(e.to) && !hasImport.has(pairKey(e.from, e.to)) && areaOf(e.from) !== areaOf(e.to) && e.commits >= 3)
  .sort((a, b) => b.w - a.w || b.commits - a.commits);

// Martin coupling per area: Ca = outside files depending on it, Ce = outside files it depends on, I = Ce/(Ca+Ce).
const ca = new Map(), ce = new Map();
for (const e of imports) {
  const a = areaOf(e.from), b = areaOf(e.to);
  if (a === b) continue;
  if (!ca.has(b)) ca.set(b, new Set()); ca.get(b).add(e.from);
  if (!ce.has(a)) ce.set(a, new Set()); ce.get(a).add(e.to);
}
const martin = [...new Set(allFiles.map(areaOf))].map((a) => {
  const A = ca.get(a)?.size ?? 0, E = ce.get(a)?.size ?? 0;
  return { area: a, ca: A, ce: E, instability: A + E ? round(E / (A + E)) : 0 };
}).sort((x, y) => x.instability - y.instability);

// Cross-area imports and cycles
const areaPairs = new Map();
for (const e of imports) { const a = areaOf(e.from), b = areaOf(e.to); if (a !== b) areaPairs.set(`${a} -> ${b}`, (areaPairs.get(`${a} -> ${b}`) ?? 0) + 1); }
const structural = (e) => {
  const a = rustFileMod.get(e.from), b = rustFileMod.get(e.to);
  if (!a || !b || a.crate !== b.crate) return false;
  const pa = a.mod.join("::"), pb = b.mod.join("::");
  return pb.startsWith(pa ? pa + "::" : "") || pa.startsWith(pb ? pb + "::" : "");
};
const adj = new Map();
for (const e of imports) if (!structural(e)) { if (!adj.has(e.from)) adj.set(e.from, []); adj.get(e.from).push(e.to); }
const fileCycles = [];
{
  let index = 0;
  const idx = new Map(), low = new Map(), on = new Set(), stack = [];
  const strong = (v) => {
    idx.set(v, index); low.set(v, index++); stack.push(v); on.add(v);
    for (const w of adj.get(v) ?? []) {
      if (!idx.has(w)) { strong(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (on.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
    }
    if (low.get(v) === idx.get(v)) {
      const comp = [];
      let w;
      do { w = stack.pop(); on.delete(w); comp.push(w); } while (w !== v);
      if (comp.length > 1) fileCycles.push(comp.sort());
    }
  };
  for (const v of allFiles) if (!idx.has(v)) strong(v);
}
const areaCycles = [];
for (const [k, n] of areaPairs) {
  const [a, b] = k.split(" -> ");
  const back = areaPairs.get(`${b} -> ${a}`);
  if (back && a < b) areaCycles.push({ areas: [a, b], counts: [n, back] });
}
const conceptClusters = [...byConcept]
  .map(([concept, files]) => ({ concept, files, areas: [...new Set(files.map(areaOf))].sort() }))
  .filter((c) => c.areas.length > 1)
  .sort((a, b) => b.areas.length - a.areas.length || b.files.length - a.files.length);
const settingSprawl = [...byId]
  .map(([id, files]) => ({ id, files, areas: [...new Set(files.map(areaOf))].sort() }))
  .filter((s) => s.areas.length > 1)
  .sort((a, b) => b.areas.length - a.areas.length || a.id.localeCompare(b.id));

// Same-meaning settings in different namespaces: ids whose last segment reduces to the same
// word set (rangeLowMidi, keyboard.lowMidi and midiLowNote all become "low midi").
const dropWords = new Set(W.settingsTwins.dropWords);
const twinGroups = new Map();
for (const id of [...settingIds].filter((x) => !x.startsWith("effects.") && !x.startsWith("keyboard.colors."))) {
  const leaf = id.split(".").pop();
  const words = [...new Set(splitWords(leaf).map((w) => w.replace(/s$/, "")).filter((w) => !dropWords.has(w)))].sort();
  if (!words.length) continue;
  const k = words.join(" ");
  if (!twinGroups.has(k)) twinGroups.set(k, []);
  twinGroups.get(k).push(id);
}
const allTwins = [...twinGroups].map(([key, ids]) => ({ key, ids, namespaces: [...new Set(ids.map((x) => x.split(".").slice(0, -1).join(".")))] }))
  .filter((g) => g.namespaces.length >= 2)
  .sort((a, b) => b.ids.length - a.ids.length || a.key.localeCompare(b.key));
// A group is settled when its ids are one shared setting plus per-tool overrides (registry
// `inherits`), or when SETTINGS_INDEX.md's "Similar names, different settings" table lists
// them in one row with the reason they stay separate. Only the rest are reported.
const inheritsOf = new Map();
{
  let cur = null;
  for (const m of registryText.matchAll(/\bid:\s*"([^"]+)"|\binherits:\s*"([^"]+)"/g)) {
    if (m[1]) cur = m[1];
    else if (cur) inheritsOf.set(cur, m[2]);
  }
}
const rootOf = (id) => { let k = id; for (let n = 0; n < 10 && inheritsOf.has(k); n++) k = inheritsOf.get(k); return k; };
const INDEX_PATH = path.join(ROOT, "docs/projects/settings/SETTINGS_INDEX.md");
const indexText = fs.existsSync(INDEX_PATH) ? fs.readFileSync(INDEX_PATH, "utf8") : "";
const distinctRows = [];
{
  const sec = indexText.split(/^## /m).find((x) => x.startsWith("Similar names, different settings")) ?? "";
  for (const line of sec.split("\n")) if (line.startsWith("|")) {
    const ids = [...line.matchAll(/`([a-zA-Z]\w*(?:\.[\w-]+)+)`/g)].map((m) => rootOf(m[1]));
    // A row whose reason says PENDING is a planned merge: the group stays reported.
    if (ids.length > 1) distinctRows.push({ ids: new Set(ids), pending: /PENDING/.test(line) });
  }
}
let twinsInherited = 0, twinsTriaged = 0;
const settingTwins = allTwins.filter((g) => {
  const roots = [...new Set(g.ids.map(rootOf))];
  if (roots.length < 2) { twinsInherited++; return false; }
  const row = distinctRows.find((r) => roots.every((x) => r.ids.has(x)));
  if (row && !row.pending) { twinsTriaged++; return false; }
  if (row) g.pending = true;
  return true;
});

// Allowlist: designated shared homes per concept, known outside modules, external setting consumers.
const allow = readJson(ALLOWLIST, { concepts: {}, known: [], externalSettings: [] });
const unreferencedSettings = [...settingIds]
  .filter((id) => !byId.has(id) && !id.startsWith("effects.") && !engineOwned.has(id) && !(allow.externalSettings ?? []).includes(id))
  .filter((id) => registryText.split(`"${id}"`).length - 1 <= 3) // more = read by a registry helper
  .sort();
const outsideModules = [];
for (const [concept, homes] of Object.entries(allow.concepts ?? {}))
  for (const f of byConcept.get(concept) ?? [])
    if ((allow.scope ?? ["src/"]).some((sc) => f.startsWith(sc)) && !homes.some((h) => f === h || f.startsWith(h.replace(/\/?$/, "/")))) outsideModules.push(`${concept} ${f}`);
outsideModules.sort();
const knownSet = new Set(allow.known ?? []);
const newOutside = outsideModules.filter((x) => !knownSet.has(x));

// SETTINGS_INDEX.md
let indexMissing = [], indexNoRegistry = [];
try {
  const idx = indexText;
  const defs = new Set([...registryText.matchAll(/\bid:\s*"([^"]+)"/g)].map((m) => m[1]));
  indexMissing = [...defs].filter((id) => !idx.includes(`\`${id}\``)).sort();
  for (const line of idx.split("\n")) {
    const m = line.match(/^\|\s*`([a-z]+(?:\.[\w-]+)+)`\s*\|.*\|\s*(exists|wired)\s*\|\s*$/);
    if (m && !settingIds.has(m[1])) indexNoRegistry.push(m[1]);
  }
} catch {}

// ------------------------------------------------------------------ diff vs previous graph
const prev = readJson(GRAPH, null);
const diff = { newFiles: [], removedFiles: [], newImports: [], removedImports: [], newClones: [], newConceptDuplicates: [], newSettingReaders: [] };
if (prev) {
  const pf = new Set(prev.nodes.filter((n) => n.kind === "file").map((n) => n.id));
  diff.newFiles = allFiles.filter((f) => !pf.has(f));
  diff.removedFiles = [...pf].filter((f) => !fileSet.has(f));
  const keyOf = (e) => `${e.from} -> ${e.to}`;
  const pe = new Set(prev.edges.filter((e) => e.type === "import").map(keyOf));
  const ce_ = new Set(edges.filter((e) => e.type === "import").map(keyOf));
  diff.newImports = [...ce_].filter((k) => !pe.has(k));
  diff.removedImports = [...pe].filter((k) => !ce_.has(k));
  const pc = new Map(prev.edges.filter((e) => e.type === "clone").map((e) => [pairKey(e.from, e.to), e.lines]));
  for (const e of edges) if (e.type === "clone" && folderOf(e.from) !== folderOf(e.to) && e.lines > (pc.get(pairKey(e.from, e.to)) ?? 0)) diff.newClones.push(`${short(e.from)} ~ ${short(e.to)} (${e.lines} lines)`);
  const prevNode = new Map(prev.nodes.map((n) => [n.id, n]));
  for (const n of fileNodes) {
    const o = prevNode.get(n.id);
    for (const c of n.concepts) if (!o?.concepts?.includes(c) && (byConcept.get(c)?.length ?? 0) > 1) diff.newConceptDuplicates.push(`${c}: ${n.id} (+${byConcept.get(c).length - 1} others)`);
    for (const s of n.settings) if (!o?.settings?.includes(s)) diff.newSettingReaders.push(`${s}: ${n.id}${byId.get(s).length > 1 ? ` (now ${byId.get(s).length} readers)` : ""}`);
  }
}

// ------------------------------------------------------------------ write
const counts = { files: fileNodes.length, folders: folders.size, assets: assets.size, commits: commits?.length ?? 0 };
for (const t of ["import", "cochange", "clone", "name", "setting", "semantic", "folder"]) counts[t] = edges.filter((e) => e.type === t).length;
const graph = {
  generatedAt: new Date().toISOString(),
  options: { includeTests: INCLUDE_TESTS, concepts: CONCEPTS, weights: W },
  counts, nodes: [...nodes.values()], edges,
  analysis: {
    hubs: [...fileNodes].sort((a, b) => b.pagerank - a.pagerank).slice(0, 40).map((n) => ({ id: n.id, pagerank: n.pagerank })),
    martin, crossAreaImports: [...areaPairs].sort((a, b) => b[1] - a[1]).map(([pair, count]) => ({ pair, count })),
    duplicates: duplicates.slice(0, 100), repeatedBlocks: blocks.slice(0, 50).map((b) => ({ files: b.files, lines: b.lines })), omnipresent: [...omnipresent], hiddenCoupling: hidden.slice(0, 50), mixedCommunities: mixed, misplaced,
    communities: communityInfo.map(({ id, size, areas, top }) => ({ id, size, areas, top })),
    fileCycles, areaCycles, conceptClusters, settingSprawl, settingTwins, unreferencedSettings, outsideModules, newOutside,
    settingsIndex: { missingRows: indexMissing, rowsWithoutRegistryEntry: indexNoRegistry },
    // Uncapped sizes for before/after comparisons (the lists above are truncated).
    totals: { duplicates: duplicates.length, repeatedBlocks: blocks.length, fileCycles: fileCycles.length, areaCycles: areaCycles.length, settingTwins: settingTwins.length, settingTwinsAll: allTwins.length, settingTwinsInherited: twinsInherited, settingTwinsTriaged: twinsTriaged, indexRowsWithoutRegistry: indexNoRegistry.length },
  },
  diff: prev ? diff : null,
};
// --check and --focus are read-only so they never move the --diff baseline.
if (!flag("--check") && !FOCUS) fs.writeFileSync(GRAPH, JSON.stringify(graph));
if (flag("--update-allowlist")) { allow.known = outsideModules; fs.writeFileSync(ALLOWLIST, JSON.stringify(allow, null, 2) + "\n"); }

// ------------------------------------------------------------------ print
const out = [];
const p = (s = "") => out.push(s);
const ms = Math.round(performance.now() - T0);
const headLine = `graph: ${counts.files} files (${reparsed} parsed) edges import=${counts.import} cochange=${counts.cochange} clone=${counts.clone} name=${counts.name} setting=${counts.setting} semantic=${counts.semantic}; ${ms}ms -> ${rel(GRAPH)}`;
const sec = (title, list, n = 12) => { if (list.length) { p(`${title} (${list.length}):`); for (const x of list.slice(0, n)) p(`  ${x}`); if (list.length > n) p(`  ... ${list.length - n} more`); } };

if (flag("--json")) {
  console.log(rel(GRAPH));
} else if (flag("--check")) {
  p(headLine);
  if (newOutside.length) {
    p(`FAIL: ${newOutside.length} new concept module(s) outside the designated shared folder (${rel(ALLOWLIST)}):`);
    for (const x of newOutside) p(`  ${x}`);
    p("Reuse or move into the shared module, or add the entry to `known` with a reason.");
  } else p(`OK: no new concept modules outside designated folders (${outsideModules.length} known).`);
  console.log(out.join("\n"));
  process.exit(newOutside.length ? 1 : 0);
} else if (FOCUS) {
  p(headLine);
  if (CONCEPT_OF.has(FOCUS.toLowerCase())) {
    const c = CONCEPT_OF.get(FOCUS.toLowerCase());
    p(`Concept ${c}: ${(byConcept.get(c) ?? []).length} files`);
    for (const f of byConcept.get(c) ?? []) p(`  ${f}  (${nodes.get(f).lines} lines, community ${nodes.get(f).community})`);
  } else {
    const targets = allFiles.filter((f) => f === FOCUS || f.startsWith(FOCUS));
    if (!targets.length) p(`No file or concept matches "${FOCUS}".`);
    const tset = new Set(targets);
    const ev = (f) => edges.filter((e) => (e.from === f || e.to === f) && !["import", "folder"].includes(e.type) && !tset.has(e.from === f ? e.to : e.from));
    for (const f of targets.slice(0, 25)) {
      const n = nodes.get(f);
      p(`${f}  ${n.lines} lines, pagerank ${n.pagerank}, community ${n.community}`);
      const ins = imports.filter((e) => e.to === f && !tset.has(e.from)).map((e) => short(e.from));
      const outs = edges.filter((e) => e.type === "import" && e.from === f && !tset.has(e.to)).map((e) => short(e.to));
      if (ins.length) p(`  imported by: ${ins.join(", ")}`);
      if (outs.length) p(`  imports:     ${outs.join(", ")}`);
      const other = ev(f).sort((a, b) => b.w - a.w).slice(0, 6)
        .map((e) => `${e.type}:${short(e.from === f ? e.to : e.from)}(${e.lines ?? e.commits ?? (e.concepts ?? e.ids ?? []).join("/")})`);
      if (other.length) p(`  related:     ${other.join(", ")}`);
    }
    if (targets.length > 25) p(`... ${targets.length - 25} more files`);
  }
  console.log(out.join("\n"));
} else if (flag("--diff")) {
  p(headLine);
  if (!prev) p("No previous graph: this run is the baseline. Run --diff again after a change.");
  else {
    p(`Since ${prev.generatedAt}:`);
    sec("New files", diff.newFiles);
    sec("Removed files", diff.removedFiles);
    sec("New imports", diff.newImports.map((k) => k.split(" -> ").map(short).join(" -> ")));
    sec("Removed imports", diff.removedImports.map((k) => k.split(" -> ").map(short).join(" -> ")));
    sec("New or grown cross-folder clones", diff.newClones);
    sec("New concept duplicates", diff.newConceptDuplicates);
    sec("New setting readers", diff.newSettingReaders);
    sec("New modules outside designated folders", newOutside);
    if (!Object.values(diff).some((l) => l.length) && !newOutside.length) p("No structural changes.");
  }
  console.log(out.join("\n"));
} else {
  p(headLine);
  p(`Hubs (PageRank): ${graph.analysis.hubs.slice(0, TOP).map((h) => `${short(h.id)} ${h.pagerank}`).join(", ")}`);
  const big = martin.filter((m) => m.ca + m.ce >= 10);
  p(`Instability Ce/(Ca+Ce), stable first: ${big.map((m) => `${short(m.area)} ${m.instability}`).join(", ")}`);
  p("Cross-area hotspots:");
  for (const x of graph.analysis.crossAreaImports.slice(0, 4)) p(`  ${String(x.count).padStart(3)}  ${short(x.pair)}`);
  p("Duplicate candidates (similar, different folders, no import between):");
  for (const d of duplicates.slice(0, TOP + 2)) p(`  ${String(d.score).padStart(4)}  ${short(d.pair[0])} ~ ${short(d.pair[1])}  [${d.why.join(", ")}]`);
  p("Repeated code in 3+ files (lines x files: sample):");
  for (const b of blocks.slice(0, 5)) p(`  ${b.lines}x${b.files.length} ${b.files.map(short).join(", ")}: ${snippetText(b.sample).slice(0, 70)}`.slice(0, 200));
  p("Hidden coupling (change together, no import):");
  for (const e of hidden.slice(0, 4)) p(`  ${short(e.from)} ~ ${short(e.to)}  (${e.commits} commits)`);
  p(`Communities: ${communities.size}; mixing areas:`);
  for (const c of mixed.slice(0, 4)) p(`  #${c.id} ${c.size} files around ${short(c.top)}: ${c.areas.slice(0, 4).map(([a, n]) => `${short(a)} ${n}`).join(", ")}`);
  p(`Misplaced? (tied more to another area's community) ${misplaced.length}: ${misplaced.slice(0, 5).map((m) => `${short(m.file)} -> ${short(m.to)}`).join(", ")}`);
  // Frontend only here: Rust <-> TS name overlap is mostly the hand-mirrored domain types.
  const fe = conceptClusters.map((c) => ({ ...c, fa: c.areas.filter((x) => x.startsWith("src")) })).filter((c) => c.fa.length > 1).sort((a, b) => b.fa.length - a.fa.length);
  p(`Frontend concepts across areas (areas): ${fe.slice(0, 10).map((c) => `${c.concept} ${c.fa.length}`).join(", ")}`);
  p(`Settings: ${settingSprawl.length} ids read from 2+ areas (${settingSprawl.slice(0, 3).map((s) => `${s.id} x${s.areas.length}`).join(", ")}); ${unreferencedSettings.length} unread${unreferencedSettings.length ? ` (${unreferencedSettings.slice(0, 3).join(", ")})` : ""}; index: ${indexMissing.length} missing rows, ${indexNoRegistry.length} rows not in registry`);
  p(`Same-meaning settings in 2+ namespaces: ${settingTwins.length} open of ${allTwins.length} groups (${twinsInherited} shared via inherits, ${twinsTriaged} triaged distinct in SETTINGS_INDEX)${settingTwins.length ? "; " : ""}${settingTwins.slice(0, 6).map((g) => `${g.key} x${g.ids.length}${g.pending ? " (PENDING)" : ""}`).join(", ")}`);
  p(`Concept modules outside designated folders: ${outsideModules.length} (${newOutside.length} new)`);
  p(`Cycles: ${fileCycles.length} file cycles, ${areaCycles.length} mutual area pairs; e.g.`);
  for (const c of fileCycles.slice(-3)) p(`  ${c.map(short).join(" <-> ")}`.slice(0, 150));
  const t = graph.analysis.totals;
  p(`Totals: ${t.duplicates} duplicate candidates, ${t.repeatedBlocks} repeated-code groups, ${t.fileCycles} file cycles, ${t.settingTwins} open same-meaning settings groups (of ${t.settingTwinsAll})`);
  p("More: --diff | --focus <path|concept> | --check | --top N | --json");
  console.log(out.join("\n"));
}
