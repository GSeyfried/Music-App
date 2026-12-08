import { useEffect, useRef, useState } from "react";
import type { TheoryClef } from "../settings/registry";
import { loadVexFlow, useRedrawTriggers } from "../notation/vexflow";

const NAMES = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "ab", "a", "bb", "b"];

function vexKey(midi: number) {
  const note = NAMES[((midi % 12) + 12) % 12];
  return { key: `${note[0]}/${Math.floor(midi / 12) - 1}`, accidental: note.slice(1) };
}
export function TheoryStaff({ midis, simultaneous = false, clef = "grand", label = "Theory notation" }: { midis: number[]; simultaneous?: boolean; clef?: TheoryClef; label?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const redraw = useRedrawTriggers(host);
  useEffect(() => {
    let cancelled = false;
    const el = host.current;
    if (!el) return;
    el.replaceChildren();
    loadVexFlow()
      .then((vf) => {
        if (cancelled || !host.current) return;
        const { Renderer, Stave, StaveConnector, StaveNote, Voice, Formatter, Accidental } = vf;
        const width = Math.max(520, Math.min(820, host.current.clientWidth || 720));
        const grand = clef === "grand";
        const height = grand ? 250 : 150;
        const renderer = new Renderer(host.current, Renderer.Backends.SVG);
        renderer.resize(width, height);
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
        if (clef !== "bass") treble.addClef("treble").setContext(context).draw();
        if (clef !== "treble") bass.addClef("bass").setContext(context).draw();
        if (grand) {
          new StaveConnector(treble, bass).setType("brace").setContext(context).draw();
          new StaveConnector(treble, bass).setType("singleLeft").setContext(context).draw();
          new StaveConnector(treble, bass).setType("singleRight").setContext(context).draw();
        }
        if (!midis.length) return;
        const chosenClef = clef === "bass" || (clef === "grand" && midis.reduce((a, b) => a + b, 0) / midis.length < 60) ? "bass" : "treble";
        const stave = chosenClef === "bass" ? bass : treble;
        const groups = simultaneous ? [midis] : midis.map((midi) => [midi]);
        const notes = groups.map((group) => {
          const keys = group.map(vexKey);
          const note = new StaveNote({ clef: chosenClef, keys: keys.map((item) => item.key), duration: simultaneous ? "w" : "q" });
          keys.forEach((item, index) => item.accidental && note.addModifier(new Accidental(item.accidental), index));
          note.setStyle({ fillStyle: ink, strokeStyle: ink });
          note.setLedgerLineStyle({ fillStyle: lines, strokeStyle: lines });
          return note;
        });
        const voice = new Voice({ numBeats: Math.max(4, notes.length), beatValue: 4 }).setStrict(false).addTickables(notes);
        new Formatter().joinVoices([voice]).format([voice], width - 130);
        voice.draw(context, stave);
        setError(false);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [midis.join(","), simultaneous, clef, redraw]);
  return <div className="theory-staff" ref={host} role="img" aria-label={label}>{error ? <p className="hint">Notation could not be drawn.</p> : null}</div>;
}
