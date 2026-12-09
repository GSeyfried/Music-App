// The game pages (was the GAMES tab; merged into Practice by REQUESTS #20).
// Practice (src/workspaces/PracticeLab.tsx) renders a game when the top page
// is one of GAME_PAGES; the hub cards come from src/nav/catalog.ts. Page ids
// are unchanged (glider, catcher, rapid, wave, defence, groove, beats, pulse,
// rhythm-assessment). Pages always render: a game that needs the microphone
// shows one InputGate strip and its Start button starts input itself
// (useEnsureInput).

import { InputGate } from "../components/InputGate";
import type { NavPage } from "../nav/navStore";
import { useAppSetting } from "../settings/appSettings";
import { GrooveEcho } from "./GrooveEcho";
import { BeatLab } from "./BeatLab";
import { PulseGap } from "./PulseGap";
import { RhythmAssessmentPage } from "./RhythmAssessmentPage";
import { PitchCatcher } from "./PitchCatcher";
import { PitchGlider } from "./PitchGlider";
import { RapidFire } from "./RapidFire";
import { ReadingWave } from "./ReadingWave";
import { NoteDefence } from "./NoteDefence";
import "./games.css";

export type GamePageId = "glider" | "catcher" | "rapid" | "wave" | "defence" | "groove" | "beats" | "pulse" | "rhythm-assessment";

/** Nav pages for the games (titles match the catalog cards). */
export const GAME_PAGES: Record<GamePageId, NavPage> = {
  glider: { id: "glider", title: "Pitch Glider" },
  catcher: { id: "catcher", title: "Pitch Catcher" },
  rapid: { id: "rapid", title: "Rapid Fire" },
  wave: { id: "wave", title: "Wave" },
  defence: { id: "defence", title: "Note Defence" },
  groove: { id: "groove", title: "GROOVE · Beat Practice" },
  beats: { id: "beats", title: "GROOVE · Beat Lab" },
  pulse: { id: "pulse", title: "GROOVE · Pulse Gap" },
  "rhythm-assessment": { id: "rhythm-assessment", title: "Rhythm assessment" },
};

export const isGamePage = (id: string | undefined | null): id is GamePageId => !!id && id in GAME_PAGES;

/** One game page's content (Practice wraps it in its page layout and error boundary). */
export function GamePage({ id }: { id: GamePageId }) {
  const grooveInput = useAppSetting("groove.inputMode");
  const readingInput = useAppSetting("reading.inputMode");
  const defenceInput = useAppSetting("reading.defenceInputMode");
  const drums = (game: JSX.Element) => (
    <InputGate needs={{ mic: grooveInput === "microphone" }} purpose="hear acoustic drum attacks" action="Start">
      {game}
    </InputGate>
  );
  const reading = (game: JSX.Element) => (
    <InputGate needs={{ mic: readingInput === "microphone" }} purpose="hear note answers">
      {game}
    </InputGate>
  );
  switch (id) {
    case "glider":
      return (
        <InputGate needs={{ mic: true }} purpose="steer the glider with your voice" action="Start">
          <PitchGlider />
        </InputGate>
      );
    case "catcher":
      return <PitchCatcher />;
    case "rapid":
      return reading(<RapidFire />);
    case "wave":
      return reading(<ReadingWave />);
    case "defence":
      return (
        <InputGate needs={{ mic: defenceInput === "direct" && readingInput === "microphone" }} purpose="hear note answers">
          <NoteDefence />
        </InputGate>
      );
    case "groove":
      return drums(<GrooveEcho />);
    case "beats":
      return drums(<BeatLab />);
    case "pulse":
      return drums(<PulseGap />);
    case "rhythm-assessment":
      return <RhythmAssessmentPage />;
  }
}
