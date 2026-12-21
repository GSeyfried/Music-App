// The Practice catalog (REQUESTS #20): every tool, game and standalone widget
// the Practice tab offers, in one declarative table. The hub's Sing / Play /
// Read gallery, its search and filters, and the nav (page titles, Continue)
// all read it, so a new tool is one entry here (plus its page).
//
//   id     stable tool id (also the card's key; never reuse)
//   views  where it is listed: "sing" | "play" | "read" (one or more; "All" lists everything)
//   kind   gallery filter: "tool" (practice tool) | "game" | "widget" (a live widget on its own page)
//   title  card title and the nav page title
//   blurb  one line on the card (searched too)
//   page   the NavPage it opens: id from src/nav/pages.ts (+ params); `tab` other than
//          Practice makes the card a link (Library)
//   needs  what input it uses, shown on the card: "mic" | "midi" | "keys" | "none".
//          The engine side (mic/analysis per page) stays in PAGE_NEEDS.
//   keywords  extra search words (optional)
//
// Page ids are the ones Practice and Games used before the merge, so saved
// Continue cards and deep links keep working.

import type { NavPage, NavTab } from "./navStore";

export type PracticeView = "sing" | "play" | "read";
export const PRACTICE_VIEWS: readonly PracticeView[] = ["sing", "play", "read"];
export const PRACTICE_VIEW_LABELS: Record<PracticeView | "all", string> = { sing: "Sing", play: "Play", read: "Read", all: "All" };

export type GalleryKind = "tool" | "game" | "widget";
export const GALLERY_KINDS: readonly GalleryKind[] = ["tool", "game", "widget"];
export const GALLERY_KIND_LABELS: Record<GalleryKind, string> = { tool: "Tools", game: "Games", widget: "Widgets" };

export type InputNeed = "mic" | "midi" | "keys" | "none";
export const INPUT_NEED_LABELS: Record<InputNeed, string> = { mic: "Mic", midi: "MIDI", keys: "Keys", none: "No input" };

/** The merged tab's label (top tab, breadcrumb, hub title). Rename it here. */
export const PRACTICE_TAB_LABEL = "Practice";

export interface CatalogEntry {
  id: string;
  views: readonly PracticeView[];
  kind: GalleryKind;
  title: string;
  blurb: string;
  page: NavPage;
  /** The tab it opens in (default "practice"). */
  tab?: NavTab;
  needs: readonly InputNeed[];
  keywords?: readonly string[];
}

const page = (id: string, title: string, params?: Record<string, unknown>): NavPage => (params ? { id, title, params } : { id, title });

