// Note/chord answers arriving from MIDI or the microphone, shared by Theory exercises.
import { useRef } from "react";
import { useLive } from "../engine/EngineContext";
import type { ChordEvent } from "../engine/protocol";
import { useFrame } from "../lib/useFrame";

export function useMidiAnswer(onNote: (midi: number) => void) {
  const live = useLive();
  const seen = useRef(live.midiTotal);
  const callback = useRef(onNote);
  callback.current = onNote;
  useFrame(() => {
    const fresh = live.midiTotal - seen.current;
    if (fresh <= 0) return;
    const count = Math.min(fresh, live.midi.length);
    for (let i = live.midi.length - count; i < live.midi.length; i++) {
      const event = live.midi.at(i) as { kind?: string; note?: number; velocity?: number } | undefined;
      if (event?.kind === "noteOn" && (event.velocity ?? 1) > 0 && event.note !== undefined) callback.current(event.note);
    }
    seen.current = live.midiTotal;
  });
}

export function useMicrophoneAnswer(enabled: boolean, onNote: (midi: number) => void, onChord: (chord: ChordEvent) => void) {
  const live = useLive();
  const noteCallback = useRef(onNote);
  const chordCallback = useRef(onChord);
  const lastNote = useRef<number | null>(null);
  const chordAt = useRef(live.chordAt);
  noteCallback.current = onNote;
  chordCallback.current = onChord;
  useFrame((now) => {
    if (!enabled) {
      lastNote.current = null;
      chordAt.current = live.chordAt;
      return;
    }
    if (live.chord && live.chordAt > chordAt.current) {
      chordAt.current = live.chordAt;
      chordCallback.current(live.chord);
    }
    const frame = live.lastPitch;
    if (!frame || now - live.pitchAt > 180 || frame.midi === null || frame.clarity < 0.7) {
      lastNote.current = null;
      return;
    }
    const midi = Math.round(frame.midi);
    if (midi !== lastNote.current) {
      lastNote.current = midi;
      noteCallback.current(midi);
    }
  });
}
