import { useEffect, useRef, useState } from "react";
import type { TheoryClef } from "../settings/registry";
import { loadVexFlow } from "../notation/vexflow";

const NAMES = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "ab", "a", "bb", "b"];

function vexKey(midi: number) {
  const note = NAMES[((midi % 12) + 12) % 12];
  return { key: `${note[0]}/${Math.floor(midi / 12) - 1}`, accidental: note.slice(1) };
}
export interface WrittenStaffNote {
  vexKey: string;
  vexAccidental: string;
}

export function TheoryStaff({ midis, writtenNotes, simultaneous = false, clef = "grand", label = "Theory notation" }: { midis: number[]; writtenNotes?: readonly WrittenStaffNote[]; simultaneous?: boolean; clef?: TheoryClef; label?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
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
        const treble = new Stave(18, 18, width - 36);
        const bass = new Stave(18, grand ? 126 : 18, width - 36);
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
        const rendered = writtenNotes?.length === midis.length
          ? writtenNotes.map((note) => ({ key: note.vexKey, accidental: note.vexAccidental }))
          : midis.map(vexKey);
        const groups = simultaneous ? [rendered] : rendered.map((note) => [note]);
        const notes = groups.map((keys) => {
          const note = new StaveNote({ clef: chosenClef, keys: keys.map((item) => item.key), duration: simultaneous ? "w" : "q" });
          keys.forEach((item, index) => item.accidental && note.addModifier(new Accidental(item.accidental), index));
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
  }, [midis.join(","), writtenNotes?.map((note) => `${note.vexKey}${note.vexAccidental}`).join(","), simultaneous, clef]);
  return <div className="theory-staff" ref={host} role="img" aria-label={label}>{error ? <p className="hint">Notation could not be drawn.</p> : null}</div>;
}
