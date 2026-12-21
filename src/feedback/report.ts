// Quick bug/note reports (docs/projects/product-backlog/README.md, "In-app bug
// and feature inbox"). A report is the user's note plus a small snapshot of
// what was on screen: tab, page stack, open panel, headings, the last few
// controls pressed, build and engine mode. No audio, project content or file
// paths. The desktop app appends it to feedback/reports.jsonl in the repo
// (src-tauri feedback_save); `npm run reports` lists them.

import { saveFeedbackReport } from "../engine/bridge";
import type { BuildInfo } from "../lib/buildInfo";
import type { NavPage, NavTab } from "../nav/navStore";

export const REPORT_VERSION = 1;

export interface ReportPage {
  id: string;
  title: string;
  /** Nav params as compact JSON, cut to PARAMS_MAX_CHARS. */
  params?: string;
}

export interface ReportView {
  tab: NavTab;
  /** "Practice › Scales › Major". */
  breadcrumb: string;
  pages: ReportPage[];
  /** The panel or sheet that was open (settings, project, search…), if any. */
  overlay: string | null;
  /** Visible h1–h3 text in the main area, top to bottom. */
  headings: string[];
  /** Accessible name of the focused control when the report box opened. */
  focused: string | null;
}

export interface BugReport {
  v: typeof REPORT_VERSION;
  id: string;
  createdAt: string;
  status: "open";
  note: string;
  view: ReportView;
  app: {
    engine: string;
    capturing: boolean;
    project: string | null;
    unsavedChanges: boolean;
    selectedTrack: number | null;
    theme: string;
    window: { width: number; height: number };
  };
  build: BuildInfo;
  /** Labels of the last controls pressed before the report box opened, oldest first. */
  recentClicks: string[];
}

export interface ReportInput {
  note: string;
  tab: NavTab;
  tabLabel: string;
  stack: readonly NavPage[];
  overlay: string | null;
  headings: string[];
  focused: string | null;
  engine: string;
  capturing: boolean;
  project: string | null;
  unsavedChanges: boolean;
  selectedTrack: number | null;
  theme: string;
  window: { width: number; height: number };
  build: BuildInfo;
  recentClicks: string[];
  now?: Date;
}

const PARAMS_MAX_CHARS = 400;
const LABEL_MAX_CHARS = 80;
const HEADINGS_MAX = 8;

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function paramsText(params: Record<string, unknown> | undefined): string | undefined {
  if (!params || Object.keys(params).length === 0) return undefined;
  try {
    return clip(JSON.stringify(params), PARAMS_MAX_CHARS);
  } catch {
    return "(not serialisable)";
  }
}

/** Short, sortable, unique enough for one person's inbox: "mjx3k2a-4f". */
export function reportId(now: Date): string {
  return `${now.getTime().toString(36)}-${Math.floor(Math.random() * 1296).toString(36).padStart(2, "0")}`;
}

/** Pure: the report to save from what the shell knows. */
export function buildReport(input: ReportInput): BugReport {
  const now = input.now ?? new Date();
  const pages = input.stack.map((p) => ({ id: p.id, title: p.title, ...(paramsText(p.params) ? { params: paramsText(p.params) } : {}) }));
  return {
    v: REPORT_VERSION,
    id: reportId(now),
    createdAt: now.toISOString(),
    status: "open",
    note: input.note.trim(),
    view: {
      tab: input.tab,
      breadcrumb: [input.tabLabel, ...input.stack.map((p) => p.title)].join(" › "),
      pages,
      overlay: input.overlay,
      headings: input.headings.slice(0, HEADINGS_MAX).map((h) => clip(h, LABEL_MAX_CHARS)),
      focused: input.focused ? clip(input.focused, LABEL_MAX_CHARS) : null,
    },
    app: {
      engine: input.engine,
      capturing: input.capturing,
      project: input.project,
      unsavedChanges: input.unsavedChanges,
      selectedTrack: input.selectedTrack,
      theme: input.theme,
      window: input.window,
    },
    build: input.build,
    recentClicks: input.recentClicks.map((c) => clip(c, LABEL_MAX_CHARS)),
  };
}

/** One line for the report box: what will be attached. */
export function reportSummary(report: Pick<BugReport, "view" | "build">): string {
  const parts = [report.view.breadcrumb];
  if (report.view.overlay) parts.push(`${report.view.overlay} open`);
  parts.push(`${report.build.commit}${report.build.dirty ? "+" : ""}`);
  return parts.join(" · ");
}

// ---- DOM context (read when the report box opens) -------------------------------

/** The accessible name a person would use for a control. */
export function controlLabel(el: Element | null): string | null {
  if (!el) return null;
  const aria = el.getAttribute("aria-label");
  if (aria) return aria.trim();
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }
  const title = el.getAttribute("title");
  const text = el.textContent?.replace(/\s+/g, " ").trim();
  return text || title || null;
}

const CONTROL_SELECTOR = 'button, a[href], [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"], [role="checkbox"], input, select, label, summary';

/** h1–h3 text inside <main>, skipping hidden ones. */
export function visibleHeadings(root: ParentNode | null = typeof document === "undefined" ? null : document.querySelector("main")): string[] {
  if (!root) return [];
  return [...root.querySelectorAll("h1, h2, h3")]
    .filter((h) => !(h as HTMLElement).closest("[hidden], [aria-hidden='true']"))
    .map((h) => h.textContent?.replace(/\s+/g, " ").trim() ?? "")
    .filter(Boolean);
}

// ---- Recent clicks --------------------------------------------------------------

const trail: string[] = [];
let trailLimit = 5;
let installed = false;

/** Start recording the labels of pressed controls (once per window). 0 keeps none. */
export function trackRecentClicks(limit: number): void {
  trailLimit = Math.max(0, Math.floor(limit));
  trail.splice(0, Math.max(0, trail.length - trailLimit));
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener(
    "pointerdown",
    (event) => {
      if (trailLimit === 0) return;
      const target = event.target instanceof Element ? event.target.closest(CONTROL_SELECTOR) : null;
      // Presses inside the report box are not part of what is being reported.
      if (!target || target.closest(".report-box")) return;
      const label = controlLabel(target);
      if (!label) return;
      trail.push(clip(label, LABEL_MAX_CHARS));
      trail.splice(0, Math.max(0, trail.length - trailLimit));
    },
    { capture: true, passive: true },
  );
}

export const recentClicks = (): string[] => [...trail];

// ---- Saving ---------------------------------------------------------------------

const LOCAL_KEY = "voiceloop.feedback.reports";

/**
 * Desktop app: appended to reports.jsonl (returns the file). Elsewhere (browser
 * preview, tests): kept in this browser's localStorage (returns null).
 */
export async function submitReport(report: BugReport): Promise<{ savedTo: string | null }> {
  const savedTo = await saveFeedbackReport(report);
  if (savedTo) return { savedTo };
  try {
    const kept = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]") as BugReport[];
    localStorage.setItem(LOCAL_KEY, JSON.stringify([...kept, report]));
  } catch {
    // Storage unavailable: nothing else to fall back to.
  }
  return { savedTo: null };
}
