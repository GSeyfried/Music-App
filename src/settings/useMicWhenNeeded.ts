// Mic only when needed: tell the engine what the active page (its needs come
// from src/nav/pages.ts) and visible panels need the microphone for (src/engine/micNeeds.ts). Recording,
// monitoring, calibration and Practice takes are held by the engine itself.

import { useEffect, useMemo } from "react";
import { useEngineClient, useEngineStore } from "../engine/EngineContext";
import { createMicNeedsSync, holdMsFromSeconds, micReasons } from "../engine/micNeeds";
import { useAppSetting } from "./appSettings";

/** `tab`: the active tab; `pageNeedsMic`: the active page's `mic` need; `pageReason`: its `micReason`. */
export function useMicWhenNeeded(tab: string, pageNeedsMic: boolean, pageReason?: "practice" | "game") {
  const micMode = useAppSetting("audio.micMode");
  const holdSeconds = useAppSetting("audio.micIdleCloseSeconds");
  const livePitchPanel = useAppSetting("view.livePitchPanel");
  const pitchReactive = useAppSetting("theme.pitchReactive");
  const client = useEngineClient();
  const store = useEngineStore();
  const sync = useMemo(
    () =>
      createMicNeedsSync(
        async (needs) => store.applyStatus(await client.setInputNeeds(needs)),
        // An older engine without the command keeps the mic open while audio runs: nothing to do.
        () => {},
      ),
    [client, store],
  );
  const reasons = micReasons({ micMode, tab, pageNeedsMic, pageReason, livePitchPanel, pitchReactive }).join(",");
  const holdMs = holdMsFromSeconds(holdSeconds);
  useEffect(() => {
    if (client.kind === "unavailable") return;
    void sync.update({ reasons: reasons ? (reasons.split(",") as ReturnType<typeof micReasons>) : [], holdMs });
  }, [client.kind, sync, reasons, holdMs]);
}
