import { useEffect, useRef, useState } from "react";
import type { TheoryClef, TheoryContrast, TheoryPanelSize } from "../settings/registry";
import { getAppSetting } from "../settings/appSettings";
import { noteColor } from "../settings/noteColors";
import { loadVexFlow, useRedrawTriggers } from "../notation/vexflow";
import { formatName, formatPitch, midiOf, spellMidi, vexKeyOf, type SpelledPitch } from "../music/spelling";

const SCALE: Record<TheoryPanelSize, number> = { small: 0.8, medium: 1, large: 1.3 };

/** Staff position comes from the letter and octave; the accidental is drawn separately (F♭4 sits on F4). */
function vexKey(p: SpelledPitch) {
  const { accidental } = vexKeyOf(p);
  return { key: `${p.letter.toLowerCase()}/${p.octave}`, accidental };
}

/**
 * Draws written pitches. Pass `pitches` to keep an exact spelling (F♭ vs E); plain `midis`
 * use the app's common context-free spelling.
 */
export function TheoryStaff({
  midis,
  pitches,
  simultaneous = false,
  clef = "grand",
  label = "Theory notation",
  compact = false,
  size = "medium",
  contrast = "normal",
  noteColors = false,
  names = false,
}: {
  midis?: number[];
  pitches?: SpelledPitch[];
  simultaneous?: boolean;
  clef?: TheoryClef;
  label?: string;
  compact?: boolean;
  /** Drawing scale (Theory › Staff panel settings). */
  size?: TheoryPanelSize;
  /** High: staff and ledger lines as dark as the notes. */
  contrast?: TheoryContrast;
  /** Colour note heads with the note colour map. */
  noteColors?: boolean;
  /** Print each note's name under it. */
  names?: boolean;
}) {
  const written = pitches ?? (midis ?? []).map((midi) => spellMidi(midi));
  const writtenKey = written.map(formatPitch).join(",");
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const redraw = useRedrawTriggers(host);
  useEffect(() => {
    let cancelled = false;
    const el = host.current;
    if (!el) return;
    // Hold the current height while redrawing so the page never jumps.
    if (el.offsetHeight) el.style.minHeight = `${el.offsetHeight}px`;
    el.replaceChildren();
    loadVexFlow()
      .then((vf) => {
        if (cancelled || !host.current) return;
        const { Renderer, Stave, StaveConnector, StaveNote, Voice, Formatter, Accidental, Annotation } = vf;
        const scale = SCALE[size] ?? 1;
        const room = (host.current.clientWidth || (compact ? 200 : 720)) / scale;
        const width = compact ? Math.max(150, Math.min(260, room)) : Math.max(420, Math.min(820, room));
        // Compact staffs (answer choices) show one clef picked by register.
        const grand = clef === "grand" && !compact;
        const height = (grand ? 250 : 150) + (names ? 24 : 0);
        const renderer = new Renderer(host.current, Renderer.Backends.SVG);
        renderer.resize(width * scale, height * scale);
        host.current.style.minHeight = `${height * scale + 2}px`;
        const context = renderer.getContext();
        context.scale(scale, scale);
        const styles = getComputedStyle(host.current);
        const ink = styles.getPropertyValue("--text").trim() || styles.color || "#000";
        const lines = contrast === "high" ? ink : styles.getPropertyValue("--text-dim").trim() || ink;
        const colors = noteColors ? getAppSetting("notes.colorMap") : null;
        context.setFillStyle(ink);
        context.setStrokeStyle(ink);
        const treble = new Stave(18, 18, width - 36);
        const bass = new Stave(18, grand ? 126 : 18, width - 36);
        treble.setStyle({ fillStyle: ink, strokeStyle: lines });
        bass.setStyle({ fillStyle: ink, strokeStyle: lines });
        const compactClef = compact && written.length ? (clef === "bass" || (clef !== "treble" && written.map(midiOf).reduce((a, b) => a + b, 0) / written.length < 60) ? "bass" : "treble") : null;
        if (compactClef ? compactClef === "treble" : clef !== "bass") treble.addClef("treble").setContext(context).draw();
        if (compactClef ? compactClef === "bass" : clef !== "treble") bass.addClef("bass").setContext(context).draw();
        if (grand) {
          new StaveConnector(treble, bass).setType("brace").setContext(context).draw();
          new StaveConnector(treble, bass).setType("singleLeft").setContext(context).draw();
          new StaveConnector(treble, bass).setType("singleRight").setContext(context).draw();
        }
        if (!written.length) return;
        const sounding = written.map(midiOf);
        const chosenClef = clef === "bass" || ((clef === "grand" || compact) && clef !== "treble" && sounding.reduce((a, b) => a + b, 0) / sounding.length < 60) ? "bass" : "treble";
        const stave = chosenClef === "bass" ? bass : treble;
        const groups = simultaneous ? [written] : written.map((pitch) => [pitch]);
        const notes = groups.map((group) => {
          const keys = group.map(vexKey);
          const note = new StaveNote({ clef: chosenClef, keys: keys.map((item) => item.key), duration: simultaneous ? "w" : "q" });
          keys.forEach((item, index) => item.accidental && note.addModifier(new Accidental(item.accidental), index));
          note.setStyle({ fillStyle: ink, strokeStyle: ink });
          if (colors) group.forEach((pitch, index) => {
            const color = noteColor(colors, midiOf(pitch));
            note.setKeyStyle(index, { fillStyle: color, strokeStyle: color });
          });
          if (names) {
            const text = [...group].sort((a, b) => midiOf(b) - midiOf(a)).map(formatName).join("\n");
            note.addModifier(new Annotation(text.split("\n").reverse().join(" ")).setVerticalJustification(Annotation.VerticalJustify.BOTTOM), 0);
          }
          note.setLedgerLineStyle({ fillStyle: lines, strokeStyle: lines });
          return note;
        });
        const voice = new Voice({ numBeats: Math.max(4, notes.length), beatValue: 4 }).setStrict(false).addTickables(notes);
        new Formatter().joinVoices([voice]).format([voice], compact ? width - 90 : width - 130);
        voice.draw(context, stave);
        setError(false);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [writtenKey, simultaneous, clef, compact, redraw, size, contrast, noteColors, names]);
  return <div className={compact ? "theory-staff theory-staff-compact" : "theory-staff"} ref={host} role="img" aria-label={label}>{error ? <p className="hint">Notation could not be drawn.</p> : null}</div>;
}
