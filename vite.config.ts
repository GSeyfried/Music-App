import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";

// Build stamp shown in Settings › Diagnostics, so a stale installed app is
// easy to spot (src/lib/buildInfo.ts).
function git(cmd: string): string {
  try {
    return execSync(`git ${cmd}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
}
const BUILD_INFO = {
  commit: git("rev-parse --short HEAD") || "unknown",
  branch: git("rev-parse --abbrev-ref HEAD") || "unknown",
  dirty: git("status --porcelain --untracked-files=no") !== "",
  builtAt: new Date().toISOString(),
};

const host = process.env.TAURI_DEV_HOST;

// https://v2.tauri.app/start/frontend/vite/
export default defineConfig({
  plugins: [react()],
  define: { __BUILD_INFO__: JSON.stringify(BUILD_INFO) },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
    watch: {
      ignored: ["**/src-tauri/**", "**/crates/**", "**/target/**", "**/reference-packages/**"],
    },
  },
  build: {
    target: "es2021",
    outDir: "dist",
  },
});
