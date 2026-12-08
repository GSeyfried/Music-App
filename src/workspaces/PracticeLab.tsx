// Practice Lab: three activities.
//   Melody practice  record a reference, sing it back, see what to work on
//                    (src/practice; contract: docs/projects/practice-lab/INTERFACE.md).
//   Sheet music      the music library and score following (src/score;
//                    contract: docs/projects/score-library/INTERFACE.md).
// The live tuner stays available below either one.

type Activity = "melody" | "sheet" | "theory";

import { useHubView } from "../nav/NavContext";
import { useEngineState } from "../engine/EngineContext";
import { Segmented } from "../components/ui/controls";
import { SheetMusic } from "../score/SheetMusic";
import { StartCard } from "../components/InputControls";
import { PitchCurve } from "../components/PitchCurve";
import { Tuner } from "../components/Tuner";
import { ChordReadout } from "../components/ChordReadout";
import { PracticeProvider } from "../practice/PracticeContext";
import { PracticePanel } from "../practice/PracticePanel";
import "../practice/practice.css";
import { ViewMenu, Widget, WidgetsProvider } from "../components/ui/Widgets";
import { TheoryTrainer } from "../theory/TheoryTrainer";

export function PracticeLab() {
  const capturing = useEngineState((s) => s.status.capturing);
  // Held in the nav store (Wave 1 bridge) so page needs can see it and it survives tab switches.
  const [activity, setActivity] = useHubView<Activity>("practice", "melody");
  return (
    <PracticeProvider>
      <WidgetsProvider scope="practice">
      <div className="practice dashboard">
        <div className="dashboard-bar">
          <Segmented
            label="Practice"
            value={activity}
            options={[
              { value: "melody", label: "Melody practice" },
              { value: "sheet", label: "Sheet music" },
              { value: "theory", label: "Theory trainer" },
            ]}
            onChange={setActivity}
          />
          <ViewMenu />
        </div>
        {!capturing && activity !== "theory" && (
          <StartCard
            purpose={activity === "sheet" ? "Choose a microphone to follow your singing or playing." : "Choose a microphone to record references and attempts."}
          />
        )}
        {activity === "sheet" ? <SheetMusic /> : activity === "theory" ? <TheoryTrainer /> : <PracticePanel />}
        {capturing && (
          <>
            <Widget id="tuner" label="Tuner" className="practice-tuner">
              <Tuner size="large" />
            </Widget>
            <Widget id="chord" label="Live chord">
              <ChordReadout />
            </Widget>
            <Widget id="pitch-curve" label="Live pitch" className="practice-curve" wide>
              <h2 className="card-title">Live pitch</h2>
              <PitchCurve windowSeconds={8} span={18} height={220} />
              <p className="legend">
                <span className="lg lg-line">Pitch</span>
                <span className="lg lg-good">Note in tune (±5¢)</span>
                <span className="lg lg-close">Within ±15¢</span>
                <span className="lg lg-off">Further off</span>
                <span className="lg lg-onset">Attack</span>
              </p>
            </Widget>
          </>
        )}
      </div>
      </WidgetsProvider>
    </PracticeProvider>
  );
}
