// Pitch analysis runs only while something uses it: the active page (its
// `analysis` need in src/nav/pages.ts; App.tsx passes it), the Studio
// live pitch panel (view.livePitchPanel) or pitch-reactive colors
// (theme.pitchReactive). Otherwise it is switched off to save CPU.
// The Settings sheet's manual "Pitch analysis" toggle is overridden by this
// rule the next time one of these inputs changes.

import { useEffect } from "react";
import { useEngineActions, useEngineState } from "../engine/EngineContext";
import { useAppSetting } from "./appSettings";

export function analysisNeeded(pageNeedsAnalysis: boolean, livePitchPanel: boolean, pitchReactive: boolean): boolean {
  return pageNeedsAnalysis || livePitchPanel || pitchReactive;
}

/** `pageNeedsAnalysis`: the active page's `analysis` need. */
export function useAnalysisWhenNeeded(pageNeedsAnalysis: boolean) {
  const livePitch = useAppSetting("view.livePitchPanel");
  const reactive = useAppSetting("theme.pitchReactive");
  const capturing = useEngineState((s) => s.status.capturing);
  const enabled = useEngineState((s) => s.analysisConfig.enabled ?? true);
  const { setAnalysisConfig } = useEngineActions();
  const need = analysisNeeded(pageNeedsAnalysis, livePitch, reactive);
  useEffect(() => {
    if (capturing && enabled !== need) void setAnalysisConfig({ enabled: need });
    // Only react to the inputs changing, not to manual toggles in Settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturing, need]);
}
