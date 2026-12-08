// Practice › Tuner & pitch: the large tuner, live chord and live pitch curve.
// With `nav.practiceLiveWidgets` the same widgets also show under the other
// Practice pages (PracticeLab.tsx).

import { InputGate } from "../components/InputGate";
import { ChordReadout } from "../components/ChordReadout";
import { PitchCurve } from "../components/PitchCurve";
import { Tuner } from "../components/Tuner";
import { PageHeader } from "../components/ui/primitives";
import { ViewMenu, Widget } from "../components/ui/Widgets";

export function LiveWidgets() {
  return (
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
  );
}

export function LivePage() {
  return (
    <>
      <PageHeader eyebrow="Practice" title="Tuner & pitch" trailing={<ViewMenu />} />
      <InputGate needs={{ mic: true }} purpose="see your pitch" />
      <LiveWidgets />
    </>
  );
}
