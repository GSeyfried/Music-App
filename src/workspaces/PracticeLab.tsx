// Practice: a hub of activities, each its own nav page
// (docs/projects/navigation/README.md "Practice hub"). Page ids and params
// (other tabs link here with store.navigate("practice", [page])):
//   sing                       Sing it back            { referenceId? }
//     sing-reference / sing-result                    (practice/singNav.ts)
//   scales                     Scales                  { scaleId? } library id "scale:<tonic>:<kind>"
//   sheet                      Play along              { workId? }
//   theory                     Theory
//   voice                      Voice check
//   tuner                      Tuner & pitch
// What each page needs from the engine is in src/nav/pages.ts.

import type { ReactNode } from "react";
import { useEngineState } from "../engine/EngineContext";
import { noteLabel } from "../lib/tuner";
import { Hub, HubCard, HubContinue } from "../nav/Hub";
import { useNavPage, useNavStore } from "../nav/NavContext";
import { useLastActivity } from "../nav/lastActivity";
import type { NavPage } from "../nav/navStore";
import { SCALE_ITEMS } from "../library/scales";
import { SheetMusic } from "../score/SheetMusic";
import { ScoreProvider, useScore } from "../score/ScoreContext";
import { useAppSetting } from "../settings/appSettings";
import { TheoryTrainer } from "../theory/TheoryTrainer";
import { WidgetsProvider } from "../components/ui/Widgets";
import { ScoreBadge } from "../components/ui/primitives";
import { LivePage, LiveWidgets } from "../practice/LivePage";
import { PracticeProvider, usePractice } from "../practice/PracticeContext";
import { PracticePanel } from "../practice/PracticePanel";
import { isSingPage } from "../practice/singNav";
import { ScalesPage } from "../practice/ScalesPage";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { useVoiceRange } from "../practice/voiceRange";
import "../practice/practice.css";

/** The hub cards, in order: page, blurb. */
export const PRACTICE_PAGES: readonly { page: NavPage; blurb: string }[] = [
  { page: { id: "sing", title: "Sing it back" }, blurb: "Record a phrase, sing it back, see what to work on." },
  { page: { id: "scales", title: "Scales & arpeggios" }, blurb: "Any scale or chord arpeggio, fitted to your range, ready to sing." },
  { page: { id: "sheet", title: "Play along" }, blurb: "Play or sing along with a score: sheet, piano or falling notes, with your voice or a MIDI keyboard." },
  { page: { id: "theory", title: "Theory" }, blurb: "Notes, intervals, scales and chords — read, name, play, with explanations." },
  { page: { id: "tuner", title: "Tuner & range" }, blurb: "Tuner, live chord, pitch over time — and find your voice range." },
];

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

const META: Record<string, () => ReactNode> = {
  sing: () => <SingMeta />,
  scales: () => `${SCALE_ITEMS.length} scales in Library`,
  sheet: () => <SheetMeta />,
  voice: () => <VoiceMeta />,
};

function PracticeHub() {
  const nav = useNavStore();
  const last = useLastActivity("practice");
  const showContinue = useAppSetting("nav.showContinueCard");
  return (
    <ScoreProvider>
      <Hub title="Practice">
        <p className="hub-rule">Real music and skills, scored, with history.</p>
        {showContinue && last && (
          <HubContinue
            title={last.title}
            blurb={last.id === "theory" ? "Opens Theory (questions start fresh)." : undefined}
            onOpen={() => nav.navigate("practice", [last])}
          />
        )}
        <div className="hub-grid">
          {PRACTICE_PAGES.map(({ page, blurb }) => (
            <HubCard key={page.id} title={page.title} blurb={blurb} meta={META[page.id]?.()} onOpen={() => nav.push("practice", page)} />
          ))}
        </div>
      </Hub>
    </ScoreProvider>
  );
}

/** Pages that wrap themselves in a WidgetsProvider. */
const SELF_LAID_OUT = new Set(["theory", "tuner", "voice"]);

function PracticePage({ id }: { id: string }) {
  switch (id) {
    case "sing":
    case "sing-reference":
    case "sing-result":
      return <PracticePanel />;
    case "scales":
      return <ScalesPage />;
    case "sheet":
      return <SheetMusic />;
    case "theory":
      return <TheoryTrainer />;
    case "voice":
      // Old Voice check links (Continue cards, Games hub) open the Range tab.
      return <LivePage tab="range" />;
    case "tuner":
      return <LivePage tab="tuner" />;
    default:
      return null;
  }
}

export function PracticeLab() {
  const { page } = useNavPage("practice");
  const capturing = useEngineState((s) => s.status.capturing);
  const liveWidgets = useAppSetting("nav.practiceLiveWidgets");
  const id = page && (PRACTICE_PAGES.some((p) => p.page.id === page.id) || page.id === "voice" || isSingPage(page)) ? page.id : "hub";
  return (
    <PracticeProvider>
      {id === "hub" ? (
        <PracticeHub />
      ) : SELF_LAID_OUT.has(id) ? (
        // Theory and Tuner & range provide their own page layout (per topic set / per tab).
        <div className="practice dashboard" data-page={id}>
          <ErrorBoundary label={page?.title ?? "Practice"} resetKey={id}>
            <PracticePage id={id} />
          </ErrorBoundary>
        </div>
      ) : (
        // One saved layout per page (src/widgets/pageWidgets.ts): sing, sing-reference, sing-result, scales, sheet.
        <WidgetsProvider key={id} page={id}>
          <div className="practice dashboard" data-page={id}>
            <ErrorBoundary label={page?.title ?? "Practice"} resetKey={id}>
              <PracticePage id={id} />
            </ErrorBoundary>
            {liveWidgets && capturing && <LiveWidgets />}
          </div>
        </WidgetsProvider>
      )}
    </PracticeProvider>
  );
}
