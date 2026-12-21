// Practice › Play along (nav id "sheet"; was "Sheet music"): follow the open piece. Browsing and importing live
// in the Library tab, which opens a work in the shared score store and links
// here with params { workId }. A Continue card or saved page that names a
// work opens it again; with no work open, an empty state points to Library.

import { useEffect } from "react";
import { Button } from "../components/ui/controls";
import { EmptyState, PageHeader } from "../components/ui/primitives";
import { useNavPage, useNavStore } from "../nav/NavContext";
import { ScoreProvider, useScore, useScoreStore } from "./ScoreContext";
import { ScorePractice } from "./ScorePractice";
import "./score.css";
import "./library.css";

/** How many recently practised works the empty state offers. */
const QUICK_WORKS = 5;

function NoWork() {
  const nav = useNavStore();
  const store = useScoreStore();
  const works = useScore((s) => s.works);
  const recent = works
    .filter((w) => w.arrangements > 0 && w.lastPracticedMs !== null)
    .sort((a, b) => (b.lastPracticedMs ?? 0) - (a.lastPracticedMs ?? 0))
    .slice(0, QUICK_WORKS);
  return (
    <>
      <PageHeader eyebrow="Practice" title="Play along: Sheet music" />
      <EmptyState
        icon="keyboard"
        title="No music open"
        body="Pick a piece in the Library, then follow it here with the microphone or a MIDI keyboard."
        action={
          <Button variant="solid" onPress={() => nav.selectTab("library")}>
            Choose music in Library
          </Button>
        }
      />
      {recent.length > 0 && (
        <section className="score-card" aria-label="Recently practised">
          <h3 className="card-title">Recently practised</h3>
          <ul className="score-list">
            {recent.map((w) => (
              <li key={w.id} className="score-row">
                <button type="button" className="link" onClick={() => void store.openWork(w.id)}>
                  {w.title}
                  {w.composer ? ` · ${w.composer}` : ""}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Body() {
  const store = useScoreStore();
  const work = useScore((s) => s.work);
  const busy = useScore((s) => s.busy);
  const { page } = useNavPage("practice");
  const workId = page?.id === "sheet" && typeof page.params?.workId === "string" ? page.params.workId : null;
  // A saved page (Continue) names a work the store no longer has open.
  useEffect(() => {
    if (workId && !busy && store.getSnapshot().work?.id !== workId) void store.openWork(workId);
    // Only when the linked work changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workId]);
  return work ? <ScorePractice /> : <NoWork />;
}

export function SheetMusic() {
  return (
    <ScoreProvider>
      <div className="sheet-music">
        <Body />
      </div>
    </ScoreProvider>
  );
}
