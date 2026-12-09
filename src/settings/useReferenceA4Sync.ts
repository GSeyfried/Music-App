// One concert pitch for the whole app: `tuning.referenceA4` drives the
// engine's pitch tracker (`tracker.tuning`), its chord reader
// (`chords.detector.tuningA4Hz`) and, read directly, the preview piano
// (src/audio/instruments.ts). Mounted once in App.

import { useEffect } from "react";
import { useEngineActions, useEngineClient, useEngineState } from "../engine/EngineContext";
import type { AnalysisConfig } from "../engine/protocol";
import { useAppSetting } from "./appSettings";

/** The analysis-config patch that applies `a4`, or null when `config` already uses it. */
export function referenceA4Patch(config: AnalysisConfig, a4: number): AnalysisConfig | null {
  const tracker = config.tracker?.tuning ?? 440;
  const chords = config.chords?.detector?.tuningA4Hz ?? 440;
  if (tracker === a4 && chords === a4) return null;
  return { tracker: { tuning: a4 }, chords: { detector: { tuningA4Hz: a4 } } };
}

export function useReferenceA4Sync(): void {
  const a4 = useAppSetting("tuning.referenceA4");
  const client = useEngineClient();
  const config = useEngineState((s) => s.analysisConfig);
  const { setAnalysisConfig } = useEngineActions();
  const patch = referenceA4Patch(config, a4);
  useEffect(() => {
    if (client.kind === "unavailable" || !patch) return;
    void setAnalysisConfig(patch);
    // `patch` is derived from a4 and the config; it is null once applied.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, a4, patch === null]);
}
