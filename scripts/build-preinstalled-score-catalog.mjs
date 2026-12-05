import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";

const root = new URL("../", import.meta.url).pathname;
const csvPath = join(root, "music/voiceloop_musicxml_links.csv");
const scoreDir = join(root, "music/preinstalled/scores");
const outputPath = join(root, "music/preinstalled/catalog.json");

const freedJazzCommit = "d7acda2860448535461abafd0d0446b7155935b3";
const freedJazz = new Map([
  ["After You've Gone", "after-youve-gone"],
  ["Ain't Misbehavin'", "aint-misbehavin"],
  ["Blue Skies", "blue-skies"],
  ["Body and Soul", "body-and-soul"],
  ["Bye Bye Blackbird", "bye-bye-blackbird"],
  ["Charleston", "charleston"],
  ["Embraceable You", "embraceable-you"],
  ["Georgia on My Mind", "georgia-on-my-mind"],
  ["I Got Rhythm", "i-got-rhythm"],
  ["It Had to Be You", "it-had-to-be-you"],
  ["Makin' Whoopee", "makin-whoopee"],
  ["Oh, Lady Be Good!", "oh-lady-be-good"],
  ["On the Sunny Side of the Street", "on-the-sunny-side-of-the-street"],
  ["Someone to Watch Over Me", "someone-to-watch-over-me"],
  ["Stardust", "stardust"],
  ["Sweet Georgia Brown", "sweet-georgia-brown"],
  ["Tea for Two", "tea-for-two"],
  ["When You're Smiling", "when-youre-smiling"],
]);

const directFiles = new Map([
  ["A Breeze From Alabama", "a-breeze-from-alabama.mxl"],
  ["Elite Syncopations", "elite-syncopations.mxl"],
  ["Magnetic Rag", "magnetic-rag.mxl"],
  ["Original Rags", "original-rags.mxl"],
  ["The Easy Winners", "the-easy-winners.mxl"],
]);

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const headers = rows.shift().map((header) => header.replace(/^\uFEFF/, ""));
  return rows
    .filter((values) => values.some(Boolean))
    .map((values, index) => ({
      csvLine: index + 2,
      ...Object.fromEntries(headers.map((header, column) => [header, values[column] ?? ""])),
    }));
}

function slugify(value) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function inspectXml(file, bytes) {
  let xml;
  if (extname(file) === ".mxl") {
    const entries = execFileSync("unzip", ["-Z1", file], { encoding: "utf8" })
      .split("\n")
      .filter((name) => /\.(musicxml|xml)$/i.test(name) && !name.startsWith("META-INF/"));
    if (entries.length !== 1) {
      throw new Error(`${basename(file)}: expected one score XML entry, found ${entries.length}`);
    }
    xml = execFileSync("unzip", ["-p", file, entries[0]], { encoding: "utf8", maxBuffer: 70 * 1024 * 1024 });
  } else {
    xml = bytes.toString("utf8");
  }
  if (!/<score-partwise\b/.test(xml)) {
    throw new Error(`${basename(file)}: score-partwise root not found`);
  }
  const measureCount = (xml.match(/<measure\b/g) ?? []).length;
  const partCount = (xml.match(/<score-part\b/g) ?? []).length;
  if (measureCount === 0 || partCount === 0) {
    throw new Error(`${basename(file)}: no playable measures or parts`);
  }
  return { measureCount, partCount };
}

const rows = parseCsv(readFileSync(csvPath, "utf8"));
const byTitle = new Map(rows.map((row) => [row.title, row]));
const entries = [];

for (const [title, row] of byTitle) {
  const freedSlug = freedJazz.get(title);
  const fileName = freedSlug ? `${freedSlug}.musicxml` : directFiles.get(title);
  if (!fileName) continue;
  const file = join(scoreDir, fileName);
  const bytes = readFileSync(file);
  const genres = row.genre.split("/").map((genre) => genre.trim()).filter(Boolean);
  const source = freedSlug
    ? {
        name: "Freed Jazz",
        pageUrl: `https://freedjazz.org/tunes/${freedSlug}/`,
        downloadUrl: `https://freedjazz.org/tunes/${freedSlug}/${freedSlug}.mscz`,
        revision: freedJazzCommit,
      }
    : { name: row.source, pageUrl: row.source_url, downloadUrl: row.download_url };
  const provenanceNote = freedSlug
    ? `Converted from the source's MuseScore file to MusicXML with webmscore 1.2.1. CSV line ${row.csvLine}.`
    : `Downloaded as compressed MusicXML from the CSV URL. CSV line ${row.csvLine}.`;
  const { measureCount, partCount } = inspectXml(file, bytes);
  entries.push({
    id: slugify(title),
    title,
    composer: row.artist_or_composer,
    genres,
    tags: [...new Set(["preinstalled", "sheet music", "practice", row.priority, ...genres.map((genre) => genre.toLowerCase())])],
    priority: row.priority,
    availability: "bundled",
    rightsStatus: "public-domain",
    rights: freedSlug ? "Freed Jazz releases its editions into the U.S. public domain." : row.rights,
    file: `scores/${fileName}`,
    format: extname(fileName) === ".mxl" ? "mxl" : "musicxml",
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    validation: { scorePartwise: true, measureCount, partCount },
    source,
    notes: [row.notes, provenanceNote].filter(Boolean).join(" "),
  });
}

entries.sort((left, right) => left.title.localeCompare(right.title));
const expectedFiles = new Set(entries.map((entry) => basename(entry.file)));
const actualFiles = readdirSync(scoreDir).filter((name) => /\.(musicxml|mxl)$/i.test(name));
const unindexed = actualFiles.filter((name) => !expectedFiles.has(name));
if (unindexed.length) {
  throw new Error(`unindexed preinstalled scores: ${unindexed.join(", ")}`);
}

writeFileSync(
  outputPath,
  `${JSON.stringify(
    {
      schemaVersion: 1,
      description: "VoiceLoop launch scores cleared and validated for preinstallation.",
      sourceCsv: "../voiceloop_musicxml_links.csv",
      count: entries.length,
      entries,
    },
    null,
    2,
  )}\n`,
);
console.log(`Indexed ${entries.length} preinstalled scores in ${outputPath}`);
