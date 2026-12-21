// LIBRARY tab (docs/projects/navigation/README.md "Library tab"). The hub is a
// browser over one catalog: a search box, Recent, then Sheet music (the score
// library: import, edit, remove), Songs, Scales and Your references. Opening
// an item pushes library › item {itemId}; its "Use it in…" buttons link into
// Practice and Games with store.navigate().
//
// Reads the Practice references and score works from the per-client stores
// (PracticeProvider / ScoreProvider), never owning them.

import { toPitch } from "../music/spelling";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { playBeatPattern } from "../audio/drums";
import type { PreviewNote } from "../audio/instruments";
import { Button } from "../components/ui/controls";
import { DigitalKeyboard, keyStatesFrom } from "../instruments-ui/DigitalKeyboard";
import { EmptyState, PageHeader } from "../components/ui/primitives";
import { useEngineClient } from "../engine/EngineContext";
import { noteLabel } from "../lib/tuner";
import { useNavPage, useNavStore } from "../nav/NavContext";
import type { NavStore } from "../nav/navStore";
import { PracticeProvider, usePractice } from "../practice/PracticeContext";
import { ImportHelp, SheetMusicList, useImportScores, workKindLabels } from "../score/LibraryPanel";
import { ScoreProvider, useScore, useScoreStore } from "../score/ScoreContext";
import type { ScoreStore } from "../score/scoreStore";
import { setAppSetting, useAppSetting } from "../settings/appSettings";
import { APP_DEFAULTS } from "../settings/registry";
import { TheoryStaff } from "../theory/TheoryStaff";
import { BeatNotation } from "../games/BeatNotation";
import { attemptPattern, beatTypeById } from "../games/beatLabLogic";
import { setLibraryBrowseFor, useLibraryBrowseFor } from "./browse";
import { courseNotesFromTake, filterLibrary, findLibraryItem, REFERENCE_DEFAULT_BPM, useLibraryItems } from "./catalog";
import { CHORD_ROOTS, renderChord, type ChordRoot } from "./chords";
import { pushRecent, recentItems, useRecent } from "./recent";
import type { CourseNote, LibraryItem, LibraryUse } from "./types";
import { rhythmPlaybackPlan } from "./rhythmTiming";
import { highlightPracticeUse, localDateKey, pickLibraryHighlight } from "./highlight";
import { WikiPage } from "../wiki/WikiPage";
import { LibraryWikiSection } from "../wiki/LibraryWikiSection";
import { WIKI_PAGE_ID } from "../wiki/registry";
import "../score/score.css";
import "../score/library.css";
import "./library.css";

/** Activity names for "Use it in…" and the browse banner. */
export const USE_LABEL: Record<LibraryUse, string> = {
  sing: "Sing it back",
  scales: "Scales",
  sheet: "Play along: Sheet music",
  learn: "Play along: Falling notes",
  glider: "Pitch Glider",
  theory: "Theory",
  beats: "Beat Lab",
  play: "Play",
};

const USE_VERB: Record<LibraryUse, string> = {
  sing: "sing it",
  scales: "practise it",
  sheet: "follow it",
  learn: "learn it",
  glider: "fly it",
  theory: "train with it",
  beats: "practise the beat",
  play: "send to the looper",
};

const ITEM_PAGE = (item: LibraryItem) => ({ id: "item", title: item.title, params: { itemId: item.id } });
/** One seed for this renderer process, so tab remounts do not change per-launch mode. */
const LIBRARY_LAUNCH_SEED = `${Date.now()}:${Math.random()}`;

export function LibraryTab() {
  const { page } = useNavPage("library");
  const itemId = page?.id === "item" && typeof page.params?.itemId === "string" ? page.params.itemId : null;
  // Library › Theory wiki (also opened from Practice › Read; src/wiki/WikiPage.tsx).
  if (page?.id === WIKI_PAGE_ID) return <div className="library-tab"><WikiPage params={page.params} /></div>;
  return (
    <ScoreProvider>
      <PracticeProvider>
        <div className="library-tab">{itemId ? <LibraryItemPage itemId={itemId} /> : <LibraryHome />}</div>
      </PracticeProvider>
    </ScoreProvider>
  );
}

/** Built-ins + references + (searched) works from the stores. */
function useCatalog(): LibraryItem[] {
  const references = usePractice((s) => s.references);
  const works = useScore((s) => s.works);
  return useLibraryItems(references, works);
}