export const CATALOG: readonly CatalogEntry[] = [
  // ---- Sing -------------------------------------------------------------------------------
  { id: "sing", views: ["sing"], kind: "tool", title: "Sing it back", blurb: "Record a phrase, sing it back, see what to work on.", page: page("sing", "Sing it back"), needs: ["mic"], keywords: ["reference", "attempt", "score", "melody"] },
  { id: "scales", views: ["sing"], kind: "tool", title: "Scales & arpeggios", blurb: "Any scale or chord arpeggio, fitted to your range, ready to sing.", page: page("scales", "Scales & arpeggios"), needs: ["mic"], keywords: ["arpeggio", "wait", "tempo", "glide"] },
  { id: "tuner", views: ["sing", "play"], kind: "tool", title: "Tuner & range", blurb: "Tuner, live chord, pitch over time, your voice range and Steady practice.", page: page("tuner", "Tuner & range"), needs: ["mic"], keywords: ["tune", "pitch", "chord"] },
  { id: "steady", views: ["sing"], kind: "tool", title: "Steady", blurb: "Hold random target notes in tune (Tuner & range › Steady).", page: page("tuner", "Steady", { tab: "steady" }), needs: ["mic"], keywords: ["stability", "hold", "intonation"] },
  { id: "voice", views: ["sing"], kind: "tool", title: "Voice check", blurb: "Find and save your comfortable range; every tool fits to it.", page: page("voice", "Voice check"), needs: ["mic"], keywords: ["range", "range finder", "lowest", "highest"] },
  { id: "glider", views: ["sing"], kind: "game", title: "Pitch Glider", blurb: "Steer a glider with your voice through openings in drifting walls.", page: page("glider", "Pitch Glider"), needs: ["mic"], keywords: ["course", "melody", "flight"] },
  { id: "catcher", views: ["sing"], kind: "game", title: "Pitch Catcher", blurb: "Hear one pitch and catch its colored note as two, three, or four choices fall.", page: page("catcher", "Pitch Catcher"), needs: ["keys"], keywords: ["ear", "listening", "interval"] },

  // ---- Play -------------------------------------------------------------------------------
  { id: "learn", views: ["play"], kind: "tool", title: "Play along: Falling notes", blurb: "Learn a song on your MIDI keyboard: notes fall onto the keys; loop a section, one hand at a time, Wait for me or play along, tempo that rises as you improve.", page: page("learn", "Play along: Falling notes"), needs: ["midi"], keywords: ["falling notes", "synthesia", "learn a song", "piano", "midi", "sections", "loop", "hands", "wait"] },
  { id: "learn-practice", views: ["play"], kind: "tool", title: "Play along: Practice", blurb: "Practise scales, arpeggios and chord progressions on a MIDI keyboard with the same falling notes, loops and feedback.", page: page("learn-practice", "Play along: Practice"), needs: ["midi"], keywords: ["scales", "arpeggios", "chord chart", "progressions", "piano", "midi", "exercises"] },
  { id: "learn-fundamentals", views: ["play"], kind: "tool", title: "Play along: Fundamentals", blurb: "Build keyboard fundamentals with generated intervals, scales, chords, harmony, rhythm and two-hand exercises.", page: page("learn-fundamentals", "Play along: Fundamentals"), needs: ["midi"], keywords: ["curriculum", "intervals", "scales", "triads", "inversions", "arpeggios", "voice leading", "rhythm", "piano", "midi", "exercises"] },
  { id: "sheet", views: ["play", "read"], kind: "tool", title: "Play along: Sheet music", blurb: "Play or sing along with a score: sheet, piano or falling notes, with your voice or a MIDI keyboard.", page: page("sheet", "Play along: Sheet music"), needs: ["mic", "midi"], keywords: ["sheet music", "score", "falling notes", "follow"] },
  { id: "groove", views: ["play"], kind: "game", title: "GROOVE · Beat Practice", blurb: "Speak Coconut and Watermelon rhythms, then play them on drums, keys, MIDI, or touch. Echo and free drums too.", page: page("groove", "GROOVE · Beat Practice"), needs: ["keys", "midi", "mic"], keywords: ["echo", "rhythm", "drums"] },
  { id: "beats", views: ["play"], kind: "game", title: "GROOVE · Beat Lab", blurb: "Learn named beats — backbeat, swing, clave, 6/8 — play along and get graded.", page: page("beats", "GROOVE · Beat Lab"), needs: ["keys", "midi", "mic"], keywords: ["rhythm", "drums", "grade"] },
  { id: "pulse", views: ["play"], kind: "game", title: "GROOVE · Pulse Gap", blurb: "Hear one guide bar, then keep tapping after the click disappears.", page: page("pulse", "GROOVE · Pulse Gap"), needs: ["keys", "midi", "mic"], keywords: ["rhythm", "tempo", "time"] },
  { id: "rhythm-assessment", views: ["play"], kind: "tool", title: "Rhythm assessment", blurb: "See curriculum coverage by family and get one practical next exercise.", page: page("rhythm-assessment", "Rhythm assessment"), needs: ["none"], keywords: ["rhythm", "progress"] },

  // ---- Read -------------------------------------------------------------------------------
  { id: "theory", views: ["read"], kind: "tool", title: "Theory", blurb: "Notes, intervals, scales and chords — read, name, play, with explanations.", page: page("theory", "Theory"), needs: ["keys", "midi"], keywords: ["intervals", "chords", "staff", "notes"] },
  // Reading games (src/games/RapidFire.tsx, ReadingWave.tsx, NoteDefence.tsx). Add the next one here.
  { id: "rapid", views: ["read"], kind: "game", title: "Rapid Fire", blurb: "Name one written note at a time, at your pace or against an accelerating clock.", page: page("rapid", "Rapid Fire"), needs: ["keys", "midi", "mic"], keywords: ["reading", "notes", "staff", "sight-reading"] },
  { id: "wave", views: ["read"], kind: "game", title: "Wave", blurb: "Read a moving line from left to right before each note reaches the miss line.", page: page("wave", "Wave"), needs: ["keys", "midi", "mic"], keywords: ["reading", "notes", "staff", "sight-reading"] },
  { id: "defence", views: ["read"], kind: "game", title: "Note Defence", blurb: "Aim a launcher, manage its colored answer queue, and stop notes arriving in faster waves.", page: page("defence", "Note Defence"), needs: ["keys", "midi", "mic"], keywords: ["reading", "notes", "staff", "tower defence", "defense"] },
  { id: "wiki", views: ["read"], kind: "tool", title: "Theory wiki", blurb: "Browse scales, chords, intervals, rhythm, form and expression like a wiki, with sounds and practice links.", page: page("wiki", "Theory wiki"), tab: "library", needs: ["none"], keywords: ["theory", "learn", "glossary", "articles", "modes", "harmony", "ornaments", "dynamics", "reference"] },
  { id: "library", views: ["read"], kind: "tool", title: "Library", blurb: "Sheet music, songs, scales and your references — pick something to practise.", page: page("hub", "Library"), tab: "library", needs: ["none"], keywords: ["music", "songs", "scores", "browse"] },

  // ---- Widgets: a live widget on its own small page (src/widgets/WidgetGalleryPage.tsx) ------
  { id: "widget-tuner", views: ["sing", "play"], kind: "widget", title: "Tuner", blurb: "The needle tuner on its own.", page: page("widget", "Tuner", { widget: "tuner" }), needs: ["mic"], keywords: ["tune", "cents"] },
  { id: "widget-pitch", views: ["sing"], kind: "widget", title: "Live pitch curve", blurb: "Your pitch over the last seconds, against the notes.", page: page("widget", "Live pitch curve", { widget: "pitch" }), needs: ["mic"], keywords: ["pitch curve", "live pitch", "graph"] },
  { id: "widget-chord", views: ["play"], kind: "widget", title: "Live chord", blurb: "The chord you are playing or singing, named as you go.", page: page("widget", "Live chord", { widget: "chord" }), needs: ["mic"], keywords: ["chord readout", "harmony"] },
];

