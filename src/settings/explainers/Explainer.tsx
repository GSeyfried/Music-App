// Picks the explainer visual for a setting and wraps it in the shared frame.
// Lazy-loaded by the setting details popover, so settings pages don't pay
// for it until a popover opens.

import { settingById, type SettingDef } from "../registry";
import { SettingControl } from "../SettingControl";
import type { ExplainerId } from "../details/detailsMeta";
import BeatGridExplainer from "./BeatGridExplainer";
import ColorPreviewExplainer from "./ColorPreviewExplainer";
import MetronomeExplainer from "./MetronomeExplainer";
import PaceStripExplainer from "./PaceStripExplainer";
import StaffPreviewExplainer from "./StaffPreviewExplainer";
import CentsMeterExplainer from "./CentsMeterExplainer";
import GlideContourExplainer from "./GlideContourExplainer";
import HoldRingExplainer from "./HoldRingExplainer";
import KeyboardRangeExplainer from "./KeyboardRangeExplainer";
import LevelGateExplainer from "./LevelGateExplainer";
import PitchTraceExplainer from "./PitchTraceExplainer";
import { ExplainerFrame, type ExplainerProps } from "./shell";

const VISUALS: Record<ExplainerId, { title: string; pitch: boolean; Component: (p: ExplainerProps) => JSX.Element }> = {
  centsMeter: { title: "Cents tolerance", pitch: true, Component: CentsMeterExplainer },
  pitchTrace: { title: "Pitch trace", pitch: true, Component: PitchTraceExplainer },
  holdRing: { title: "Hold timer", pitch: true, Component: HoldRingExplainer },
  levelGate: { title: "Level and threshold", pitch: false, Component: LevelGateExplainer },
  keyboardRange: { title: "Range on the keyboard", pitch: false, Component: KeyboardRangeExplainer },
  beatGrid: { title: "Timing window", pitch: false, Component: BeatGridExplainer },
  glideContour: { title: "Glide curve and residual", pitch: true, Component: GlideContourExplainer },
  metronome: { title: "Pulse and click", pitch: false, Component: MetronomeExplainer },
  colorPreview: { title: "Note colours", pitch: false, Component: ColorPreviewExplainer },
  staffPreview: { title: "On the staff", pitch: false, Component: StaffPreviewExplainer },
  paceStrip: { title: "Tempo and spacing", pitch: false, Component: PaceStripExplainer },
};

const DEMO_VOICE_IDS = ["explainers.voice.vibratoCents", "explainers.voice.vibratoHz", "explainers.voice.driftCents", "explainers.voice.jitterCents", "explainers.voice.settleMs"] as const;

/** The demo voice's own wobble, collapsed under the picture. */
function DemoVoiceControls({ editing }: { editing: string }) {
  if ((DEMO_VOICE_IDS as readonly string[]).includes(editing)) return null;
  return (
    <details className="explainer-demo">
      <summary>Demo signal</summary>
      {DEMO_VOICE_IDS.map((id) => {
        const def = settingById(id);
        return def ? <SettingControl key={id} def={def as SettingDef} details={false} /> : null;
      })}
    </details>
  );
}

export default function Explainer({ explainer, ...props }: ExplainerProps & { explainer: ExplainerId }) {
  const v = VISUALS[explainer];
  const { Component } = v;
  return (
    <ExplainerFrame title={v.title} pitch={v.pitch} demoControls={<DemoVoiceControls editing={props.settingId} />}>
      <Component {...props} />
    </ExplainerFrame>
  );
}
