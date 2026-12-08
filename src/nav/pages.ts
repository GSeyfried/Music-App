// What each page needs from the engine (docs/projects/navigation/README.md
// "Page needs"). One table, read by App.tsx for the active tab's top page:
//   mic       ask the engine to keep the microphone open (useMicWhenNeeded)
//   analysis  keep pitch analysis running (useAnalysisWhenNeeded)
//   liveKeys  "live": the looper keys work here; "app": only Esc, ?, D, ⌘[
//   stopStudio  entering this page (from one without it) stops Studio
//               playback when practice.stopStudioOnEnter is on
//
// A need is a boolean or a predicate. Predicates read settings with
// getAppSetting; every setting a predicate reads must be listed in
// PAGE_NEEDS_SETTINGS so App re-evaluates when it changes.
//
// Page ids are the `id` of the NavPage on top of the tab's stack ("hub" when
// the stack is empty). Unknown ids fall back to the tab's hub entry.

import { getAppSetting } from "../settings/appSettings";
import type { AppSettingId } from "../settings/registry";
import type { NavTab } from "./navStore";

export interface PageNeedsContext {
  /** Params of the top page (undefined at the hub). */
  params?: Record<string, unknown>;
  /** Wave 1 bridge: the root's in-page view (Practice Lab's activity). */
  hubView?: string;
}

export type Need = boolean | ((ctx: PageNeedsContext) => boolean);

export interface PageNeeds {
  mic: Need;
  analysis: Need;
  liveKeys?: "live" | "app";
  stopStudio?: boolean;
}

export interface ResolvedPageNeeds {
  mic: boolean;
  analysis: boolean;
  liveKeys: "live" | "app";
  stopStudio: boolean;
}

/** Settings read by the predicates below (App subscribes to these). */
export const PAGE_NEEDS_SETTINGS = [
  "practice.theory.listening",
  "practice.theory.listenInput",
  "groove.inputMode",
] as const satisfies readonly AppSettingId[];

/** Theory listens through the microphone (else it needs neither mic nor analysis). */
const theoryListens = () => getAppSetting("practice.theory.listening") && getAppSetting("practice.theory.listenInput") === "microphone";
const grooveHears = () => getAppSetting("groove.inputMode") === "microphone";

const NONE: PageNeeds = { mic: false, analysis: false };
const VOICE: PageNeeds = { mic: true, analysis: true };
const PRACTICE = (needs: PageNeeds): PageNeeds => ({ ...needs, stopStudio: true });

export const PAGE_NEEDS: Record<NavTab, Record<string, PageNeeds>> = {
  studio: { hub: NONE },
  produce: { hub: { ...NONE, liveKeys: "app" } },
  practice: {
    // Wave 1: the root is still Practice Lab with its activity switch; Theory
    // only listens on request. Wave 2 (a hub of cards): PRACTICE(NONE).
    hub: PRACTICE({ mic: (c) => (c.hubView === "theory" ? theoryListens() : true), analysis: (c) => (c.hubView === "theory" ? theoryListens() : true) }),
    sing: PRACTICE(VOICE),
    scales: PRACTICE(VOICE),
    sheet: PRACTICE(VOICE),
    theory: PRACTICE({ mic: theoryListens, analysis: theoryListens }),
    voice: PRACTICE(VOICE),
    tuner: PRACTICE(VOICE),
  },
  games: {
    // The hub is cards only; each game page says what it needs.
    hub: NONE,
    glider: VOICE,
    catcher: NONE,
    groove: { mic: grooveHears, analysis: grooveHears },
  },
  library: {
    // Browser and item pages only preview through the instrument; nothing listens.
    hub: NONE,
    item: NONE,
  },
};

const resolve = (need: Need, ctx: PageNeedsContext) => (typeof need === "function" ? need(ctx) : need);

/** The needs of `tab`'s page `pageId` (null or "hub" = the tab's hub). */
export function pageNeeds(tab: NavTab, pageId: string | null, ctx: PageNeedsContext = {}): ResolvedPageNeeds {
  const table = PAGE_NEEDS[tab];
  const entry = table[pageId ?? "hub"] ?? table.hub;
  return {
    mic: resolve(entry.mic, ctx),
    analysis: resolve(entry.analysis, ctx),
    liveKeys: entry.liveKeys ?? "live",
    stopStudio: entry.stopStudio ?? false,
  };
}
