#!/usr/bin/env node
// OpenScore Lieder (CC0, github.com/OpenScore/Lieder): a searchable index of ~1,300 art songs
// (voice + piano, with lyrics) and on-demand download of the ones you want. Nothing is bundled.
//
//   node scripts/openscore-lieder.mjs index                 rebuild data/indexes/openscore-lieder.json from upstream metadata
//   node scripts/openscore-lieder.mjs search <words…> [--lang EN] [--composer schubert] [--limit 30]
//   node scripts/openscore-lieder.mjs fetch <id…>           download .mxl files to music/downloads/openscore-lieder/
//
// Downloaded .mxl files import directly in the Library (Import). The index stores metadata only.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDEX = path.join(ROOT, "data/indexes/openscore-lieder.json");
const OUT_DIR = path.join(ROOT, "music/downloads/openscore-lieder");
const REPO = "OpenScore/Lieder";
const RAW = `https://raw.githubusercontent.com/${REPO}/main`;

/** The upstream files are StrictYAML maps of `id:` → indented `key: value` lines. */
function parseIdMap(text) {
  const out = {};
  let current = null;
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const top = /^(\S[^:]*):\s*$/.exec(line);
    if (top) {
      current = out[top[1]] = {};
      continue;
    }
    const kv = /^\s+([^:]+):\s?(.*)$/.exec(line);
    if (kv && current) current[kv[1].trim()] = kv[2].trim().replace(/^'(.*)'$/, "$1").replace(/''/g, "'");
  }
  return out;
}

const encodePath = (p) => p.split("/").map(encodeURIComponent).join("/");
const mxlUrl = (e) => `${RAW}/scores/${encodePath(e.path)}/lc${e.id}.mxl`;
const pretty = (s) => s.replace(/_/g, " ");

async function get(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  return res;
}

async function buildIndex() {
  const [scores, sets, composers] = await Promise.all(
    ["scores.yaml", "sets.yaml", "composers.yaml"].map(async (f) => parseIdMap(await (await get(`${RAW}/data/${f}`)).text())),
  );
  const entries = Object.entries(scores).map(([id, s]) => {
    const set = sets[s.set_id] ?? {};
    const c = composers[set.composer_id] ?? {};
    const parts = s.path.split("/");
    return {
      id,
      title: pretty(parts.at(-1)),
      composer: c.name ?? pretty(parts[0]),
      composerSort: c.name_sort ?? pretty(parts[0]),
      years: c.born ? `${c.born}–${c.died ?? ""}` : undefined,
      set: set.name && !set.name.startsWith("Other songs by") ? set.name : undefined,
      lyricist: s.lyricist || undefined,
      language: s.language || undefined,
      instruments: s.instruments || undefined,
      path: s.path,
      page: set.link,
    };
  });
  entries.sort((a, b) => a.composerSort.localeCompare(b.composerSort) || a.title.localeCompare(b.title));
  const index = {
    schemaVersion: 1,
    source: `https://github.com/${REPO}`,
    licence: "CC0-1.0 (credit to OpenScore requested, not required)",
    built: new Date().toISOString().slice(0, 10),
    count: entries.length,
    entries,
  };
  fs.mkdirSync(path.dirname(INDEX), { recursive: true });
  fs.writeFileSync(INDEX, JSON.stringify(index, null, 0).replace(/},{/g, "},\n{") + "\n");
  console.log(`Indexed ${entries.length} songs → ${path.relative(ROOT, INDEX)}`);
}

function loadIndex() {
  if (!fs.existsSync(INDEX)) throw new Error("No index yet: run `node scripts/openscore-lieder.mjs index`.");
  return JSON.parse(fs.readFileSync(INDEX, "utf8"));
}

function flag(args, name) {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
}

const fold = (s) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function search(args) {
  const lang = flag(args, "lang");
  const composer = flag(args, "composer");
  const limit = Number(flag(args, "limit") ?? 30);
  const words = args.map(fold);
  const hits = loadIndex().entries.filter((e) => {
    const hay = fold([e.title, e.composer, e.set, e.lyricist, e.language].join(" "));
    return (!lang || fold(e.language) === fold(lang)) && (!composer || fold(e.composer).includes(fold(composer))) && words.every((w) => hay.includes(w));
  });
  for (const e of hits.slice(0, limit)) console.log(`${e.id}  ${e.composer} — ${e.title}${e.set ? ` (${e.set})` : ""}${e.language ? ` [${e.language}]` : ""}`);
  console.log(`${hits.length} match${hits.length === 1 ? "" : "es"}${hits.length > limit ? ` (showing ${limit}; --limit N for more)` : ""}.`);
}

async function fetchScores(ids) {
  if (!ids.length) throw new Error("Give one or more ids from `search`.");
  const byId = new Map(loadIndex().entries.map((e) => [e.id, e]));
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const id of ids) {
    const e = byId.get(id);
    if (!e) {
      console.error(`Unknown id ${id}`);
      continue;
    }
    const safe = `${e.composer} - ${e.title}`.replace(/[\\/:*?"<>|]/g, "_");
    const file = path.join(OUT_DIR, `${safe}.mxl`);
    const bytes = Buffer.from(await (await get(mxlUrl(e))).arrayBuffer());
    fs.writeFileSync(file, bytes);
    console.log(`${path.relative(ROOT, file)}  (${Math.round(bytes.length / 1024)} KB)`);
  }
  console.log("Import these from the Library (Import…). Source: OpenScore Lieder, CC0.");
}

const [cmd, ...rest] = process.argv.slice(2);
try {
  if (cmd === "index") await buildIndex();
  else if (cmd === "search") search(rest);
  else if (cmd === "fetch") await fetchScores(rest);
  else console.log("Usage: openscore-lieder.mjs index | search <words…> [--lang EN] [--composer name] [--limit N] | fetch <id…>");
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
