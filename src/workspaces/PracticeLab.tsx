// Practice: one tab for every tool and game (REQUESTS #20). The home is the
// Sing / Play / Read gallery (./PracticeHub.tsx over src/nav/catalog.ts);
// each card pushes its page (docs/projects/navigation/README.md). Page ids
// and params (other tabs link here with store.navigate("practice", [page])):
//   sing                       Sing it back            { referenceId? }
//     sing-reference / sing-result                    (practice/singNav.ts)
//   scales                     Scales                  { scaleId? } library id "scale:<tonic>:<kind>"
//   sheet                      Play along: Sheet music { workId? }
//   learn                      Play along: Falling notes (src/learn)
//   theory                     Theory
//   voice                      Voice check (Tuner & range › Range)
//   tuner                      Tuner & range           { tab?: "tuner" | "range" | "steady" }
//   widget                     One live widget         { widget: "tuner" | "chord" | "pitch" }
//   glider, catcher, rapid, wave, groove, beats, pulse, rhythm-assessment
//                              the games (src/games/GamePages.tsx; were the Games tab)
// What each page needs from the engine is in src/nav/pages.ts.

import { useEngineState } from "../engine/EngineContext";
import { useNavPage } from "../nav/NavContext";
import { SheetMusic } from "../score/SheetMusic";
import { LearnPage } from "../learn/LearnPage";
import { LearnPracticePage } from "../learn/LearnPracticePage";
import { FundamentalsPage } from "../learn/FundamentalsPage";
import { useAppSetting } from "../settings/appSettings";
import { TheoryTrainer } from "../theory/TheoryTrainer";
import { WidgetsProvider } from "../components/ui/Widgets";
import { LivePage, LiveWidgets, type LiveTab } from "../practice/LivePage";
import { PracticeProvider } from "../practice/PracticeContext";
import { PracticePanel } from "../practice/PracticePanel";
import { isSingPage } from "../practice/singNav";
import { ScalesPage } from "../practice/ScalesPage";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { GamePage, isGamePage } from "../games/GamePages";
import { PageMenu, PageSettingsButton } from "../widgets/WidgetPage";
import { PracticeHub } from "./PracticeHub";
import { WidgetGalleryPage } from "../widgets/WidgetGalleryPage";
import "../practice/practice.css";

/** Practice tool page ids (besides the Sing it back chain, the games and widget pages). */
const TOOL_PAGES = new Set(["scales", "sheet", "learn", "learn-practice", "learn-fundamentals", "theory", "voice", "tuner"]);

/** Pages that wrap themselves in a WidgetsProvider. */
const SELF_LAID_OUT = new Set(["theory", "tuner", "voice", "widget"]);

const LIVE_TABS: readonly LiveTab[] = ["tuner", "range", "steady"];

function PracticePage({ id, params }: { id: string; params?: Record<string, unknown> }) {
  switch (id) {
    case "sing":
    case "sing-reference":
    case "sing-result":
      return <PracticePanel />;
    case "scales":
      return <ScalesPage />;
    case "sheet":
      return <SheetMusic />;
    case "learn":
      return <LearnPage />;
    case "learn-practice":
      return <LearnPracticePage />;
    case "learn-fundamentals":
      return <FundamentalsPage />;
    case "theory":
      return <TheoryTrainer />;
    case "voice":
      // Old Voice check links (Continue cards, Games hub) open the Range tab.
      return <LivePage tab="range" />;
    case "tuner":
      return <LivePage tab={LIVE_TABS.includes(params?.tab as LiveTab) ? (params!.tab as LiveTab) : "tuner"} />;
    case "widget":
      return <WidgetGalleryPage params={params} />;
    default:
      return null;
  }
}

export function PracticeLab() {
  const { page } = useNavPage("practice");
  const capturing = useEngineState((s) => s.status.capturing);
  const liveWidgets = useAppSetting("nav.practiceLiveWidgets");
  const id = page && (TOOL_PAGES.has(page.id) || page.id === "widget" || isSingPage(page) || isGamePage(page.id)) ? page.id : "hub";
  if (isGamePage(id)) {
    return (
      // Games use the shared page layout too (src/widgets/pageWidgets.ts: game + options widgets).
      <PracticeProvider>
        <WidgetsProvider key={id} page={id}>
          <div className="practice dashboard game-page" data-page={id}>
            <div className="dashboard-bar pl-row">
              <PageSettingsButton />
              <PageMenu />
            </div>
            <ErrorBoundary label={page?.title ?? "Game"} resetKey={id}>
              <GamePage id={id} />
            </ErrorBoundary>
            {liveWidgets && capturing && <LiveWidgets />}
          </div>
        </WidgetsProvider>
      </PracticeProvider>
    );
  }
  return (
    <PracticeProvider>
      {id === "hub" ? (
        <PracticeHub />
      ) : SELF_LAID_OUT.has(id) ? (
        // Theory, Tuner & range and the widget pages provide their own page layout.
        <div className="practice dashboard" data-page={id}>
          <ErrorBoundary label={page?.title ?? "Practice"} resetKey={id}>
            <PracticePage id={id} params={page?.params} />
          </ErrorBoundary>
        </div>
      ) : (
        // One saved layout per page (src/widgets/pageWidgets.ts): sing, sing-reference, sing-result, scales, sheet.
        <WidgetsProvider key={id} page={id}>
          <div className="practice dashboard" data-page={id}>
            <ErrorBoundary label={page?.title ?? "Practice"} resetKey={id}>
              <PracticePage id={id} params={page?.params} />
            </ErrorBoundary>
            {liveWidgets && capturing && <LiveWidgets />}
          </div>
        </WidgetsProvider>
      )}
    </PracticeProvider>
  );
}
