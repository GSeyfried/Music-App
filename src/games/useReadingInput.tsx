import { useEffect, useRef } from "react";
import { isNoteStart, useMidiEvents, usePlayedNotes } from "../instruments-ui/heldNotes";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { isTypingTarget } from "../lib/shortcuts";
import { isInPopover, openPopoverCount } from "../components/ui/Popover";
import type { ReadingInputMode } from "../settings/registry";
import { getAppSetting } from "../settings/appSettings";
import type { ReadingAnswer } from "./readingLogic";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G"] as const;

/** All three reading answer surfaces, backed by the shared live-note module. */
export function useReadingInput(mode: ReadingInputMode, enabled: boolean, onAnswer: (answer: ReadingAnswer) => void): void {
  const callback = useRef(onAnswer);
  callback.current = onAnswer;
  usePageShortcuts("Reading game", [{ keys: [...LETTERS], label: "Answer with the written note letter" }]);

  useMidiEvents(
    (event) => {
      if (isNoteStart(event)) callback.current({ kind: "midi", midi: event.note });
    },
    () => enabled && mode === "midi",
  );

  const microphone = usePlayedNotes(enabled && mode === "microphone" ? "microphone" : null, getAppSetting("pitch.minClarity"));
  const lastMicrophone = useRef<number | null>(null);
  useEffect(() => {
    const note = microphone[0] ?? null;
    if (note !== null && note !== lastMicrophone.current) callback.current({ kind: "midi", midi: note });
    lastMicrophone.current = note;
  }, [microphone]);

  useEffect(() => {
    if (!enabled || mode !== "letters") return;
    const onKey = (event: KeyboardEvent) => {
      // Page keys yield to open popovers (settings, menus) like Theory and the Glider do.
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (isInPopover(event.target) || openPopoverCount() > 0) return;
      const letter = event.key.toUpperCase();
      if (LETTERS.includes(letter as (typeof LETTERS)[number])) callback.current({ kind: "letter", letter });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled, mode]);
}

export function ReadingLetterButtons({ disabled, onAnswer }: { disabled?: boolean; onAnswer: (answer: ReadingAnswer) => void }) {
  return (
    <div className="reading-letter-buttons" role="group" aria-label="Note letters">
      {LETTERS.map((letter) => <button key={letter} type="button" disabled={disabled} onClick={() => onAnswer({ kind: "letter", letter })}>{letter}</button>)}
    </div>
  );
}
