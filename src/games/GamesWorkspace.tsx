// GAMES tab (docs/projects/navigation/README.md "Games hub"). The hub groups
// the games by skill; each card pushes games › glider | catcher | groove.
// Pages always render: a game that needs the microphone shows one InputGate
// strip and its Start button starts input itself (useEnsureInput). Range
// Finder moved to Practice › Voice check; the hub links there.

import { InputGate } from "../components/InputGate";
import { Button } from "../components/ui/controls";
import { useBestScore } from "../lib/useBestScore";
import { Hub, HubCard, HubContinue, HubSection } from "../nav/Hub";
import { useNavPage, useNavStore } from "../nav/NavContext";
import type { NavPage } from "../nav/navStore";
import { useLastActivity } from "../nav/lastActivity";
import { useAppSetting } from "../settings/appSettings";
import { GrooveEcho } from "./GrooveEcho";
import { BeatLab } from "./BeatLab";
import { BEAT_TYPES } from "./beatLabLogic";
import { PulseGap } from "./PulseGap";
import { RhythmAssessmentPage } from "./RhythmAssessmentPage";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { PitchCatcher } from "./PitchCatcher";
import { PitchGlider } from "./PitchGlider";
import "./games.css";

export type GamePageId = "glider" | "catcher" | "groove" | "beats" | "pulse" | "rhythm-assessment";

/** Nav pages for the games (titles match the cards). */
export const GAME_PAGES: Record<GamePageId, NavPage> = {
  glider: { id: "glider", title: "Pitch Glider" },
  catcher: { id: "catcher", title: "Pitch Catcher" },
  groove: { id: "groove", title: "GROOVE · Beat Practice" },
  beats: { id: "beats", title: "GROOVE · Beat Lab" },
  pulse: { id: "pulse", title: "GROOVE · Pulse Gap" },
  "rhythm-assessment": { id: "rhythm-assessment", title: "Rhythm assessment" },
};

/** Best-score key for Pitch Catcher (useBestScore / scores.best). */
export const CATCHER_BEST_KEY = "catcher";

const DIFFICULTY_LABEL: Record<string, string> = { superEasy: "super easy", easy: "easy", medium: "medium", hard: "hard" };

export function GamesWorkspace() {
  const { page } = useNavPage("games");
  const title = page && page.id in GAME_PAGES ? GAME_PAGES[page.id as GamePageId].title : "Games";
  return (
    <ErrorBoundary label={title} resetKey={page?.id ?? "hub"}>
      <GamesPage />
    </ErrorBoundary>
  );
}

function GamesPage() {
  const { page } = useNavPage("games");
  const grooveInput = useAppSetting("groove.inputMode");
  switch (page?.id) {
    case "glider":
      return (
        <div className="games">
          <InputGate needs={{ mic: true }} purpose="steer the glider with your voice" action="Start">
            <PitchGlider />
          </InputGate>
        </div>
      );
    case "catcher":
      return (
        <div className="games">
          <PitchCatcher />
        </div>
      );
    case "beats":
      return (
        <div className="games">
          <InputGate needs={{ mic: grooveInput === "microphone" }} purpose="hear acoustic drum attacks" action="Start">
            <BeatLab />
          </InputGate>
        </div>
      );
    case "pulse":
      return (
        <div className="games">
          <InputGate needs={{ mic: grooveInput === "microphone" }} purpose="hear acoustic drum attacks" action="Start">
            <PulseGap />
          </InputGate>
        </div>
      );
    case "rhythm-assessment":
      return <div className="games"><RhythmAssessmentPage /></div>;
    case "groove":
      return (
        <div className="games">
          <InputGate needs={{ mic: grooveInput === "microphone" }} purpose="hear acoustic drum attacks" action="Start">
            <GrooveEcho />
          </InputGate>
        </div>
      );
    default:
      return <GamesHub />;
  }
}

function bestMeta(best: number | null | undefined, on?: string): string {
  if (!best) return "No best score yet";
  return on ? `Best ${best} on ${on}` : `Best ${best}`;
}

function GamesHub() {
  const nav = useNavStore();
  const showContinue = useAppSetting("nav.showContinueCard");
  const last = useLastActivity("games");
  const gliderBests = useAppSetting("games.bestScores");
  const gliderDifficulty = useAppSetting("games.difficulty");
  const grooveBests = useAppSetting("groove.bestScores");
  const grooveDifficulty = useAppSetting("groove.difficulty");
  const [catcherBest] = useBestScore(CATCHER_BEST_KEY);
  const beatBests = useAppSetting("groove.beatLab.best");
  const pulseBest = useAppSetting("groove.pulse.best");
  const graded = Object.keys(beatBests).length;
  const beatLabMeta = graded ? `${graded} of ${BEAT_TYPES.length} beat types graded` : "No grades yet";
  const open = (id: GamePageId) => nav.push("games", GAME_PAGES[id]);
  const continuable = showContinue && last && last.id in GAME_PAGES ? last : null;
  return (
    <div className="games">
      <Hub title="Games">
        <p className="hub-rule">Short, replayable challenges grouped by skill.</p>
        {continuable && <HubContinue title={continuable.title} onOpen={() => nav.navigate("games", [continuable])} />}
        <div className="hub-sections-row">
        <HubSection title="Pitch">
          <HubCard
            title="Pitch Glider"
            blurb="Steer a glider with your voice through openings in drifting walls."
            meta={bestMeta(gliderBests[gliderDifficulty], DIFFICULTY_LABEL[gliderDifficulty] ?? gliderDifficulty)}
            onOpen={() => open("glider")}
          />
        </HubSection>
        <HubSection title="Ear">
          <HubCard
            title="Pitch Catcher"
            blurb="Hear one pitch and catch its colored note as two, three, or four choices fall."
            meta={bestMeta(catcherBest)}
            onOpen={() => open("catcher")}
          />
        </HubSection>
        <HubSection title="Rhythm">
          <HubCard
            title="GROOVE · Beat Practice"
            blurb="Speak Coconut and Watermelon rhythms, then play them on drums, keys, MIDI, or touch."
            meta={bestMeta(grooveBests[grooveDifficulty], grooveDifficulty)}
            onOpen={() => open("groove")}
          />
          <HubCard
            title="GROOVE · Beat Lab"
            blurb="Learn named beats — backbeat, swing, clave, 6/8 — play along and get graded."
            meta={beatLabMeta}
            onOpen={() => open("beats")}
          />
          <HubCard
            title="GROOVE · Pulse Gap"
            blurb="Hear one guide bar, then keep tapping after the click disappears."
            meta={bestMeta(pulseBest)}
            onOpen={() => open("pulse")}
          />
          <HubCard
            title="Rhythm assessment"
            blurb="See curriculum coverage by family and get one practical next exercise."
            meta={beatLabMeta}
            onOpen={() => open("rhythm-assessment")}
          />
        </HubSection>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="games-hub-link"
          onPress={() => nav.navigate("practice", [{ id: "voice", title: "Voice check" }])}
        >
          Find your range in Practice › Voice check
        </Button>
      </Hub>
    </div>
  );
}
