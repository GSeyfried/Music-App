// Note/chord answers arriving from MIDI or the microphone, shared by Theory exercises.
import { useRef } from "react";
import { useLive } from "../engine/EngineContext";
import type { ChordEvent } from "../engine/protocol";
import { useFrame } from "../lib/useFrame";
import { freshPitch, isNoteStart, useMidiEvents } from "../instruments-ui/heldNotes";
import { resolveAppSetting } from "../settings/appSettings";

export function useMidiAnswer(onNote: (midi: number) => void) {
  useMidiEvents((event) => {
    if (isNoteStart(event)) onNote(event.note);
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
    const frame = freshPitch(live.lastPitch, live.pitchAt, now);
    if (!frame || frame.midi === null || frame.clarity < resolveAppSetting("practice.theory.micMinClarity")) {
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
