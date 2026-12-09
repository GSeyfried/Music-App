#!/usr/bin/env node
// Run a Codex agent on its own git worktree and branch, the same way Claude's
// background agents work: it reads AGENTS.md, commits locally, never pushes.
//
//   npm run codex:agent -- <name> <prompt-file | -> [--base main] [--model M]
//
// Worktree: .claude/worktrees/codex-<name>  Branch: codex/<name>
// Log: target/agents/codex-<name>.log   Final message: target/agents/codex-<name>.md
// Prints one summary line when Codex exits (exit code, commits on the branch).
// Merge with `git merge codex/<name>`; remove with `git worktree remove`.

import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  if (i < 0) return fallback;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const base = flag("--base", "main");
const model = flag("--model", undefined);
const [name, promptSrc] = args;
if (!name || !promptSrc || !/^[a-z0-9-]+$/.test(name)) {
  console.error("usage: npm run codex:agent -- <name: a-z0-9-> <prompt-file | -> [--base main] [--model M]");
  process.exit(2);
}
const task = promptSrc === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(promptSrc, "utf8");

const git = (...a) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();
const wt = path.join(root, ".claude", "worktrees", `codex-${name}`);
const branch = `codex/${name}`;
const outDir = path.join(root, "target", "agents");
fs.mkdirSync(outDir, { recursive: true });
const log = path.join(outDir, `codex-${name}.log`);
const last = path.join(outDir, `codex-${name}.md`);

if (!fs.existsSync(wt)) {
  const exists = git("branch", "--list", branch);
  git("worktree", "add", ...(exists ? [wt, branch] : ["-b", branch, wt, base]));
}
// Share installed packages and the built frontend with the main checkout (both git-ignored).
for (const dir of ["node_modules", "dist"]) {
  const link = path.join(wt, dir);
  if (!fs.existsSync(link) && fs.existsSync(path.join(root, dir))) fs.symlinkSync(path.join(root, dir), link);
}

const preamble = `You are a coding agent on the Music App repo, working in a dedicated git worktree (${wt}) on branch ${branch}.
Read AGENTS.md first and follow it exactly (code boundaries, settings principle with SETTINGS_INDEX.md rows, checks).
Commit locally on this branch in small logical commits; end each message with "Co-Authored-By: Codex <noreply@openai.com>". Never push, never touch other branches. If the sandbox blocks git writes (index.lock), do not retry or work around it: leave the work uncommitted, and put the intended commit split and messages in your report; the coordinator commits.
Before each commit run: npm run typecheck && npx vitest run --configLoader runner (full suite must pass; the runner loader avoids writing through the node_modules symlink), npm run graph:check, npm run docs:links; on Rust changes also npm run engine:test and cargo build -p voiceloop.
Reuse shared modules (see docs/projects/quality/DRIFT_AUDIT.md and graph-allowlist.json); do not add another keyboard, staff, meter, options panel, popover or session loop.
Finish with a short report: commits (hash + one line), what changed, anything left PENDING, anything you spotted.

TASK:
`;

const cmd = [
  "exec",
  "-C", wt,
  "-s", "workspace-write",
  "--add-dir", path.join(root, ".git"),
  "--add-dir", path.join(root, "target"),
  "-o", last,
  ...(model ? ["-m", model] : []),
  "-",
];
const out = fs.openSync(log, "w");
const child = spawn("codex", cmd, {
  cwd: wt,
  stdio: ["pipe", out, out],
  env: { ...process.env, CARGO_TARGET_DIR: path.join(root, "target") },
});
child.stdin.end(preamble + task);
child.on("exit", (code) => {
  let commits = "?";
  let dirty = "?";
  try {
    commits = git("rev-list", "--count", `${base}..${branch}`);
    // The Codex sandbox can commit through plumbing without refreshing the worktree's
    // index; resync it (files are untouched) so status shows only real leftovers.
    execFileSync("git", ["reset", "-q", "--mixed", "HEAD"], { cwd: wt });
    const status = execFileSync("git", ["status", "--porcelain"], { cwd: wt, encoding: "utf8" })
      .split("\n")
      .filter((l) => l && !/^\?\? (node_modules|dist)$/.test(l));
    dirty = String(status.length);
  } catch {}
  console.log(`codex ${name}: exit=${code} commits=${commits} uncommitted=${dirty} report=${path.relative(root, last)} log=${path.relative(root, log)}`);
  process.exit(code ?? 1);
});
