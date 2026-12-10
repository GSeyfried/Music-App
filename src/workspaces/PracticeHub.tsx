// The Practice home (REQUESTS #20): one tab for every tool and game, with
// Sing / Play / Read / All views, Tools / Games / Widgets filters and search,
// over the declarative catalog (src/nav/catalog.ts). Cards push their page on
// the Practice stack (Back returns here, to the same view); the Library card
// switches tab. The view and filters are settings (practice.hub.*), the
// search text is not.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, Segmented } from "../components/ui/controls";
import { ScoreBadge } from "../components/ui/primitives";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { pageKeyBlocked } from "../lib/shortcuts";
import { useBestScore, useBestScores } from "../lib/useBestScore";
import { BEAT_LAB_PREFIX, SCORE_KEYS } from "../lib/scoreKeys";
import { noteLabel } from "../lib/tuner";
import { SCALE_ITEMS } from "../library/scales";
import { BEAT_TYPES } from "../games/beatLabLogic";
import { Hub, HubCard, HubContinue, HubSection } from "../nav/Hub";
import { useNavStore } from "../nav/NavContext";
import { useLastActivity } from "../nav/lastActivity";
import {
  entryForPage,
  entryTab,
  GALLERY_KIND_LABELS,
  GALLERY_KINDS,
  galleryEntries,
  INPUT_NEED_LABELS,
  PRACTICE_TAB_LABEL,
  PRACTICE_VIEW_LABELS,
  PRACTICE_VIEWS,
  type CatalogEntry,
  type GalleryKind,
  type PracticeView,
} from "../nav/catalog";
import { usePractice } from "../practice/PracticeContext";
import { useVoiceRange } from "../practice/voiceRange";
import { ScoreProvider, useScore } from "../score/ScoreContext";
import { setAppSetting, useAppSetting } from "../settings/appSettings";
import "../games/games.css";

type HubView = PracticeView | "all";
const VIEW_ORDER: readonly HubView[] = [...PRACTICE_VIEWS, "all"];

// ---- Card meta (scores, counts) per catalog id ------------------------------------------

function SingMeta() {
  const refs = usePractice((s) => s.references);
  const latest = [...refs].sort((a, b) => b.createdAtMs - a.createdAtMs).find((r) => r.trend.latest !== null);
  return (
    <>
      {refs.length} reference{refs.length === 1 ? "" : "s"}
      {latest?.trend.latest != null && (
        <>
          {" · last "}
          <ScoreBadge score={latest.trend.latest} label={`Last score on ${latest.name}`} />
        </>
      )}
    </>
  );
}

function SheetMeta() {
  const work = useScore((s) => s.work);
  const count = useScore((s) => s.works.length);
  return <>{work ? `Open: ${work.title}` : `${count} piece${count === 1 ? "" : "s"} in Library`}</>;
}

function VoiceMeta() {
  const range = useVoiceRange();
  return <>{`Saved range ${noteLabel(range.low)}–${noteLabel(range.high)}`}</>;
}

const DIFFICULTY_LABEL: Record<string, string> = { superEasy: "super easy", easy: "easy", medium: "medium", hard: "hard" };

function bestMeta(best: number | null | undefined, on?: string): string {
  if (!best) return "No best score yet";
  return on ? `Best ${best} on ${on}` : `Best ${best}`;
}

/** Meta lines for the cards that have one (best scores, counts). */
function useCardMeta(): Record<string, ReactNode> {
  const gliderDifficulty = useAppSetting("games.difficulty");
  const [gliderBest] = useBestScore(SCORE_KEYS.glider(gliderDifficulty));
  const grooveDifficulty = useAppSetting("groove.difficulty");
  const [grooveBest] = useBestScore(SCORE_KEYS.grooveEcho(grooveDifficulty));
  const [catcherBest] = useBestScore(SCORE_KEYS.catcher);
  const rapidMode = useAppSetting("reading.rapidMode");
  const [rapidBest] = useBestScore(rapidMode === "wait" ? SCORE_KEYS.readingRapidWait : SCORE_KEYS.readingRapidHardcore);
  const [waveBest] = useBestScore(SCORE_KEYS.readingWave);
  const [defenceBest] = useBestScore(SCORE_KEYS.readingDefence);
  const beatBests = useBestScores(BEAT_LAB_PREFIX);
  const [pulseBest] = useBestScore(SCORE_KEYS.pulseGap);
  const graded = Object.keys(beatBests).length;
  const beatLabMeta = graded ? `${graded} of ${BEAT_TYPES.length} beat types graded` : "No grades yet";
  return {
    sing: <SingMeta />,
    scales: `${SCALE_ITEMS.length} scales in Library`,
    sheet: <SheetMeta />,
    voice: <VoiceMeta />,
    glider: bestMeta(gliderBest, DIFFICULTY_LABEL[gliderDifficulty] ?? gliderDifficulty),
    catcher: bestMeta(catcherBest),
    rapid: bestMeta(rapidBest, rapidMode === "wait" ? "Wait" : "Hardcore"),
    wave: bestMeta(waveBest),
    defence: bestMeta(defenceBest),
    groove: bestMeta(grooveBest, grooveDifficulty),
    beats: beatLabMeta,
    pulse: bestMeta(pulseBest),
    "rhythm-assessment": beatLabMeta,
  };
}

// ---- The hub ----------------------------------------------------------------------------

export function PracticeHub() {
  return (
    <ScoreProvider>
      <HubBody />
    </ScoreProvider>
  );
}