/** The live widgets the widget gallery can open alone (src/widgets/pageWidgets.ts LIVE_WIDGETS ids). */
export const STANDALONE_WIDGETS = ["tuner", "pitch", "chord"] as const;
export type StandaloneWidget = (typeof STANDALONE_WIDGETS)[number];

export const catalogEntry = (id: string): CatalogEntry | null => CATALOG.find((e) => e.id === id) ?? null;

/** The tab an entry opens in. */
export const entryTab = (e: CatalogEntry): NavTab => e.tab ?? "practice";

/** The entry a Practice nav page belongs to (by page id, and params where several entries share one). */
export function entryForPage(p: NavPage): CatalogEntry | null {
  const same = CATALOG.filter((e) => entryTab(e) === "practice" && e.page.id === p.id);
  if (same.length <= 1) return same[0] ?? null;
  const params = JSON.stringify(p.params ?? null);
  return same.find((e) => JSON.stringify(e.page.params ?? null) === params) ?? same.find((e) => !e.page.params) ?? same[0];
}

export interface GalleryQuery {
  view: PracticeView | "all";
  kinds: readonly GalleryKind[];
  search: string;
  /** A search ignores the view (practice.hub.searchAllViews, default true). */
  searchAllViews?: boolean;
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Whether `entry` matches every word of `search` (title, blurb, keywords, kind and view names). */
export function matchesSearch(entry: CatalogEntry, search: string): boolean {
  const words = norm(search).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = norm(
    [entry.title, entry.blurb, ...(entry.keywords ?? []), GALLERY_KIND_LABELS[entry.kind], ...entry.views.map((v) => PRACTICE_VIEW_LABELS[v])].join(" "),
  );
  return words.every((w) => hay.includes(w));
}

/**
 * The gallery's cards for a view, kind filter and search, in table order.
 * By default a search looks across every view (so a tool is found from
 * anywhere); an empty kind filter means all kinds.
 */
export function galleryEntries(q: GalleryQuery, catalog: readonly CatalogEntry[] = CATALOG): CatalogEntry[] {
  const searching = (q.searchAllViews ?? true) && q.search.trim().length > 0;
  return catalog.filter(
    (e) =>
      (searching || q.view === "all" || e.views.includes(q.view)) &&
      (q.kinds.length === 0 || q.kinds.includes(e.kind)) &&
      matchesSearch(e, q.search),
  );
}
