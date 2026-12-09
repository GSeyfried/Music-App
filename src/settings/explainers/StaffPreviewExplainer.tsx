// E10 staff preview: a fixed sung phrase engraved with the shared Staff
// (notation/Staff.tsx over notation/stave.ts) at the edited value. For the
// clean-up settings (shortest note, shortest rest, grid), the phrase's sung
// pitch trace is drawn above the staff, so a short blip merging into a note
// and a short breath closing (or becoming a rest) can be seen. Static: no clock.

import { useMemo } from "react";
import { Staff, type StaffOverrides } from "../../notation/Staff";
import type { QuantizeOptions, TimedNote } from "../../notation/quantize";
import type { ExplainerProps } from "./shell";
import "./explainers-more.css";

const BPM = 90;
const BEAT = 60 / BPM;

/**
 * A sung two-bar phrase with real-singing faults: slightly early/late starts,
 * a 100 ms pitch blip between two notes, a 90 ms breath and a held note (pure; tested).
 */
export function demoPhrase(): TimedNote[] {
  const n = (beat: number, beats: number, midi: number, jitter = 0): TimedNote => ({ start: beat * BEAT + jitter, duration: beats * BEAT, midi });
  return [
    n(0, 1, 67, 0.02),
    n(1, 0.5, 69, -0.03),
    n(1.5, 0.5 - 0.1 / BEAT, 71),
    { start: 2 * BEAT - 0.1, duration: 0.1, midi: 70 }, // blip while sliding
    n(2, 1, 72),
    n(3, 1 - 0.09 / BEAT, 71), // a short breath after it
    n(4, 1.5, 69, 0.03),
    n(5.5, 0.5, 67),
    n(6, 2, 67, -0.02),
  ].map((x, i) => ({ ...x, source: i }));
}

/** Overrides and grid for the edited setting (pure; tested). */
export function staffPreviewFor({ settingId, value, read }: Pick<ExplainerProps, "settingId" | "value" | "read">): { overrides: StaffOverrides; options: QuantizeOptions; showTrace: boolean } {
  const v = (id: Parameters<typeof read>[0]) => (settingId === id ? value : read(id)) as never;
  return {
    overrides: {
      scale: v("notation.scale"),
      colorNotes: v("notation.colorNotes"),
      meter: v("notation.meter"),
      keySignature: v("notation.keySignature"),
      clef: v("notation.clef"),
      minNote: v("notation.minNote"),
      minRest: v("notation.minRest"),
    },
    options: { bpm: BPM, beatsPerBar: 4, beatUnit: 4, subdivision: v("notation.gridSubdivision"), gridKnown: true },
    showTrace: ["notation.minNote", "notation.minRest", "notation.gridSubdivision"].includes(settingId),
  };
}

function Trace({ notes }: { notes: TimedNote[] }) {
  const W = 300;
  const H = 40;
  const end = Math.max(...notes.map((n) => n.start + n.duration));
  const lo = Math.min(...notes.map((n) => n.midi)) - 1;
  const hi = Math.max(...notes.map((n) => n.midi)) + 1;
  const x = (t: number) => (t / end) * W;
  const y = (m: number) => H - ((m - lo) / (hi - lo)) * H;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="explainer-staff-trace" role="img" aria-label="The sung phrase as a pitch trace">
      {notes.map((n, i) => (
        <rect key={i} className="explainer-staff-trace-note" x={x(n.start)} width={Math.max(1, x(n.start + n.duration) - x(n.start))} y={y(n.midi) - 3} height={6} rx={2} />
      ))}
    </svg>
  );
}

export default function StaffPreviewExplainer(props: ExplainerProps) {
  const notes = useMemo(demoPhrase, []);
  const { overrides, options, showTrace } = staffPreviewFor(props);
  return (
    <div className="explainer-staff">
      {showTrace && <Trace notes={notes} />}
      <Staff notes={notes} options={options} overrides={overrides} label="The demo phrase on the staff" />
      <p className="explainer-caption">
        {showTrace
          ? "Above: what was sung (a 100 ms blip while sliding up, a 90 ms breath). Below: how it is written with this setting."
          : "The same sung phrase, engraved with this setting."}
      </p>
    </div>
  );
}
