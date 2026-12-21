#!/usr/bin/env node
// In-app bug/note reports (src/feedback, saved by the desktop app to
// feedback/reports.jsonl; git-ignored). Usage:
//
//   npm run reports                     open reports, oldest first
//   npm run reports -- --all            include resolved ones
//   npm run reports -- --json           machine-readable (open, or all with --all)
//   npm run reports -- --resolve <id> [<id>…] [--note "what was done"]
//   npm run reports -- --reopen <id>
//
// Resolving rewrites the file in place (status, resolvedAt, resolution).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const file = process.env.VOICELOOP_REPORTS ?? join(root, "feedback", "reports.jsonl");
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

function load() {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line, i) => {
      try {
        return JSON.parse(line);
      } catch {
        return { id: `bad-line-${i + 1}`, status: "open", note: `(unreadable line ${i + 1})`, raw: line };
      }
    });
}

function save(reports) {
  writeFileSync(file, reports.map((r) => (r.raw && r.id.startsWith("bad-line-") ? r.raw : JSON.stringify(r))).join("\n") + "\n");
}

function idsAfter(name) {
  const i = args.indexOf(name);
  if (i < 0) return [];
  const ids = [];
  for (const a of args.slice(i + 1)) {
    if (a.startsWith("--")) break;
    ids.push(a);
  }
  return ids;
}

function setStatus(ids, status) {
  const reports = load();
  const missing = ids.filter((id) => !reports.some((r) => r.id === id));
  if (missing.length) {
    console.error(`No report with id: ${missing.join(", ")}`);
    process.exit(1);
  }
  const resolution = valueOf("--note");
  for (const r of reports) {
    if (!ids.includes(r.id)) continue;
    r.status = status;
    if (status === "resolved") {
      r.resolvedAt = new Date().toISOString();
      if (resolution) r.resolution = resolution;
    } else {
      delete r.resolvedAt;
      delete r.resolution;
    }
  }
  save(reports);
  console.log(`${status === "resolved" ? "Resolved" : "Reopened"} ${ids.length} report(s).`);
}

function show(r) {
  const v = r.view ?? {};
  const a = r.app ?? {};
  const b = r.build ?? {};
  const lines = [`[${r.id}] ${r.status === "resolved" ? "(resolved) " : ""}${r.createdAt ?? ""}`, `  ${String(r.note ?? "").replace(/\n/g, "\n  ")}`];
  lines.push(`  page: ${v.breadcrumb ?? v.tab ?? "?"}${v.overlay ? ` (+ ${v.overlay} open)` : ""}`);
  for (const p of v.pages ?? []) if (p.params) lines.push(`  params ${p.id}: ${p.params}`);
  if (v.headings?.length) lines.push(`  headings: ${v.headings.join(" · ")}`);
  if (v.focused) lines.push(`  focused: ${v.focused}`);
  if (r.recentClicks?.length) lines.push(`  clicks: ${r.recentClicks.join(" → ")}`);
  lines.push(
    `  app: ${a.engine ?? "?"}${a.capturing ? ", input on" : ""}${a.project ? `, project "${a.project}"` : ""}${a.selectedTrack ? `, track ${a.selectedTrack}` : ""}${a.window ? `, ${a.window.width}x${a.window.height}` : ""} · build ${b.commit ?? "?"}${b.dirty ? "+" : ""} (${b.branch ?? "?"})`,
  );
  if (r.resolution) lines.push(`  resolution: ${r.resolution}`);
  return lines.join("\n");
}

if (flag("--resolve")) setStatus(idsAfter("--resolve"), "resolved");
else if (flag("--reopen")) setStatus(idsAfter("--reopen"), "open");
else {
  const all = load();
  const shown = flag("--all") ? all : all.filter((r) => r.status !== "resolved");
  if (flag("--json")) console.log(JSON.stringify(shown, null, 2));
  else if (!shown.length) console.log(existsSync(file) ? "No open reports." : `No reports yet (${file}).`);
  else {
    console.log(shown.map(show).join("\n\n"));
    console.log(`\n${shown.length} ${flag("--all") ? "total" : "open"} · ${all.length - all.filter((r) => r.status !== "resolved").length} resolved · ${file}`);
  }
}
