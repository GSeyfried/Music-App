import { useEffect, useRef, useState } from "react";
import type { TheoryClef } from "../settings/registry";
import { loadVexFlow, useRedrawTriggers } from "../notation/vexflow";
import { formatPitch, midiOf, spellMidi, vexKeyOf, type SpelledPitch } from "../music/spelling";

/** Staff position comes from the letter and octave; the accidental is drawn separately (F♭4 sits on F4). */
function vexKey(p: SpelledPitch) {
  const { accidental } = vexKeyOf(p);
  return { key: `${p.letter.toLowerCase()}/${p.octave}`, accidental };
}

/**
 * Draws written pitches. Pass `pitches` to keep an exact spelling (F♭ vs E); plain `midis`
 * use the app's common context-free spelling.
 */
export function TheoryStaff({ midis, pitches, simultaneous = false, clef = "grand", label = "Theory notation", compact = false }: { midis?: number[]; pitches?: SpelledPitch[]; simultaneous?: boolean; clef?: TheoryClef; label?: string; compact?: boolean }) {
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
        const { Renderer, Stave, StaveConnector, StaveNote, Voice, Formatter, Accidental } = vf;
        const width = compact ? Math.max(150, Math.min(260, host.current.clientWidth || 200)) : Math.max(520, Math.min(820, host.current.clientWidth || 720));
        // Compact staffs (answer choices) show one clef picked by register.
        const grand = clef === "grand" && !compact;
        const height = grand ? 250 : 150;
        const renderer = new Renderer(host.current, Renderer.Backends.SVG);
        renderer.resize(width, height);
        host.current.style.minHeight = `${height + 2}px`;
        const context = renderer.getContext();
        const styles = getComputedStyle(host.current);
        const ink = styles.getPropertyValue("--text").trim() || styles.color || "#000";
        const lines = styles.getPropertyValue("--text-dim").trim() || ink;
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
  }, [writtenKey, simultaneous, clef, compact, redraw]);
  return <div className={compact ? "theory-staff theory-staff-compact" : "theory-staff"} ref={host} role="img" aria-label={label}>{error ? <p className="hint">Notation could not be drawn.</p> : null}</div>;
}
