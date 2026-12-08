#!/usr/bin/env node
// Build the desktop app and install it to /Applications, replacing any older
// copy, so launching VoiceLoop from the Dock or Launchpad opens this build.
//
//   npm run app:install            build (tauri build --bundles app) and install
//   npm run app:install -- --skip-build   install the last built bundle
//
// macOS only. Quits a running VoiceLoop first. The build stamp (commit, branch,
// time) shows in Settings › Diagnostics › Build.

import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const APP = "VoiceLoop.app";
const bundle = join(root, "target", "release", "bundle", "macos", APP);
const dest = join("/Applications", APP);

if (process.platform !== "darwin") {
  console.error("app:install is macOS only.");
  process.exit(1);
}

if (!process.argv.includes("--skip-build")) {
  const r = spawnSync("npx", ["tauri", "build", "--bundles", "app"], { cwd: root, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

if (!existsSync(bundle)) {
  console.error(`No bundle at ${bundle}. Run without --skip-build.`);
  process.exit(1);
}

// Quit a running copy so the replaced bundle is what opens next.
spawnSync("osascript", ["-e", 'tell application "VoiceLoop" to quit'], { stdio: "ignore" });

execFileSync("rm", ["-rf", dest]);
execFileSync("ditto", [bundle, dest]);
// Make Launch Services forget older registrations (e.g. a stale copy elsewhere).
spawnSync("/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister", ["-f", dest], {
  stdio: "ignore",
});

const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root }).toString().trim();
console.log(`Installed ${dest} (commit ${commit}, built ${statSync(bundle).mtime.toLocaleString()}).`);
