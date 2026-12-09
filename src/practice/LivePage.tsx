// Practice › Tuner & pitch: the large tuner, live chord and live pitch curve.
// With `nav.practiceLiveWidgets` the same widgets also show under the other
// Practice pages (PracticeLab.tsx). Each tab (Tuner, Range, Steady) is its
// own page layout with its own dashboard (src/widgets/pageWidgets.ts).

import { pageKeyBlocked } from "../lib/shortcuts";
import { InputGate } from "../components/InputGate";
import { ChordReadout } from "../components/ChordReadout";
import { PitchCurve } from "../components/PitchCurve";
import { Tuner } from "../components/Tuner";
import { PageHeader } from "../components/ui/primitives";
import { PageMenu, PageSettingsButton, Widget, WidgetsProvider } from "../widgets/WidgetPage";
import { useAppSetting } from "../settings/appSettings";
import { useEngineState } from "../engine/EngineContext";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { Segmented } from "../components/ui/controls";
import { useEffect, useState } from "react";
import { VoiceCheck } from "./VoiceCheck";
import { StabilityPractice } from "./StabilityPractice";

/** One live widget (also opened alone from the Practice widget gallery, src/widgets/WidgetGalleryPage.tsx). */
export function LiveWidget({ id }: { id: "tuner" | "chord" | "pitch" }) {
  switch (id) {
    case "tuner":
      return (
        <Widget id="tuner" className="practice-tuner">
          <Tuner size="large" />
        </Widget>
      );
    case "chord":
      return (
        <Widget id="chord">
          <ChordReadout />
        </Widget>
      );
    case "pitch":
      return (
        <Widget id="pitch" className="practice-curve">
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
      );
  }
}

export function LiveWidgets() {
  return (
    <>
      <LiveWidget id="tuner" />
      <LiveWidget id="chord" />
      <LiveWidget id="pitch" />
    </>
  );
}

export type LiveTab = "tuner" | "range" | "steady";
const TABS: LiveTab[] = ["tuner", "range", "steady"];

/** Practice › Tuner & range: the live tuner/pitch widgets, and the voice-range finder (formerly Voice check) and Steady stability practice. */
export function LivePage({ tab: initial = "tuner" }: { tab?: LiveTab }) {
  const [tab, setTab] = useState<LiveTab>(initial);
  useEffect(() => setTab(initial), [initial]);
  const liveWidgets = useAppSetting("nav.practiceLiveWidgets");
  const capturing = useEngineState((s) => s.status.capturing);
  // Page keys: [ ] switch tab (listed first in the ? sheet and the Esc dashboard).
  usePageShortcuts("Tuner & range", [{ keys: ["[", "]"], label: "Previous / next view (Tuner, Range, Steady)" }]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "[" && e.key !== "]") || pageKeyBlocked(e)) return;
      e.preventDefault();
      setTab((t) => TABS[(TABS.indexOf(t) + (e.key === "]" ? 1 : TABS.length - 1)) % TABS.length]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // One layout per tab (src/widgets/pageWidgets.ts: tuner, range, steady).
  return (
    <WidgetsProvider key={tab} page={tab}>
      <PageHeader
        eyebrow="Practice"
        title="Tuner & range"
        trailing={
          <div className="pl-row">
            <Segmented<LiveTab> label="View" value={tab} options={[{ value: "tuner", label: "Tuner" }, { value: "range", label: "Range" }, { value: "steady", label: "Steady" }]} onChange={setTab} />
            <PageSettingsButton />
            <PageMenu />
          </div>
        }
      />
      {tab === "tuner" ? (
        <>
          <InputGate needs={{ mic: true }} purpose="see your pitch" />
          <LiveWidgets />
        </>
      ) : (
        <>
          {tab === "range" ? (
            <VoiceCheck />
          ) : (
            <>
              <InputGate needs={{ mic: true }} purpose="practise holding a steady note" action="Start" />
              <StabilityPractice />
            </>
          )}
          {liveWidgets && capturing && <LiveWidgets />}
        </>
      )}
    </WidgetsProvider>
  );
}
