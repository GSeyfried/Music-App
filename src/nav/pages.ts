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
  "reading.inputMode",
  "reading.defenceInputMode",
  "score.listen",
  "nav.practiceLiveWidgets",
] as const satisfies readonly AppSettingId[];

/** Theory listens through the microphone (else it needs neither mic nor analysis). */
const theoryListens = () => getAppSetting("practice.theory.listening") && getAppSetting("practice.theory.listenInput") === "microphone";
/** Practice's live widgets (tuner, chord, pitch curve) under every page need analysis. */
const liveWidgets = () => getAppSetting("nav.practiceLiveWidgets");
/** Sheet music follows the microphone unless it is set to MIDI. */
const sheetHears = () => getAppSetting("score.listen") === "microphone";
const grooveHears = () => getAppSetting("groove.inputMode") === "microphone";
const readingHears = () => getAppSetting("reading.inputMode") !== "letters";
const readingUsesMic = () => getAppSetting("reading.inputMode") === "microphone";
const defenceHears = () => getAppSetting("reading.defenceInputMode") === "direct" && readingHears();
const defenceUsesMic = () => getAppSetting("reading.defenceInputMode") === "direct" && readingUsesMic();

const NONE: PageNeeds = { mic: false, analysis: false };
const VOICE: PageNeeds = { mic: true, analysis: true };
const PRACTICE = (needs: PageNeeds): PageNeeds => ({ ...needs, stopStudio: true });

export const PAGE_NEEDS: Record<NavTab, Record<string, PageNeeds>> = {
  studio: { hub: NONE },
  produce: { hub: { ...NONE, liveKeys: "app" } },
  practice: {
    // The hub and Theory (unless it listens through the mic) need nothing.
    // Scales previews need nothing; "Start from my note" starts input itself
    // (useEnsureInput), so the page only keeps analysis ready for it.
    hub: PRACTICE(NONE),
    sing: PRACTICE(VOICE),
    "sing-reference": PRACTICE(VOICE),
    "sing-result": PRACTICE(VOICE),
    scales: PRACTICE({ mic: false, analysis: true }),
    sheet: PRACTICE({ mic: sheetHears, analysis: () => sheetHears() || liveWidgets() }),
    theory: PRACTICE({ mic: theoryListens, analysis: () => theoryListens() || liveWidgets() }),
    voice: PRACTICE(VOICE),
    tuner: PRACTICE(VOICE),
  },
  games: {
    // The hub is cards only; each game page says what it needs.
    hub: NONE,
    glider: VOICE,
    catcher: NONE,
    rapid: { mic: readingUsesMic, analysis: readingHears },
    wave: { mic: readingUsesMic, analysis: readingHears },
    defence: { mic: defenceUsesMic, analysis: defenceHears },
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
