#!/usr/bin/env node
// Fail when an iCloud conflict copy ("name 2.ts", "package 3.json") is in the repo.
// The repo lives under ~/Desktop, which iCloud syncs; its duplicates have been
// committed by accident before (src/settings/appSettings 2.ts). Runs in typecheck.
// Checks tracked and untracked-but-not-ignored files only, so it is instant.

import { execFileSync } from "node:child_process";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);
const copies = files.filter((f) => / \d+(\.[A-Za-z0-9]+)?$/.test(f));
if (copies.length) {
  console.error(`iCloud conflict copies found (delete them; keep the original):\n  ${copies.join("\n  ")}`);
  process.exit(1);
}
console.log(`icloud copies ok: ${files.length} files`);
