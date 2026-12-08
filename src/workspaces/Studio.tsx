// Studio: the live looper with a compact tuner and pitch curve alongside.

import { InputGate } from "../components/InputGate";
import { PitchCurve } from "../components/PitchCurve";
import { TrackGrid } from "../components/TrackCard";
import { TransportBar } from "../components/TransportBar";
import { Tuner } from "../components/Tuner";
import { ChordReadout } from "../components/ChordReadout";
import { Button } from "../components/ui/controls";
import { setAppSetting, useAppSetting } from "../settings/appSettings";
import { LearnRoomControls } from "../noise/NoiseControls";

export function Studio() {
  const livePitch = useAppSetting("view.livePitchPanel");
  // The page is always shown (no Start screen). While input is off, one strip
  // says so, and the empty looper's Record button starts input itself.
  return (
    <div className="studio">
      <InputGate needs={{ mic: true }} action="Record" purpose="loop, tune and see your pitch" />
      <TransportBar />
      <div className="studio-view-row">
        <LearnRoomControls />
        <Button
          variant="toggle"
          size="sm"
          icon="mic"
          pressed={livePitch}
          onPress={() => setAppSetting("view.livePitchPanel", !livePitch)}
        >
          Live pitch
        </Button>
      </div>
      <div className="studio-body" data-side={livePitch ? "on" : "off"}>
        <TrackGrid />
        {livePitch && (
          <aside className="studio-side card" aria-label="Live pitch">
            <h2 className="card-title">Live pitch</h2>
            <Tuner size="compact" />
            <ChordReadout />
            <PitchCurve windowSeconds={5} span={14} height={180} />
          </aside>
        )}
      </div>
    </div>
  );
}