// ---- Hub ------------------------------------------------------------------------------

function LibraryHome() {
  const nav = useNavStore();
  const scoreStore = useScoreStore();
  const query = useScore((s) => s.query);
  const unsupported = useScore((s) => s.unsupported);
  const busy = useScore((s) => s.busy);
  const browseFor = useLibraryBrowseFor();
  const all = useCatalog();
  const recentIds = useRecent();
  const highlightMode = useAppSetting("library.highlight");
  const wikiSection = useAppSetting("library.wikiSection");
  const [dayKey, setDayKey] = useState(() => localDateKey(new Date()));
  const { pick, importing } = useImportScores();
  const [chordRoot, setChordRoot] = useState<ChordRoot>("C");
  // Works are already searched by the engine (title, composer, tag, part); the rest here.
  const items = useMemo(
    () => filterLibrary(all, { query: query || undefined, use: browseFor ?? undefined }),
    [all, query, browseFor],
  );
  const songs = items.filter((i) => i.kind === "melody");
  const scales = items.filter((i) => i.kind === "scale");
  const allChords = items.filter((i) => i.kind === "chord");
  const rhythms = items.filter((i) => i.kind === "rhythm");
  const chords = query ? allChords : allChords.filter((i) => i.source.type === "chord" && i.source.root === chordRoot);
  const references = items.filter((i) => i.kind === "reference");
  const showSheet = !browseFor || browseFor === "sheet";
  const recent = recentItems(recentIds, browseFor ? all.filter((i) => i.uses.includes(browseFor)) : all);
  const open = (item: LibraryItem) => nav.push("library", ITEM_PAGE(item));
  const openWork = (workId: string) => {
    const item = all.find((i) => i.id === `work:${workId}`);
    if (item) open(item);
  };
  const nothing = !!query && songs.length + scales.length + chords.length + rhythms.length + references.length === 0 && (!showSheet || all.every((i) => i.kind !== "work"));
  const highlightSeed = highlightMode === "perDay" ? dayKey : LIBRARY_LAUNCH_SEED;
  const highlighted = highlightMode === "off" ? null : pickLibraryHighlight(all, highlightSeed, recentIds);
  const highlightedUse = highlighted ? highlightPracticeUse(highlighted) : null;

  useEffect(() => {
    if (highlightMode !== "perDay") return;
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = window.setTimeout(() => setDayKey(localDateKey(new Date())), next.getTime() - now.getTime() + 50);
    return () => window.clearTimeout(timer);
  }, [dayKey, highlightMode]);

  return (
    <div className="library-home">
      <PageHeader
        eyebrow="Library"
        title="Your music"
        trailing={
          !unsupported && showSheet ? (
            <Button icon="plus" onPress={() => void pick()} disabled={importing || busy}>
              {importing ? "Importing…" : "Import…"}
            </Button>
          ) : undefined
        }
      />
      {browseFor && (
        <div className="library-browse" role="status">
          <span>
            Choosing for <strong>{USE_LABEL[browseFor]}</strong>. Open an item, then pick “{USE_LABEL[browseFor]}”.
          </span>
          <Button size="sm" variant="ghost" onPress={() => setLibraryBrowseFor(null)}>
            Show everything
          </Button>
        </div>
      )}
      {!query && !browseFor && highlighted && (
        <section className="library-highlight" aria-label="Featured Library item">
          <div>
            <span className="library-highlight-kicker">Featured {highlightMode === "perDay" ? "today" : "this launch"}</span>
            <h3>{highlighted.title}</h3>
            <p>{itemMeta(highlighted) || highlighted.group}</p>
          </div>
          <div className="library-highlight-actions">
            <Button variant="outline" onPress={() => open(highlighted)}>Open</Button>
            {highlightedUse && <Button onPress={() => openItemIn(nav, scoreStore, highlighted, highlightedUse)}>Practice</Button>}
          </div>
        </section>
      )}
      <div className="score-library-tools">
        <input
          type="search"
          className="score-search"
          placeholder="Search songs, scales, chords, rhythms, references, sheet music"
          aria-label="Search the library"
          value={query}
          onChange={(e) => void scoreStore.search(e.currentTarget.value)}
        />
      </div>
      {wikiSection && !browseFor && <LibraryWikiSection query={query} />}
      {nothing && <EmptyState title="No matches" body="Try a title, composer, tag, scale or part name." />}
      {!query && recent.length > 0 && (
        <LibrarySection title="Recent">
          <ItemList items={recent} onOpen={open} label="Recent" />
        </LibrarySection>
      )}
      {showSheet && (
        <LibrarySection title="Sheet music" aria="Music library">
          {unsupported ? (
            <p className="inline-warning">This engine build has no music library. Update VoiceLoop to use sheet music.</p>
          ) : (
            <>
              <ImportHelp />
              <SheetMusicList
                onOpen={(w) => openWork(w.id)}
                onFollow={(w) => void followWork(nav, scoreStore, w.id)}
                onImport={() => void pick()}
                importing={importing}
              />
            </>
          )}
        </LibrarySection>
      )}
      {songs.length > 0 && (
        <LibrarySection title="Songs">
          <ItemList items={songs} onOpen={open} label="Songs" />
        </LibrarySection>
      )}
      {scales.length > 0 && (
        <LibrarySection title="Scales">
          <ItemList items={scales} onOpen={open} label="Scales" compact />
        </LibrarySection>
      )}
      {chords.length > 0 && (
        <LibrarySection title="Chords">
          {!query && (
            <label className="library-chord-root">
              <span>Root</span>
              <select aria-label="Chord root" value={chordRoot} onChange={(event) => setChordRoot(event.currentTarget.value as ChordRoot)}>
                {CHORD_ROOTS.map((root) => <option key={root} value={root}>{root.replace("#", "♯").replace("b", "♭")}</option>)}
              </select>
            </label>
          )}
          <ItemList items={chords} onOpen={open} label="Chords" compact />
        </LibrarySection>
      )}
      {rhythms.length > 0 && (
        <LibrarySection title="Rhythms">
          <ItemList items={rhythms} onOpen={open} label="Rhythms" />
        </LibrarySection>
      )}
      {(references.length > 0 || (!query && !browseFor)) && (
        <LibrarySection title="Your references">
          {references.length > 0 ? (
            <ItemList items={references} onOpen={open} label="Your references" />
          ) : (
            <p className="hint">Record a reference in Practice › Sing it back and it appears here.</p>
          )}
        </LibrarySection>
      )}
    </div>
  );
}

