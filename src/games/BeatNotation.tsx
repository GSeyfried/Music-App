import { useEffect, useRef, useState } from "react";
import { loadVexFlow, useRedrawTriggers } from "../notation/vexflow";
import type { RhythmPattern } from "./grooveLogic";
import { inferStepsPerBeat, planBeatNotation } from "./beatNotationPlan";

const KEY = { kick: "f/3", snare: "c/5", hat: "g/5" } as const;

export function BeatNotation({ pattern, bpm, meter = "4/4", stepsPerBeat, label = "Percussion score" }: { pattern: RhythmPattern; bpm: number; meter?: string; stepsPerBeat?: number; label?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const redraw = useRedrawTriggers(host);
  const steps = stepsPerBeat ?? inferStepsPerBeat(pattern);
  const patternKey = pattern.hits.map((hit) => `${hit.beat}:${hit.lane}:${hit.durationBeats ?? ""}:${hit.accent ? 1 : 0}`).join("|");

  useEffect(() => {
    let cancelled = false;
    const el = host.current;
    if (!el) return;
    el.replaceChildren();
    loadVexFlow().then((vf) => {
      if (cancelled || !host.current) return;
      try {
        const { Renderer, Stave, StaveNote, Voice, Formatter, Beam, Tuplet, Articulation, Fraction, Dot } = vf;
        const width = Math.max(460, Math.min(940, host.current.clientWidth || 760));
        const renderer = new Renderer(host.current, Renderer.Backends.SVG);
        renderer.resize(width, 170);
        const context = renderer.getContext();
        const styles = getComputedStyle(host.current);
        const ink = styles.getPropertyValue("--text").trim() || styles.color || "#000";
        const lines = styles.getPropertyValue("--text-dim").trim() || ink;
        context.setFillStyle(ink);
        context.setStrokeStyle(ink);
        const stave = new Stave(16, 35, width - 32);
        stave.setStyle({ fillStyle: ink, strokeStyle: lines });
        stave.addClef("percussion").addTimeSignature(meter.split(" ")[0]).setContext(context).draw();
        const planned = planBeatNotation(pattern, pattern.beats, steps);
        const notes = planned.map((cell) => {
          const note = new StaveNote({
            clef: "percussion",
            keys: cell.rest ? ["b/4"] : cell.lanes.map((lane) => KEY[lane]),
            duration: `${cell.duration}${cell.rest ? "r" : ""}`,
          });
          if (cell.accent && !cell.rest) note.addModifier(new Articulation("a>"), 0);
          if (cell.dots) Dot.buildAndAttach([note], { all: true });
          note.setStyle({ fillStyle: ink, strokeStyle: ink });
          note.setLedgerLineStyle({ fillStyle: lines, strokeStyle: lines });
          return note;
        });
        const tuplets = [] as InstanceType<typeof Tuplet>[];
        if (steps === 3) {
          for (let i = 0; i < notes.length; i += 3) tuplets.push(new Tuplet(notes.slice(i, i + 3), { numNotes: 3, notesOccupied: 2, bracketed: true }));
        }
        const groups = [new Fraction(1, steps === 4 ? 16 : 8)];
        const beams = Beam.generateBeams(notes.filter((note) => !note.isRest()), { groups, beamRests: false });
        const voice = new Voice({ numBeats: pattern.beats, beatValue: 4 }).setStrict(false).addTickables(notes);
        const formatter = new Formatter().joinVoices([voice]);
        formatter.format([voice], width - 115);
        voice.draw(context, stave);
        beams.forEach((beam) => beam.setContext(context).draw());
        tuplets.forEach((tuplet) => tuplet.setContext(context).draw());
        setError(false);
      } catch {
        setError(true);
      }
    }).catch(() => !cancelled && setError(true));
    return () => { cancelled = true; };
  }, [pattern.id, pattern.name, pattern.beats, patternKey, bpm, meter, steps, redraw]);

  return (
    <figure className="beat-notation" aria-label={label}>
      <div className="beat-notation-meta"><strong>{pattern.name}</strong><span>{meter} · ♩ = {bpm}</span><span>Kick · snare · hi-hat</span></div>
      <div ref={host} role="img" aria-label={`${label}: ${pattern.name}, ${meter}, ${bpm} beats per minute`} />
      {error && <figcaption className="inline-warning">Percussion notation could not be drawn.</figcaption>}
    </figure>
  );
}
