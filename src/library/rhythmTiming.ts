import { attemptPattern, type BeatType } from "../games/beatLabLogic";
import type { RhythmPattern } from "../games/grooveLogic";

export interface RhythmPlaybackPlan {
  pattern: RhythmPattern;
  bpm: number;
  repeats: number;
  stepMs: number;
  durationMs: number;
}

/** Number of written bars in a Beat Lab entry (clave patterns use “×2”). */
export function writtenBars(meter: string): number {
  const match = meter.match(/×\s*(\d+)/u);
  return Math.max(1, match ? Number(match[1]) : 1);
}

/** Pure schedule shared by the Library button and its timing tests. */
export function rhythmPlaybackPlan(beat: BeatType, entryBpm: number | undefined, fallbackBpm: number, targetBars: number): RhythmPlaybackPlan {
  const bpm = entryBpm && entryBpm > 0 ? entryBpm : fallbackBpm;
  const repeats = Math.max(1, Math.ceil(Math.max(1, targetBars) / writtenBars(beat.meter)));
  const pattern = attemptPattern(beat, repeats);
  const stepMs = 60_000 / bpm / beat.stepsPerBeat;
  return { pattern, bpm, repeats, stepMs, durationMs: pattern.beats * 60_000 / bpm };
}
