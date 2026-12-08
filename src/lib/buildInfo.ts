// Which build is running: commit, branch and build time, injected by Vite
// (vite.config.ts). Tests and tools without the define get "dev".

export interface BuildInfo {
  commit: string;
  branch: string;
  dirty: boolean;
  builtAt: string;
}

declare const __BUILD_INFO__: BuildInfo | undefined;

export const BUILD_INFO: BuildInfo =
  typeof __BUILD_INFO__ !== "undefined" ? __BUILD_INFO__ : { commit: "dev", branch: "dev", dirty: false, builtAt: "" };

/** "a1b2c3d+ (main) · 7 Dec 2026, 23:10": a "+" marks uncommitted changes. */
export function buildLabel(info: BuildInfo = BUILD_INFO): string {
  const when = info.builtAt ? new Date(info.builtAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
  return `${info.commit}${info.dirty ? "+" : ""} (${info.branch})${when ? ` · ${when}` : ""}`;
}
