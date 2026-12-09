// Shared GROOVE drum input (Echo, Beat Lab): configurable keys, threshold-gated acoustic attacks
// from the microphone, and external MIDI drum notes, all reduced to (lane, time) hits.
// On-screen pads stay in each game's UI (they need usePress on their own buttons).

import { pageKeyBlocked } from "../lib/shortcuts";
import { useEffect, useRef } from "react";
import { useLive } from "../engine/EngineContext";
import { useFrame } from "../lib/useFrame";
import { getAppSetting } from "../settings/appSettings";
import { acceptsAcousticHit, drumLaneForMidi, type DrumLane } from "./grooveLogic";
import { drumLaneForKey } from "./beatEngine";
import { isNoteStart, useMidiEvents } from "../instruments-ui/heldNotes";

/** `listening()` is read every frame/key so callers can gate on refs without re-rendering. */
export function useDrumInput(listening: () => boolean, onHit: (lane: DrumLane, atMs: number) => void) {
  const live = useLive();
  const lastOnsetFrame = useRef<number | null>(null);
  const hitRef = useRef(onHit);
  const listeningRef = useRef(listening);
  hitRef.current = onHit;
  listeningRef.current = listening;

  useFrame(() => {
    const input = getAppSetting("groove.inputMode");
    const onset = live.onsets.last();
    if (onset && onset.frame !== lastOnsetFrame.current) {
      lastOnsetFrame.current = onset.frame;
      if (listeningRef.current() && input === "microphone" && acceptsAcousticHit(onset.levelDb, onset.riseDb, getAppSetting("groove.micMinLevelDb"), getAppSetting("groove.micMinRiseDb"))) {
        hitRef.current("kick", performance.now());
      }
    }
  });

  useMidiEvents(
    (event) => {
      if (!isNoteStart(event)) return;
      const lane = drumLaneForMidi(event.note, getAppSetting("groove.midiKickNote"), getAppSetting("groove.midiSnareNote"), getAppSetting("groove.midiHatNote"));
      if (lane) hitRef.current(lane, performance.now());
    },
    () => listeningRef.current() && getAppSetting("groove.inputMode") === "midi",
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (pageKeyBlocked(event, { repeat: true, handled: false })) return;
      if (getAppSetting("groove.inputMode") !== "keyboard" || !listeningRef.current()) return;
      const lane = drumLaneForKey(event.key, getAppSetting("groove.keyboardMap"));
      if (lane) hitRef.current(lane, performance.now());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
