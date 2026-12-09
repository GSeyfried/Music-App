// Practice › Tuner & pitch: the large tuner, live chord and live pitch curve.
// With `nav.practiceLiveWidgets` the same widgets also show under the other
// Practice pages (PracticeLab.tsx).

import { InputGate } from "../components/InputGate";
import { ChordReadout } from "../components/ChordReadout";
import { PitchCurve } from "../components/PitchCurve";
import { Tuner } from "../components/Tuner";
import { PageHeader } from "../components/ui/primitives";
import { ViewMenu, Widget } from "../components/ui/Widgets";
import { settingIdsIn } from "../components/ui/WidgetFrame";
import { Segmented } from "../components/ui/controls";
import { useEffect, useState } from "react";
import { VoiceCheck } from "./VoiceCheck";
import { StabilityPractice } from "./StabilityPractice";

export function LiveWidgets() {
  return (
    <>
      <Widget id="tuner" label="Tuner" className="practice-tuner" settings={settingIdsIn("Tuner", "Pitch detection")}>
        <Tuner size="large" />
      </Widget>
      <Widget id="chord" label="Live chord">
        <ChordReadout />
      </Widget>
      <Widget id="pitch-curve" label="Live pitch" className="practice-curve" wide settings={settingIdsIn("Pitch detection")}>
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
  );
}

export type LiveTab = "tuner" | "range" | "steady";

/** Practice › Tuner & range: the live tuner/pitch widgets, and the voice-range finder (formerly Voice check) and Steady stability practice. */
export function LivePage({ tab: initial = "tuner" }: { tab?: LiveTab }) {
  const [tab, setTab] = useState<LiveTab>(initial);
  useEffect(() => setTab(initial), [initial]);
  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Tuner & range"
        trailing={
          <div className="pl-row">
            <Segmented<LiveTab> label="View" value={tab} options={[{ value: "tuner", label: "Tuner" }, { value: "range", label: "Range" }, { value: "steady", label: "Steady" }]} onChange={setTab} />
            {tab === "tuner" && <ViewMenu />}
          </div>
        }
      />
      {tab === "tuner" ? (
        <>
          <InputGate needs={{ mic: true }} purpose="see your pitch" />
          <LiveWidgets />
        </>
      ) : tab === "range" ? (
        <VoiceCheck />
      ) : (
        <>
          <InputGate needs={{ mic: true }} purpose="practise holding a steady note" action="Start" />
          <StabilityPractice />
        </>
      )}
    </>
  );
}