function HubBody() {
  const nav = useNavStore();
  const showContinue = useAppSetting("nav.showContinueCard");
  const view = useAppSetting("practice.hub.view");
  const storedKinds = useAppSetting("practice.hub.kinds");
  const searchAllViews = useAppSetting("practice.hub.searchAllViews");
  const groupByKind = useAppSetting("practice.hub.groupByKind");
  const lastSing = useLastActivity("sing");
  const lastPlay = useLastActivity("play");
  const lastRead = useLastActivity("read");
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const meta = useCardMeta();
  const kinds = GALLERY_KINDS.filter((k) => storedKinds.includes(k));
  const allKinds = kinds.length === 0 || kinds.length === GALLERY_KINDS.length;
  const entries = galleryEntries({ view, kinds, search, searchAllViews });

  const open = (e: CatalogEntry) => {
    const tab = entryTab(e);
    if (tab === "practice") nav.push("practice", e.page);
    else nav.navigate(tab, e.page.id === "hub" ? [] : [e.page]);
  };
  const toggleKind = (k: GalleryKind) => {
    // From "all" (nothing or everything chosen), a click shows only that kind.
    const next = allKinds ? [k] : kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k];
    setAppSetting("practice.hub.kinds", next.length === 0 || next.length === GALLERY_KINDS.length ? [...GALLERY_KINDS] : next);
  };
  const setView = (v: HubView) => setAppSetting("practice.hub.view", v);

  // Page keys: / focuses search, [ ] switch view (listed in the ? sheet).
  usePageShortcuts(PRACTICE_TAB_LABEL, [
    { keys: ["/"], label: "Search tools and games" },
    { keys: ["[", "]"], label: "Previous / next view (Sing, Play, Read, All)" },
  ]);
  const viewRef = useRef(view);
  viewRef.current = view;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pageKeyBlocked(e)) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === "[" || e.key === "]") {
        e.preventDefault();
        const i = VIEW_ORDER.indexOf(viewRef.current);
        setAppSetting("practice.hub.view", VIEW_ORDER[(i + (e.key === "]" ? 1 : VIEW_ORDER.length - 1)) % VIEW_ORDER.length]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const continues = ([lastSing, lastPlay, lastRead] as const).map((page, index) => ({ view: PRACTICE_VIEWS[index], page }))
    .filter((item): item is { view: PracticeView; page: NonNullable<typeof item.page> } => item.page !== null);
  const card = (e: CatalogEntry) => (
    <HubCard
      key={e.id}
      title={e.title}
      blurb={e.blurb}
      meta={meta[e.id] ?? e.needs.map((n) => INPUT_NEED_LABELS[n]).join(" · ")}
      badge={e.kind === "tool" ? undefined : GALLERY_KIND_LABELS[e.kind].replace(/s$/, "")}
      onOpen={() => open(e)}
    />
  );
  const sections = groupByKind
    ? GALLERY_KINDS.map((k) => ({ kind: k, list: entries.filter((e) => e.kind === k) })).filter((s) => s.list.length > 0)
    : null;
  const searching = search.trim().length > 0;

  return (
    <div className="practice-hub">
      <Hub title={PRACTICE_TAB_LABEL}>
        <p className="hub-rule">Sing it, play it, read it: tools, games and live widgets.</p>
        {showContinue && continues.map(({ view: continueView, page: last }) => {
          const lastEntry = entryForPage(last);
          const detail = last.id === "theory" ? "Opens Theory (questions start fresh)." : lastEntry && lastEntry.title !== last.title ? lastEntry.title : undefined;
          return (
            <HubContinue
              key={continueView}
              title={`${PRACTICE_VIEW_LABELS[continueView]} · ${last.title}`}
              blurb={detail}
              onOpen={() => nav.navigate("practice", [last])}
            />
          );
        })}
        <div className="practice-hub-bar">
          <Segmented<HubView>
            label="View"
            value={view}
            options={VIEW_ORDER.map((v) => ({ value: v, label: PRACTICE_VIEW_LABELS[v] }))}
            onChange={setView}
          />
          <div className="practice-hub-kinds" role="group" aria-label="Show">
            {GALLERY_KINDS.map((k) => (
              <Button key={k} variant="toggle" size="sm" pressed={!allKinds && kinds.includes(k)} onPress={() => toggleKind(k)}>
                {GALLERY_KIND_LABELS[k]}
              </Button>
            ))}
          </div>
          <input
            ref={searchRef}
            type="search"
            className="score-search practice-hub-search"
            aria-label="Search tools and games"
            placeholder="Search…  /"
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && search) {
                e.preventDefault();
                setSearch("");
              } else if (e.key === "Enter" && entries.length > 0) {
                e.preventDefault();
                open(entries[0]);
              }
            }}
          />
        </div>
        {searching && searchAllViews && view !== "all" && <p className="hint">Searching every view.</p>}
        {entries.length === 0 ? (
          <p className="hint practice-hub-empty" role="status">
            Nothing matches{searching ? ` “${search.trim()}”` : ""}.{" "}
            <Button variant="ghost" size="sm" onPress={() => { setSearch(""); setAppSetting("practice.hub.kinds", [...GALLERY_KINDS]); }}>
              Show everything
            </Button>
          </p>
        ) : sections ? (
          sections.map((s) => (
            <HubSection key={s.kind} title={GALLERY_KIND_LABELS[s.kind]}>
              {s.list.map(card)}
            </HubSection>
          ))
        ) : (
          <div className="hub-grid">{entries.map(card)}</div>
        )}
      </Hub>
    </div>
  );
}