function LibrarySection({ title, aria, children }: { title: string; aria?: string; children: ReactNode }) {
  return (
    <section className="library-section" aria-label={aria ?? title}>
      <h3 className="hub-section-title">{title}</h3>
      {children}
    </section>
  );
}

function itemMeta(item: LibraryItem): string {
  const parts: string[] = [];
  if (item.subtitle) parts.push(item.subtitle);
  if (item.notes?.length) parts.push(`${item.notes.length} notes`);
  if (item.kind === "reference" && item.bpm) parts.push(`${Math.round(item.bpm)} BPM`);
  if (item.kind === "work") parts.push("Sheet music");
  if (item.kind === "chord" && item.source.type === "chord" && item.source.inversion > 0) parts.push(`Inversion ${item.source.inversion}`);
  if (item.kind === "rhythm" && item.bpm) parts.push(`${Math.round(item.bpm)} BPM`);
  return parts.join(" · ");
}

function ItemList({ items, onOpen, label, compact = false }: { items: readonly LibraryItem[]; onOpen: (item: LibraryItem) => void; label: string; compact?: boolean }) {
  return (
    <ul className={compact ? "library-items is-compact" : "library-items"} aria-label={label}>
      {items.map((item) => {
        const meta = compact ? "" : itemMeta(item);
        return (
          <li key={item.id}>
            <button type="button" className="library-item" aria-label={`Open ${item.title}`} onClick={() => onOpen(item)}>
              <span className="library-item-title">{item.title}</span>
              {meta && <span className="library-item-meta">{meta}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---- Cross-tab links -------------------------------------------------------------------

/** Open a work in the score store, then Practice › Play along {workId}. */
async function followWork(nav: NavStore, store: ScoreStore, workId: string) {
  await store.openWork(workId);
  nav.navigate("practice", [{ id: "sheet", title: "Play along: Sheet music", params: { workId } }]);
}

/** Open `item` in an activity ("Use it in…"). Unavailable routes do nothing. */
export function openItemIn(nav: NavStore, scoreStore: ScoreStore, item: LibraryItem, use: LibraryUse): void {
  setLibraryBrowseFor(null);
  switch (use) {
    case "sing":
      if (item.source.type === "reference") nav.navigate("practice", [{ id: "sing", title: "Sing it back", params: { referenceId: item.source.referenceId } }]);
      return;
    case "scales":
      nav.navigate("practice", [{ id: "scales", title: "Scales & arpeggios", params: { scaleId: item.id } }]);
      return;
    case "sheet":
      if (item.source.type === "work") void followWork(nav, scoreStore, item.source.workId);
      return;
    case "learn":
      if (item.source.type === "work") nav.navigate("practice", [{ id: "learn", title: "Play along: Falling notes", params: { workId: item.source.workId } }]);
      return;
    case "glider":
      setAppSetting("games.courseId", item.id);
      nav.navigate("practice", [{ id: "glider", title: "Pitch Glider" }]);
      return;
    case "theory":
      // A chord opens in every inversion; a song opens its chord progression.
      if (item.source.type === "chord") nav.navigate("practice", [{ id: "theory", title: "Theory", params: { chords: "chord", root: item.source.root, definitionId: item.source.definitionId } }]);
      else if (item.source.type === "work") nav.navigate("practice", [{ id: "theory", title: "Theory", params: { chords: "song", workId: item.source.workId } }]);
      else nav.navigate("practice", [{ id: "theory", title: "Theory" }]);
      return;
    case "beats":
      if (item.source.type === "rhythm") {
        const beat = beatTypeById(item.source.beatId);
        setAppSetting("groove.beatLab.beatId", beat.id);
        setAppSetting("groove.beatLab.bpm", beat.bpm);
        nav.navigate("practice", [{ id: "beats", title: "Beat Lab" }]);
      }
      return;
    case "play":
      return;
  }
}

/** Why a use is not available for this item (null = available). */
function unavailable(item: LibraryItem, use: LibraryUse, playable: boolean): string | null {
  if (use === "play") return "Coming soon: send a reference to the looper.";
  if (use === "sing" && item.kind !== "reference") return "Coming soon. For now, Sing it back uses references you record.";
  if (use === "sheet" && !playable) return "Source file only — nothing to follow yet.";
  return null;
}

// ---- Item page ---------------------------------------------------------------------------

function useReferenceNotes(item: LibraryItem | undefined): CourseNote[] | undefined {
  const client = useEngineClient();
  const referenceId = item?.source.type === "reference" ? item.source.referenceId : null;
  const [notes, setNotes] = useState<{ id: string; notes: CourseNote[] } | null>(null);
  useEffect(() => {
    if (!referenceId) return;
    let active = true;
    void client
      .call("practice_get_reference", { referenceId })
      .then((detail) => active && setNotes({ id: referenceId, notes: courseNotesFromTake(detail.take) }))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [client, referenceId]);
  return notes && notes.id === referenceId ? notes.notes : undefined;
}

function previewNotes(notes: readonly CourseNote[], bpm: number): PreviewNote[] {
  const spb = 60 / bpm;
  let beat = 0;
  return notes.map((n) => {
    const p = { midi: n.midi, start: beat * spb, duration: Math.max(0.02, n.beats * spb * 0.86) };
    beat += n.beats;
    return p;
  });
}

function LibraryItemPage({ itemId }: { itemId: string }) {
  const nav = useNavStore();
  const scoreStore = useScoreStore();
  const all = useCatalog();
  const works = useScore((s) => s.works);
  const item = all.find((i) => i.id === itemId) ?? findLibraryItem(itemId);
  const work = item?.source.type === "work" ? works.find((w) => w.id === (item.source as { workId: string }).workId) : undefined;
  const fetched = useReferenceNotes(item);
  const notes = item?.notes ?? fetched;
  const chord = item?.source.type === "chord" ? renderChord(item.source) : null;
  const rhythm = item?.source.type === "rhythm" ? beatTypeById(item.source.beatId) : null;
  const bpm = item?.bpm ?? REFERENCE_DEFAULT_BPM;
  const rhythmFallbackBpm = useAppSetting("library.rhythmPreviewBpm");
  const rhythmBars = useAppSetting("library.rhythmPreviewBars");
  const rhythmPlan = rhythm ? rhythmPlaybackPlan(rhythm, item?.bpm, rhythmFallbackBpm, rhythmBars) : null;
  const preview = usePreviewToggle(() => chord
    ? chord.midis.map((midi) => ({ midi, start: 0, duration: APP_DEFAULTS["library.chordPreviewSeconds"] }))
    : notes ? previewNotes(notes, bpm) : [], undefined, rhythmPlan ? () => playBeatPattern(rhythmPlan.pattern, rhythmPlan.bpm) : undefined);
  const { stop } = preview;
  const openedId = item?.id;
  useEffect(() => {
    if (openedId) pushRecent(openedId);
  }, [openedId]);
  useEffect(() => stop, [stop]);

  if (!item) {
    return <EmptyState title="Not in the library" body="This item was removed or renamed." />;
  }
  const playable = !work || work.arrangements > 0;
  const details: [string, ReactNode][] = [];
  if (item.subtitle) details.push(["By", item.subtitle]);
  if (chord) {
    details.push(["Quality", chord.definition.name]);
    details.push(["Formula", chord.definition.degrees.join(" · ")]);
    details.push(["Tones", chord.tones.map((tone) => tone.label.replace(/-?\d+$/, "")).join(" · ")]);
  }
  if (notes?.length) {
    const midis = notes.map((n) => n.midi);
    details.push(["Notes", `${notes.length} · ${noteLabel(Math.min(...midis))}–${noteLabel(Math.max(...midis))}`]);
  }
  if (rhythm) {
    details.push(["Family", rhythm.family]);
    details.push(["Meter", rhythm.meter]);
    details.push(["Listen for", rhythm.tip]);
  }
  if (item.bpm && item.kind !== "work") details.push(["Tempo", `${Math.round(item.bpm)} BPM`]);
  if (work) {
    if (work.parts.length) details.push(["Parts", work.parts.join(", ")]);
    if (work.measures) details.push(["Measures", String(work.measures)]);
    const kinds = workKindLabels(work);
    if (kinds.length) details.push(["Files", kinds.join(" · ")]);
    if (work.sessionCount > 0) details.push(["Practiced", `${work.sessionCount}×`]);
  }
  const tags = item.tags.filter((t) => t !== "glider" && t !== "theory");
  if (tags.length) details.push(["Tags", tags.join(", ")]);

  return (
    <section className="library-item-page" aria-label={item.title}>
      <PageHeader
        eyebrow={`Library · ${item.kind === "melody" ? "Song" : item.kind === "scale" ? "Scale" : item.kind === "chord" ? "Chord" : item.kind === "rhythm" ? "Rhythm" : item.kind === "reference" ? "Your reference" : "Sheet music"}`}
        title={item.title}
        trailing={
          (chord || rhythm || (notes && notes.length > 0)) ? (
            <Button variant="outline" icon={preview.playing ? "stop" : "play"} onPress={() => preview.toggle()}>
              {preview.playing ? "Stop" : "Hear it"}
            </Button>
          ) : undefined
        }
      />
      {chord && (
        <div className="library-chord-views">
          <TheoryStaff pitches={chord.tones.map(toPitch)} simultaneous label={`${chord.symbol} on staff`} />
          <DigitalKeyboard
            low={Math.max(21, Math.min(...chord.midis) - 5)}
            high={Math.min(108, Math.max(...chord.midis) + 5)}
            states={keyStatesFrom({ [preview.playing ? "playback" : "target"]: chord.midis })}
            labels="all"
            useNoteColors
            label={`${chord.symbol} on piano`}
          />
        </div>
      )}
      {rhythm && <BeatNotation pattern={attemptPattern(rhythm, 1)} bpm={rhythmPlan?.bpm ?? rhythm.bpm} meter={rhythm.meter} stepsPerBeat={rhythm.stepsPerBeat} label={`${rhythm.name} percussion score`} />}
      {details.length > 0 && (
        <dl className="library-details">
          {details.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <section className="library-use" aria-label="Use it in…">
        <h3 className="hub-section-title">Use it in…</h3>
        <ul className="library-use-list">
          {item.uses.map((use) => {
            const why = unavailable(item, use, playable);
            return (
              <li key={use}>
                <Button variant="outline" disabled={!!why} onPress={() => openItemIn(nav, scoreStore, item, use)}>
                  {USE_LABEL[use]}
                </Button>
                <span className="hint">{why ?? (use === "theory" && item.kind === "work" ? "practise its chords" : USE_VERB[use])}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </section>
  );
}
