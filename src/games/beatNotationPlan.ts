import type { DrumLane, RhythmPattern } from "./grooveLogic";

export interface BeatNotationCell {
  beat: number;
  duration: "h" | "q" | "8" | "16";
  dots: number;
  lanes: DrumLane[];
  rest: boolean;
  accent: boolean;
  tuplet: boolean;
}

/**
 * Convert the shared onset model into a complete written bar. Empty grid
 * positions become rests, while simultaneous kit hits become one chord.
 */
export function planBeatNotation(pattern: RhythmPattern, beats: number, stepsPerBeat: number): BeatNotationCell[] {
  const unit = 1 / stepsPerBeat;
  const cells: BeatNotationCell[] = [];
  for (let step = 0; step < Math.round(beats * stepsPerBeat); step++) {
    const beat = step * unit;
    const hits = pattern.hits.filter((hit) => Math.abs(hit.beat - beat) < 1e-6);
    const writtenBeats = hits.length ? Math.min(...hits.map((hit) => hit.durationBeats ?? unit)) : unit;
    const written = durationFor(writtenBeats, unit, stepsPerBeat);
    cells.push({
      beat,
      duration: written.duration,
      dots: written.dots,
      lanes: [...new Set(hits.map((hit) => hit.lane))],
      rest: hits.length === 0,
      accent: hits.some((hit) => hit.accent),
      tuplet: stepsPerBeat === 3,
    });
    step += written.span - 1;
  }
  return cells;
}

function durationFor(beats: number, unit: number, stepsPerBeat: number): { duration: BeatNotationCell["duration"]; dots: number; span: number } {
  if (stepsPerBeat !== 3) {
    if (Math.abs(beats - 2) < 1e-6) return { duration: "h", dots: 0, span: Math.round(2 / unit) };
    if (Math.abs(beats - 1) < 1e-6) return { duration: "q", dots: 0, span: Math.round(1 / unit) };
    if (Math.abs(beats - 0.75) < 1e-6) return { duration: "8", dots: 1, span: Math.round(0.75 / unit) };
    if (Math.abs(beats - 0.5) < 1e-6) return { duration: "8", dots: 0, span: Math.round(0.5 / unit) };
  }
  return { duration: stepsPerBeat === 1 ? "q" : stepsPerBeat === 2 || stepsPerBeat === 3 ? "8" : "16", dots: 0, span: 1 };
}

/** Smallest exact grid that covers a generated phrase, capped at sixteenths. */
export function inferStepsPerBeat(pattern: RhythmPattern): number {
  if (pattern.hits.some((hit) => Math.abs(hit.beat * 3 - Math.round(hit.beat * 3)) < 1e-6 && Math.abs(hit.beat * 4 - Math.round(hit.beat * 4)) > 1e-6)) return 3;
  if (pattern.hits.some((hit) => Math.abs(hit.beat * 4 - Math.round(hit.beat * 4)) < 1e-6 && Math.abs(hit.beat * 2 - Math.round(hit.beat * 2)) > 1e-6)) return 4;
  if (pattern.hits.some((hit) => Math.abs(hit.beat * 2 - Math.round(hit.beat * 2)) < 1e-6 && !Number.isInteger(hit.beat))) return 2;
  return 1;
}
