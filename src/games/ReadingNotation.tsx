import { useEffect, useRef, useState, type CSSProperties } from "react";
import { vexKeyOf, type SpelledPitch } from "../music/spelling";
import { drawStave, readInk, svgContext } from "../notation/stave";
import { loadVexFlow, useRedrawTriggers } from "../notation/vexflow";
import { readingNoteName, type ReadingNote, type WaveNote } from "./readingLogic";

const writtenPitch = (note: ReadingNote): SpelledPitch => ({
  letter: note.letter as SpelledPitch["letter"],
  alter: note.accidental === "#" ? 1 : note.accidental === "b" ? -1 : 0,
  octave: note.octave,
});

/** A reading-game view over the one shared VexFlow stave builder. */
export function ReadingNotation({
  notes,
  wave = false,
  label,
  selectedId = null,
  onSelect,
}: {
  notes: readonly (ReadingNote | WaveNote)[];
  wave?: boolean;
  label: string;
  selectedId?: number | null;
  onSelect?: (id: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const redraw = useRedrawTriggers(host);
  const noteKey = notes.map((note) => `${note.id}:${note.midi}:${note.accidental}:${"x" in note ? note.x.toFixed(3) : ""}`).join("|");

  useEffect(() => {
    let cancelled = false;
    const el = host.current;
    if (!el) return;
    loadVexFlow().then((vf) => {
      if (cancelled || !host.current) return;
      try {
        const width = Math.max(420, Math.min(920, host.current.clientWidth || 720));
        const height = 170;
        const { ink, lines } = readInk(host.current);
        const context = svgContext(vf, host.current, { width, height, ink });
        const clef = notes[0]?.clef ?? "treble";
        const stave = drawStave(vf, context, { x: 18, y: 30, width: width - 36 }, { clef }, { ink, lines });
        const left = stave.getNoteStartX() + 12;
        const usable = Math.max(80, stave.getX() + stave.getWidth() - left - 20);
        for (const source of notes) {
          if (source.clef !== clef) continue;
          const horizontal = "x" in source ? source.x : 0.5;
          if (horizontal < 0 || horizontal > 1.08) continue;
          const key = vexKeyOf(writtenPitch(source));
          const note = new vf.StaveNote({ clef, keys: [key.key], duration: "q" });
          if (key.accidental) note.addModifier(new vf.Accidental(key.accidental), 0);
          note.setStyle({ fillStyle: ink, strokeStyle: ink });
          note.setLedgerLineStyle({ fillStyle: lines, strokeStyle: lines });
          note.setStave(stave).setContext(context);
          const tick = new vf.TickContext().addTickable(note);
          tick.preFormat().setX(left + horizontal * usable);
          note.setTickContext(tick);
          note.draw();
        }
        setError(false);
      } catch {
        setError(true);
      }
    }).catch(() => !cancelled && setError(true));
    return () => { cancelled = true; };
  }, [noteKey, redraw, wave]);

  return (
    <figure className={wave ? "reading-staff reading-staff-wave" : "reading-staff"} aria-label={label}>
      <div ref={host} role="img" aria-label={label} />
      {wave && <span className="reading-miss-line" aria-hidden="true" />}
      {onSelect && notes.map((note) => (
        <button
          key={note.id}
          type="button"
          className={`reading-note-target${note.id === selectedId ? " is-selected" : ""}`}
          style={{ "--reading-left": `${12 + ("x" in note ? note.x : 0.5) * 82}%` } as CSSProperties}
          aria-label={`Aim at ${readingNoteName(note, true)}`}
          aria-pressed={note.id === selectedId}
          onClick={(event) => { event.stopPropagation(); onSelect(note.id); }}
        />
      ))}
      {error && <figcaption className="inline-warning">Notation could not be drawn.</figcaption>}
    </figure>
  );
}
