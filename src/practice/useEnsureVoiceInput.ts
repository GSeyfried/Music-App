// useEnsureInput (components/InputGate.tsx) plus pitch analysis: Practice
// takes need both ("start audio input (with analysis enabled)"). The page's
// needs already ask for analysis; this covers the moment between input
// starting and the analysis sync catching up.

import { useCallback } from "react";
import { useEnsureInput } from "../components/InputGate";
import { useEngineActions, useEngineStore } from "../engine/EngineContext";

export function useEnsureVoiceInput(): () => Promise<boolean> {
  const ensureInput = useEnsureInput();
  const store = useEngineStore();
  const actions = useEngineActions();
  return useCallback(async () => {
    if (!(await ensureInput())) return false;
    const s = store.getSnapshot();
    if (!s.status.analysis) await actions.setAnalysisConfig({ enabled: true });
    return store.getSnapshot().status.capturing;
  }, [ensureInput, store, actions]);
}
