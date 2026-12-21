// Collects planned notes in beats and turns them into the LearnSong the shared
// player reads (the same representation Play along: Practice generates), so
// Fundamentals has no playback engine of its own.

import { fitToKeyboard, type Hand, type LearnSong, type SongChord, type SongMeasure } from "../song";
import { groupOffsets, meterDefinition, type FundamentalsMeter } from "./meter";

export interface PlannedNote {
  midi: number;
  beat: number;
  duration: number;
  hand: Hand;
  velocity?: number;
  label?: string;
}

/** Fraction of a note's written length that sounds (keeps repeated keys separable). */
export const NOTE_GATE = 0.92;
/** Generated exercises fit inside this range (C2–C8). */
export const GENERATED_RANGE: [number, number] = [36, 108];

export class SongBuilder {
  readonly notes: PlannedNote[] = [];
  readonly labels: { beat: number; beats: number; name: string; numeral: string }[] = [];
  readonly markers: { measure: number; name: string }[] = [];
  readonly measureMeters = new Map<number, FundamentalsMeter>();
  constructor(
    readonly title: string,
    readonly qpm: number,
    readonly keyFifths: number,
    readonly minor: boolean,
    readonly meter: FundamentalsMeter = "4/4",
  ) {}

  get beatsPerMeasure(): number {
    return meterDefinition(this.meter).beats;
  }

  setMeasureMeter(measure: number, meter: FundamentalsMeter): void {
    this.measureMeters.set(measure, meter);
  }

  add(note: PlannedNote): void {
    if (!Number.isFinite(note.midi) || !(note.duration > 0) || note.midi < 0 || note.midi > 127) return;
    const midi = Math.round(note.midi);
    // One hand cannot strike the same key twice at once.
    if (this.notes.some((n) => n.midi === midi && n.hand === note.hand && Math.abs(n.beat - note.beat) < 1e-9)) return;
    this.notes.push({ ...note, midi });
  }

  /** Several notes struck together. */
  chord(midis: readonly number[], beat: number, duration: number, hand: Hand, names?: readonly string[], velocity?: number): void {
    midis.forEach((midi, i) => this.add({ midi, beat, duration, hand, velocity, label: names?.[i] }));
  }

  /** The concept shown falling with the music: chord name and Roman numeral, interval, degree… */
  label(beat: number, beats: number, name: string, numeral = ""): void {
    this.labels.push({ beat, beats, name, numeral });
  }

  mark(beat: number, name: string): void {
    const measure = Math.floor(beat / this.beatsPerMeasure + 1e-9);
    if (!this.markers.some((m) => m.measure === measure)) this.markers.push({ measure, name });
  }

  /**
   * Merge a note into the previous one of the same key and hand when it starts exactly
   * where that one ends: a held common tone (no fresh attack needed).
   */
  holdCommonTones(hand?: Hand): void {
    const byKey = new Map<string, PlannedNote>();
    const keep: PlannedNote[] = [];
    for (const n of [...this.notes].sort((a, b) => a.beat - b.beat || a.midi - b.midi)) {
      const key = `${n.hand}:${n.midi}`;
      const prev = byKey.get(key);
      if (prev && (!hand || n.hand === hand) && Math.abs(prev.beat + prev.duration - n.beat) < 1e-6) {
        prev.duration += n.duration;
        continue;
      }
      byKey.set(key, n);
      keep.push(n);
    }
    this.notes.splice(0, this.notes.length, ...keep);
  }

  get endBeat(): number {
    return this.notes.reduce((end, n) => Math.max(end, n.beat + n.duration), 0);
  }

  finish(minMeasures = 1): LearnSong {
    const unit = 60 / this.qpm;
    const defaultMeter = meterDefinition(this.meter);
    const variable = this.measureMeters.size > 0;
    const count = variable
      ? Math.max(minMeasures, Math.max(0, ...this.measureMeters.keys()) + 1)
      : Math.max(minMeasures, Math.ceil(this.endBeat / defaultMeter.beats - 1e-9), 1);
    let cursor = 0;
    const measureStarts: number[] = [];
    const measures: SongMeasure[] = Array.from({ length: count }, (_, order) => {
      const meter = meterDefinition(this.measureMeters.get(order) ?? this.meter);
      const startBeat = cursor;
      measureStarts.push(startBeat);
      cursor += meter.beats;
      const start = startBeat * unit;
      return {
        order,
        measure: order,
        label: String(order + 1),
        start,
        end: start + meter.beats * unit,
        beats: groupOffsets(meter).map((beat) => start + beat * unit),
        time: { beats: meter.numerator, beatType: meter.denominator },
        keyFifths: this.keyFifths,
        keyMinor: this.minor,
      };
    });
    const notes = [...this.notes]
      .sort((a, b) => a.beat - b.beat || a.midi - b.midi)
      .map((n, index) => ({
        index,
        midi: n.midi,
        start: n.beat * unit,
        end: (n.beat + n.duration * NOTE_GATE) * unit,
        hand: n.hand,
        velocity: n.velocity ?? 80,
        measure: variable
          ? Math.min(count - 1, measureForBeat(measureStarts, n.beat))
          : Math.min(count - 1, Math.floor(n.beat / defaultMeter.beats + 1e-9)),
        beats: n.duration,
        ...(n.label ? { label: n.label } : {}),
      }));
    const chords: SongChord[] = this.labels
      .sort((a, b) => a.beat - b.beat)
      .map((l) => ({ time: l.beat * unit, end: (l.beat + l.beats) * unit, name: l.name, numeral: l.numeral }));
    const pitches = notes.map((n) => n.midi);
    const song: LearnSong = {
      title: this.title,
      notes,
      measures,
      pedals: [],
      markers: [...this.markers].sort((a, b) => a.measure - b.measure),
      duration: measures[measures.length - 1].end,
      qpm: this.qpm,
      low: pitches.length ? Math.min(...pitches) : null,
      high: pitches.length ? Math.max(...pitches) : null,
      ...(chords.length ? { chords } : {}),
    };
    return fitToKeyboard(song, GENERATED_RANGE[0], GENERATED_RANGE[1], "shift").song;
  }
}

function measureForBeat(starts: readonly number[], beat: number): number {
  let measure = 0;
  for (let i = 1; i < starts.length && starts[i] <= beat + 1e-9; i++) measure = i;
  return measure;
}
