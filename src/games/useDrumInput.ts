// Shared GROOVE drum input (Echo, Beat Lab): configurable keys, threshold-gated acoustic attacks
// from the microphone, and external MIDI drum notes, all reduced to (lane, time) hits.
// On-screen pads stay in each game's UI (they need usePress on their own buttons).

import { pageKeyBlocked } from "../lib/shortcuts";
import { useCallback, useEffect, useRef } from "react";
import { useEnsureInput } from "../components/InputGate";
import { useLive } from "../engine/EngineContext";
import { useFrame } from "../lib/useFrame";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { acceptsAcousticHit, drumLaneForMidi, type DrumLane } from "./grooveLogic";
import { BEAT_KEYBOARD_MAPS, drumLaneForKey } from "./beatEngine";
import { isNoteStart, useMidiEvents } from "../instruments-ui/heldNotes";

/**
 * Start-of-round check for the GROOVE games: acoustic drums (`groove.inputMode`
 * microphone) need input running, so this starts it (no input gating) and
 * resolves false when it could not. Other input modes resolve true at once.
 */
export function useEnsureDrumInput(): () => Promise<boolean> {
  const ensureInput = useEnsureInput();
  return useCallback(async () => getAppSetting("groove.inputMode") !== "microphone" || (await ensureInput()), [ensureInput]);
}

/** `listening()` is read every frame/key so callers can gate on refs without re-rendering. */
export function useDrumInput(listening: () => boolean, onHit: (lane: DrumLane, atMs: number) => void) {
  // Page keys: the drum keys of the chosen keyboard map (handler below), when keyboard input is on.
  const inputMode = useAppSetting("groove.inputMode");
  const map = BEAT_KEYBOARD_MAPS[useAppSetting("groove.keyboardMap")];
  usePageShortcuts(
    "Drums",
    inputMode === "keyboard" && map ? [{ keys: [map.kick.toUpperCase(), map.snare.toUpperCase(), map.hat.toUpperCase()], label: "Kick, snare, hi-hat (Keyboard input)" }] : [],
  );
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
