// The Fundamentals curriculum: 19 modules of exercise definitions. Each preset
// is a spec for a shared generator (generators.ts), not a note list. IDs are
// stable: progress, favourites and the last selection key on them.

import { COURSE, unitReviewId, unitTestId } from "./course";
import type {
  Difficulty,
  ExerciseSpec,
  FundamentalsConfig,
  FundamentalsDefinition,
  FundamentalsOption,
  FundamentalsStage,
  FundamentalsValidation,
} from "./types";

interface Preset {
  title: string;
  spec: ExerciseSpec;
  stage?: FundamentalsStage;
  about?: string;
  defaults?: Partial<FundamentalsConfig>;
  validation?: FundamentalsValidation;
}

interface ModuleDef {
  module: number;
  slug: string;
  category: string;
  theory: string;
  presets: Preset[];
}

/** Roman-numeral titles keep their case (I–IV–V–I and i–iv–v–i are different progressions). */
const slugify = (text: string) =>
  /^[♭]?[ivIV]+[^ ]*–/.test(text) ? text.replace(/°/g, "dim").replace(/ø/g, "hd").replace(/♭/g, "b").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") : text.toLowerCase().replace(/[♭]/g, "b").replace(/[♯]/g, "s").replace(/ø/g, "hd").replace(/°/g, "dim").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Short spec builders --------------------------------------------------------------------

const iv = (semitones: number[], style: "up" | "down" | "both" | "harmonic" | "config" = "config", roots: "fixed" | "scale" | "random" | "progressive" | "byDifficulty" = "byDifficulty", extra: Partial<Extract<ExerciseSpec, { kind: "interval" }>> = {}): ExerciseSpec => ({ kind: "interval", semitones, style, roots, ...extra });
const sc = (pattern: Extract<ExerciseSpec, { kind: "scale" }>["pattern"], motion: Extract<ExerciseSpec, { kind: "scale" }>["motion"] = "config", extra: Partial<Extract<ExerciseSpec, { kind: "scale" }>> = {}): ExerciseSpec => ({ kind: "scale", pattern, motion, ...extra });
const ch = (qualities: string[] | "config", extra: Partial<Extract<ExerciseSpec, { kind: "chords" }>> = {}): ExerciseSpec => ({ kind: "chords", qualities, roots: "fixed", order: "sequential", inversions: [0], texture: "block", ...extra });
const ar = (pattern: number[], extra: Partial<Extract<ExerciseSpec, { kind: "arpeggio" }>> = {}): ExerciseSpec => ({ kind: "arpeggio", pattern, chords: "diatonic", hands: "single", ...extra });
const pr = (numerals: string[], extra: Partial<Extract<ExerciseSpec, { kind: "progression" }>> = {}): ExerciseSpec => ({ kind: "progression", numerals, voicing: "config", texture: "config", ...extra });
const dia = (order: Extract<ExerciseSpec, { kind: "diatonic" }>["order"], extra: Partial<Extract<ExerciseSpec, { kind: "diatonic" }>> = {}): ExerciseSpec => ({ kind: "diatonic", order, ...extra });
const mel = (moves: number[], shape: Extract<ExerciseSpec, { kind: "melody" }>["shape"] = "free", extra: Partial<Extract<ExerciseSpec, { kind: "melody" }>> = {}): ExerciseSpec => ({ kind: "melody", moves, shape, ...extra });
const dy = (steps: number[], texture: Extract<ExerciseSpec, { kind: "dyad" }>["texture"]): ExerciseSpec => ({ kind: "dyad", steps, texture });
const ind = (lh: Extract<ExerciseSpec, { kind: "independence" }>["lh"], rh: Extract<ExerciseSpec, { kind: "independence" }>["rh"], numerals?: string[]): ExerciseSpec => ({ kind: "independence", lh, rh, ...(numerals ? { numerals } : {}) });
const rh = (pattern: string, extra: Partial<Extract<ExerciseSpec, { kind: "rhythm" }>> = {}): ExerciseSpec => ({ kind: "rhythm", pattern, ...extra });
const cr = (numerals: string[], melody: Extract<ExerciseSpec, { kind: "creative" }>["melody"], mode?: "major" | "minor"): ExerciseSpec => ({ kind: "creative", numerals, melody, ...(mode ? { mode } : {}) });

const TRIADS = ["major", "minor", "diminished", "augmented"];
const SEVENTHS = ["major-7", "minor-7", "dominant-7", "half-diminished-7", "diminished-7", "minor-major-7"];
const BOTH: Partial<FundamentalsConfig> = { hands: "both" };

const MODULES: ModuleDef[] = [
  {
    module: 1, slug: "intervals", category: "Intervals",
    theory: "An interval is the distance between two notes, counted in half steps. Melodic intervals are played one after the other; harmonic intervals together. Intervals are the building blocks of every scale and chord.",
    presets: [
      { title: "Half steps", spec: iv([1], "config", "fixed"), stage: "learn", about: "The smallest step on the piano: to the very next key, black or white." },
      { title: "Whole steps", spec: iv([2], "config", "fixed"), stage: "learn", about: "Two half steps: skip one key." },
      { title: "Whole and half steps", spec: iv([1, 2], "config", "fixed"), stage: "learn" },
      { title: "Perfect fifths", spec: iv([7], "config", "fixed"), stage: "learn", about: "Seven half steps: the open, stable sound under almost every chord." },
      { title: "Consonance and dissonance", spec: iv([1, 3, 4, 6, 7, 10, 11, 12], "harmonic", "fixed"), stage: "learn", about: "Two notes together: thirds, fifths and octaves blend; half steps, tritones and sevenths clash and want to move." },
      { title: "Major and minor thirds", spec: iv([3, 4], "config", "fixed"), stage: "learn" },
      { title: "Perfect fourths and fifths", spec: iv([5, 7], "config", "fixed"), stage: "learn" },
      { title: "Major and minor sixths", spec: iv([8, 9], "config", "fixed"), stage: "learn" },
      { title: "Major and minor sevenths", spec: iv([10, 11], "config", "fixed"), stage: "learn" },
      { title: "Tritones and octaves", spec: iv([6, 12], "config", "fixed"), stage: "learn" },
      { title: "Ascending melodic intervals", spec: iv([2, 3, 4, 5, 7, 9, 12], "up"), stage: "drill" },
      { title: "Descending melodic intervals", spec: iv([2, 3, 4, 5, 7, 9, 12], "down"), stage: "drill" },
      { title: "Simultaneous harmonic intervals", spec: iv([3, 4, 5, 7, 8, 9, 12], "harmonic"), stage: "drill" },
      { title: "Diatonic intervals through a scale", spec: iv([], "up", "scale", { diatonic: { steps: [2, 2, 4, 5] } }), stage: "drill", about: "Thirds, fifths and sixths on every degree: the same number, changing quality." },
      { title: "Random mixed intervals", spec: iv([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], "both", "random"), stage: "test", defaults: { ordering: "random" } },
      { title: "Interval recall from a supplied root", spec: iv([2, 3, 4, 5, 7, 8, 9, 10, 11, 12], "up", "progressive", { recall: true }), stage: "test", about: "The first note is given; find the named interval above it." },
    ],
  },
  {
    module: 2, slug: "scales", category: "Scales",
    theory: "A scale is the set of notes a key is made of, played in order from the tonic. Fluent scales give you the key under your fingers: every chord and melody in the key uses these notes.",
    presets: [
      { title: "One octave ascending and descending", spec: sc("straight", "config", { octaves: 1 }), stage: "learn" },
      { title: "Two octaves ascending and descending", spec: sc("straight", "config", { octaves: 2 }), stage: "drill" },
      { title: "Hands separately", spec: sc("straight", "separate"), stage: "learn", defaults: BOTH },
      { title: "Parallel motion", spec: sc("straight", "parallel"), stage: "drill", defaults: BOTH },
      { title: "Contrary motion", spec: sc("straight", "contrary"), stage: "drill", defaults: BOTH },
      { title: "Scales in thirds", spec: sc("thirds", "config", { octaves: 1 }), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "Scales in sixths", spec: sc("sixths", "config", { octaves: 2 }), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "Three-note sequential patterns", spec: sc("seq3", "config", { octaves: 1 }), stage: "drill", defaults: { subdivision: "triplet" } },
      { title: "Four-note sequential patterns", spec: sc("seq4", "config", { octaves: 1 }), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "Ascending sequences with descending returns", spec: sc("seqReturn", "config", { octaves: 1 }), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "Random scale-degree recall", spec: sc("randomDegree"), stage: "test" },
      { title: "Relative major and minor comparison", spec: sc("straight", "config", { compare: "relative", octaves: 1 }), stage: "learn" },
      { title: "Natural and harmonic minor comparison", spec: sc("straight", "config", { compare: "naturalHarmonic", octaves: 1 }), stage: "learn", defaults: { scaleKind: "naturalMinor" } },
      { title: "Pentatonic and blues scale patterns", spec: sc("straight", "config", { compare: "pentatonicBlues", octaves: 1 }), stage: "integrate" },
    ],
  },
  {
    module: 3, slug: "triads", category: "Triad Construction",
    theory: "A triad is three notes stacked in thirds: root, third and fifth. Its quality comes from the sizes of the two thirds: major = 4 + 3, minor = 3 + 4, diminished = 3 + 3, augmented = 4 + 4 half steps.",
    presets: [
      { title: "Major triads", spec: ch(["major"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Minor triads", spec: ch(["minor"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Major triad on the key note", spec: ch(["major"], { texture: "buildUp" }), stage: "learn", about: "The major triad on the key you choose: root, third, fifth one at a time, then together." },
      { title: "Minor triad on the key note", spec: ch(["minor"], { texture: "buildUp" }), stage: "learn", about: "The minor triad on the key you choose: root, flat third, fifth, then together." },
      { title: "Diminished triads", spec: ch(["diminished"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Augmented triads", spec: ch(["augmented"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Major/minor alternation on a fixed root", spec: ch(["major", "minor"], { order: "alternate" }), stage: "drill" },
      { title: "Changing a single note to alter chord quality", spec: ch(["major", "minor", "diminished", "minor", "major", "augmented"], { order: "alternate" }), stage: "drill", about: "Each chord moves one note by a half step from the one before." },
      { title: "Mixed qualities on a fixed root", spec: ch(TRIADS, { order: "random" }), stage: "test" },
      { title: "Mixed qualities across randomized roots", spec: ch("config", { roots: "random", order: "random" }), stage: "test", defaults: { chordQualities: [...TRIADS] } },
      { title: "Suspended chords and resolution", spec: ch(["sus4", "sus2"], { roots: "diatonic", resolve: true }), stage: "drill", about: "sus4 replaces the third with the fourth, sus2 with the second; both want to move back to the third." },
      { title: "Random chord construction from chord symbols", spec: ch(TRIADS, { roots: "random", order: "random", symbolsOnly: true }), stage: "test", validation: "chordPitchClasses" },
    ],
  },
  {
    module: 4, slug: "diatonic-harmony", category: "Diatonic Harmony",
    theory: "Build a triad on every note of the scale using only the scale's notes and you get the key's seven diatonic chords. In major: I ii iii IV V vi vii°. The scale decides each chord's quality.",
    presets: [
      { title: "All seven triads ascending through a key", spec: dia("up"), stage: "learn" },
      { title: "All seven triads descending", spec: dia("down"), stage: "drill" },
      { title: "Scale followed by corresponding triads", spec: dia("up", { scaleFirst: true }), stage: "learn" },
      { title: "I, IV, V primary chords", spec: dia("subset", { degrees: [1, 4, 5, 1] }), stage: "learn" },
      { title: "ii, iii, vi minor chords in major keys", spec: dia("subset", { degrees: [2, 3, 6], mode: "major" }), stage: "drill" },
      { title: "Diminished leading-tone chord", spec: pr(["vii°", "I", "vii°6", "I"], { mode: "major", voicing: "prescribed" }), stage: "learn" },
      { title: "Random diatonic chord order", spec: dia("random"), stage: "test" },
      { title: "Roman numeral recall", spec: dia("random", { numeralsOnly: true }), stage: "test", validation: "chordPitchClasses" },
      { title: "Major versus relative minor chord families", spec: dia("up", { compare: "relative" }), stage: "learn" },
      { title: "Natural versus harmonic minor chord families", spec: dia("up", { compare: "naturalHarmonic" }), stage: "learn", defaults: { scaleKind: "naturalMinor" } },
    ],
  },
  {
    module: 5, slug: "inversions", category: "Inversions",
    theory: "An inversion puts a note other than the root in the bass. Root position has the root lowest; first inversion the third; second inversion the fifth; seventh chords add a third inversion with the seventh in the bass. Slash names (C/E) show the bass.",
    presets: [
      { title: "Root position recognition", spec: ch(["major", "minor"], { roots: "diatonic", inversions: [0] }), stage: "learn" },
      { title: "First inversion", spec: ch(["major", "minor"], { roots: "diatonic", inversions: [1] }), stage: "learn" },
      { title: "Second inversion", spec: ch(["major", "minor"], { roots: "diatonic", inversions: [2] }), stage: "learn" },
      { title: "Complete inversion cycle up one octave and back", spec: ch("config", { inversions: "cycle" }), stage: "drill", defaults: { chordQualities: ["major"] } },
      { title: "Extended inversion cycles across multiple octaves", spec: ch("config", { inversions: "cycleOctaves" }), stage: "drill", defaults: { octaves: 2, chordQualities: ["major", "minor"] } },
      { title: "Random inversions of one chord", spec: ch("config", { inversions: "random" }), stage: "test", defaults: { chordQualities: ["major"] } },
      { title: "Same inversion across multiple chords", spec: ch("config", { roots: "diatonic", inversions: "config" }), stage: "drill", defaults: { allowedInversions: [1] } },
      { title: "Mixed chords and inversions", spec: ch(["major", "minor"], { roots: "diatonic", order: "random", inversions: "random" }), stage: "test" },
      { title: "Closest inversion transitions", spec: pr(["I", "IV", "V", "I", "vi", "ii", "V", "I"], { voicing: "closest", texture: "block" }), stage: "integrate", validation: "chordPitchClasses" },
      { title: "Seventh-chord inversions, including third inversion", spec: ch(["dominant-7", "major-7", "minor-7"], { inversions: "cycle" }), stage: "drill" },
    ],
  },
  {
    module: 6, slug: "arpeggios", category: "Arpeggios and Broken Chords",
    theory: "An arpeggio plays a chord's notes one after another. The pattern of chord degrees (1–3–5, 1–5–3–5 …) is separate from the rhythm, so any pattern can be played in quarters, eighths or triplets.",
    presets: [
      { title: "1–3–5", spec: ar([1, 3, 5]), stage: "learn" },
      { title: "1–3–5–8", spec: ar([1, 3, 5, 8]), stage: "learn" },
      { title: "1–3–5–8–5–3–1", spec: ar([1, 3, 5, 8, 5, 3, 1]), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "1–3–5–3", spec: ar([1, 3, 5, 3]), stage: "drill" },
      { title: "1–5–3–5", spec: ar([1, 5, 3, 5]), stage: "drill" },
      { title: "1–5–8–5", spec: ar([1, 5, 8, 5]), stage: "drill" },
      { title: "1–3–5–7", spec: ar([1, 3, 5, 7], { sevenths: true }), stage: "drill" },
      { title: "1–3–5–7–9", spec: ar([1, 3, 5, 7, 9], { ninths: true, chords: "progression", numerals: ["Imaj9", "vi9", "ii9", "V9"] }), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "Multi-octave continuous arpeggios", spec: ar([1, 3, 5], { chords: "progression", numerals: ["I", "IV", "V", "I"], octaves: 2 }), stage: "drill", defaults: { subdivision: "eighth", octaves: 2 } },
      { title: "Inverted arpeggios", spec: ar([1, 3, 5, 8], { inverted: true, chords: "progression", numerals: ["I", "IV", "V", "I"] }), stage: "drill", defaults: { allowedInversions: [1, 2] } },
      { title: "Alternating hands", spec: ar([1, 3, 5], { hands: "alternate", chords: "progression", numerals: ["I", "vi", "IV", "V"] }), stage: "drill", defaults: { ...BOTH, subdivision: "eighth" } },
      { title: "Parallel hands", spec: ar([1, 3, 5, 8], { hands: "parallel", chords: "progression", numerals: ["I", "vi", "IV", "V"] }), stage: "drill", defaults: BOTH },
      { title: "Arpeggios through a chord progression", spec: ar([1, 5, 8, 5], { chords: "progression", numerals: ["I", "V", "vi", "IV"] }), stage: "integrate", defaults: { subdivision: "eighth" } },
      { title: "Arpeggios underneath a sustained melody", spec: ar([1, 5, 8, 5], { hands: "underMelody", chords: "progression", numerals: ["I", "vi", "IV", "V"] }), stage: "integrate", defaults: { ...BOTH, subdivision: "eighth" } },
    ],
  },
  {
    module: 7, slug: "progressions", category: "Chord Progressions",
    theory: "A progression is a sequence of chords named by Roman numerals, so it can be played in any key. Use Texture and Voicing to play each one as whole notes, repeated quarters, broken chords, arpeggios, LH roots with RH chords, or LH chords with a RH melody; in root position, prescribed inversions or closest voicings.",
    presets: [
      ...["I–IV–V–I", "I–V–vi–IV", "vi–IV–I–V", "I–iii–IV–V", "I–vi–ii–V", "ii–V–I–I", "I–IV–vi–V", "I–vi–IV–V"].map((t) => ({ title: t, spec: pr(t.split("–"), { mode: "major" }), stage: "drill" as const })),
      ...["i–iv–v–i", "i–iv–V–i", "i–VI–VII–i", "i–VII–VI–V", "i–VI–III–VII"].map((t) => ({ title: t, spec: pr(t.split("–"), { mode: "minor" }), stage: "drill" as const, defaults: { scaleKind: "naturalMinor" as const } })),
      { title: "i–v6–iv6–vii°–i", spec: pr(["i", "v6", "iv6", "vii°", "i"], { mode: "minor", voicing: "prescribed" }), stage: "integrate", about: "Natural-minor v and iv in first inversion, then the raised leading-tone diminished chord: a stepwise bass down then up to the tonic.", defaults: { scaleKind: "naturalMinor", voicing: "prescribed" } },
    ],
  },
  {
    module: 8, slug: "voice-leading", category: "Voice Leading",
    theory: "Voice leading moves each note of one chord to the nearest note of the next. Keep common tones where they are and move the other voices by the smallest step; the progression then sounds connected and the hand barely moves.",
    presets: [
      { title: "Preserve common tones between two chords", spec: pr(["I", "IV", "I", "vi"], { voicing: "closest", texture: "block" }), stage: "learn", defaults: { holdCommonTones: true } },
      { title: "Move remaining voices by minimum distance", spec: pr(["I", "vi", "IV", "V"], { voicing: "closest", texture: "block" }), stage: "drill" },
      { title: "Alternate between two nearby voicings", spec: pr(["I", "I", "IV", "IV"], { voicing: "closest", texture: "block", alternateVoicings: true }), stage: "drill" },
      { title: "Connect four-chord progressions smoothly", spec: pr(["I", "V", "vi", "IV"], { voicing: "closest", texture: "quarters" }), stage: "drill" },
      { title: "Descending bass lines", spec: pr(["I", "V6", "vi", "I64", "IV", "I6", "ii", "V"], { voicing: "prescribed", texture: "block", beatsPerChord: 2 }), stage: "integrate" },
      { title: "Ascending top voice", spec: pr(["I", "IV", "V", "vi", "IV", "V"], { voicing: "closest", texture: "block", top: "up" }), stage: "drill" },
      { title: "Descending top voice", spec: pr(["I", "V", "vi", "iii", "IV", "I", "ii", "V"], { voicing: "closest", texture: "block", top: "down", beatsPerChord: 2 }), stage: "drill" },
      { title: "Independent bass movement", spec: pr(["I", "vi", "IV", "V"], { voicing: "closest", texture: "block", movingBass: true }), stage: "integrate" },
      { title: "Leading-tone resolution", spec: pr(["I", "V7", "I", "vii°", "I"], { voicing: "closest", texture: "block" }), stage: "learn" },
      { title: "Seventh-chord guide-tone movement", spec: pr(["ii7", "V7", "Imaj7", "Imaj7"], { texture: "guideTones", voicing: "closest" }), stage: "drill" },
    ],
  },
  {
    module: 9, slug: "melodic-reading", category: "Melodic Reading",
    theory: "Melodies move by steps (neighbouring scale notes) and leaps. Good phrases have a shape, repeat a short motif so the ear can follow, and end on the tonic.",
    presets: [
      { title: "Stepwise quarter-note melodies", spec: mel([1]), stage: "learn" },
      { title: "Steps and thirds", spec: mel([1, 1, 2]), stage: "drill" },
      { title: "Thirds and fifths", spec: mel([2, 4]), stage: "drill" },
      { title: "Mixed ascending and descending intervals", spec: mel([1, 2, 3, 4]), stage: "test" },
      { title: "Octave displacement", spec: mel([1, 2], "free", { octaveDisplacement: true }), stage: "drill" },
      { title: "Repeated motifs", spec: mel([1, 2], "repeat"), stage: "drill" },
      { title: "Motif variation", spec: mel([1, 2], "vary"), stage: "drill" },
      { title: "Question-and-answer phrases", spec: mel([1, 2], "qa"), stage: "integrate" },
      { title: "Chromatic passing tones", spec: mel([1], "free", { chromatic: "passing" }), stage: "drill" },
      { title: "Approaching chord tones from above and below", spec: mel([1, 2], "free", { chromatic: "approach" }), stage: "drill", defaults: { accompaniment: "chords" } },
    ],
  },
  {
    module: 10, slug: "dyads", category: "Harmonic Intervals and Dyads",
    theory: "A dyad is two notes played together. Parallel thirds and sixths are the sweetest; fourths and fifths sound open. Holding one note while the other moves is the first step to playing two lines in one hand.",
    presets: [
      { title: "Parallel diatonic thirds", spec: dy([2], "parallel"), stage: "learn" },
      { title: "Parallel diatonic sixths", spec: dy([5], "parallel"), stage: "learn" },
      { title: "Fourths and fifths", spec: dy([3, 4], "parallel"), stage: "drill" },
      { title: "Mixed harmonic intervals", spec: dy([2, 3, 4, 5], "mixed"), stage: "test" },
      { title: "Alternating single notes and dyads", spec: dy([2], "alternate"), stage: "drill" },
      { title: "Harmonized melodies", spec: dy([2, 5], "harmonized"), stage: "integrate" },
      { title: "Moving upper voice over a held lower voice", spec: dy([2], "heldLower"), stage: "drill" },
      { title: "Moving lower voice under a held upper voice", spec: dy([2], "heldUpper"), stage: "drill" },
    ],
  },
  {
    module: 11, slug: "two-hand-independence", category: "Two-Hand Independence",
    theory: "Hand independence is the ability to play two different things at once. Each step adds one new demand to one hand while the other stays familiar. Use Hands to practise either part alone while VoiceLoop plays the other.",
    presets: ([
      { title: "LH held root / RH half-note melody", spec: ind("root", "halfMelody"), stage: "learn" },
      { title: "LH held triad / RH half-note melody", spec: ind("triad", "halfMelody"), stage: "drill" },
      { title: "LH held triad / RH quarter-note melody", spec: ind("triad", "quarterMelody"), stage: "drill" },
      { title: "LH mixed inversions / RH quarter-note melody", spec: ind("inversions", "quarterMelody"), stage: "drill" },
      { title: "LH triads / RH thirds and sixths", spec: ind("inversions", "thirdsSixths"), stage: "drill" },
      { title: "LH familiar chords / RH chromatic passing tones", spec: ind("inversions", "chromatic"), stage: "drill" },
      { title: "LH broken chords / RH sustained melody", spec: ind("broken", "sustained"), stage: "drill" },
      { title: "LH arpeggios / RH moving melody", spec: ind("arpeggio", "moving"), stage: "integrate" },
      { title: "LH seventh chords / RH melody", spec: ind("seventh", "quarterMelody"), stage: "integrate" },
      { title: "RH triads / LH moving bass melody", spec: ind("bassMelody", "triads"), stage: "integrate" },
      { title: "RH triads / LH double notes", spec: ind("doubleNotes", "triads"), stage: "integrate" },
      { title: "LH inverted sevenths / RH moving melody", spec: ind("invSeventh", "moving"), stage: "integrate" },
      { title: "RH inverted sevenths / LH moving bass", spec: ind("bassMelody", "invSeventh"), stage: "integrate" },
      { title: "Independent rhythmic patterns in both hands", spec: ind("rhythmic", "rhythmic"), stage: "integrate" },
    ] as Preset[]).map((p) => ({ ...p, defaults: { ...BOTH, ...p.defaults } })),
  },
  {
    module: 12, slug: "rhythm", category: "Rhythm and Groove",
    theory: "Rhythm is where notes fall in time. Count the beat and its subdivisions (1 & 2 & …); rests still take time, ties hold a note over a beat, and syncopation accents the offbeats. These patterns are shared by every module.",
    presets: [
      { title: "Whole and half notes", spec: rh("wholeHalf"), stage: "learn" },
      { title: "Quarter notes", spec: rh("quarter"), stage: "learn" },
      { title: "Eighth-note subdivisions", spec: rh("eighth"), stage: "drill" },
      { title: "Mixed quarters and eighths", spec: rh("quarterEighth", { melody: true }), stage: "drill" },
      { title: "Quarter and eighth rests", spec: rh("rests", { melody: true }), stage: "drill" },
      { title: "Offbeat entries", spec: rh("offbeat"), stage: "drill" },
      { title: "Dotted quarters", spec: rh("dotted", { melody: true }), stage: "drill" },
      { title: "Tied notes and syncopation", spec: rh("syncopated", { melody: true }), stage: "drill" },
      { title: "Triplets", spec: rh("triplet"), stage: "drill" },
      { title: "Swing eighths", spec: rh("swing", { melody: true }), stage: "drill" },
      { title: "LH chords on the & of beats 1 and 3 with steady RH quarters", spec: rh("quarter", { lh: "andOneThree", melody: true }), stage: "integrate", defaults: BOTH },
      { title: "Syncopated chord accompaniment against independent melody", spec: rh("quarterEighth", { lh: "syncopated", melody: true }), stage: "integrate", defaults: BOTH },
    ],
  },
  {
    module: 13, slug: "minor-tonality", category: "Minor Tonality",
    theory: "A minor key has a lowered third. Its relative major shares its notes; its parallel major shares its tonic. Raising the seventh (harmonic minor) changes one note and turns v into V and VII into vii°, giving minor keys a strong pull home.",
    presets: [
      { title: "Major versus relative minor tonal centers", spec: sc("straight", "config", { compare: "relative" }), stage: "learn" },
      { title: "Major versus parallel minor", spec: sc("straight", "config", { compare: "parallel" }), stage: "learn" },
      { title: "Natural minor scale and diatonic chords", spec: dia("up", { scaleFirst: true, mode: "minor" }), stage: "learn", defaults: { scaleKind: "naturalMinor" } },
      { title: "Harmonic minor scale and diatonic chords", spec: dia("up", { scaleFirst: true, mode: "minor" }), stage: "learn", defaults: { scaleKind: "harmonicMinor" } },
      { title: "Raise the seventh and observe changing chord qualities", spec: dia("up", { compare: "naturalHarmonic" }), stage: "drill", defaults: { scaleKind: "naturalMinor" } },
      { title: "Compare v–i against V–i", spec: pr(["i", "v", "i", "V", "i", "v", "i", "V"], { mode: "minor", beatsPerChord: 2 }), stage: "drill" },
      { title: "Compare v7–i against V7–i", spec: pr(["i", "v7", "i", "V7", "i", "v7", "i", "V7"], { mode: "minor", beatsPerChord: 2 }), stage: "drill" },
      { title: "Minor pentatonic melody over minor harmony", spec: cr(["i", "iv", "i", "v"], "pentatonic", "minor"), stage: "integrate", validation: "freeImprovisation" },
      { title: "Minor chord progressions with mixed inversions", spec: pr(["i", "iv6", "V", "i", "VI", "iv", "V65", "i"], { mode: "minor", voicing: "prescribed" }), stage: "integrate", defaults: { voicing: "prescribed" } },
    ],
  },
  {
    module: 14, slug: "seventh-chords", category: "Seventh Chords",
    theory: "A seventh chord adds one more third on top of a triad. Its name comes from the triad plus the seventh: major 7 (major triad + major 7th), dominant 7 (major + minor 7th), minor 7, half-diminished (diminished + minor 7th), fully diminished (diminished + diminished 7th), minor-major 7.",
    presets: [
      { title: "Major seventh construction", spec: ch(["major-7"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Minor seventh construction", spec: ch(["minor-7"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Dominant seventh construction", spec: ch(["dominant-7"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Half-diminished seventh", spec: ch(["half-diminished-7"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Fully diminished seventh", spec: ch(["diminished-7"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Minor-major seventh", spec: ch(["minor-major-7"], { roots: "random", texture: "buildUp" }), stage: "learn" },
      { title: "Triad to seventh-chord transformations", spec: ch(["major", "major-7", "minor", "minor-7", "major", "dominant-7"], { order: "alternate" }), stage: "drill" },
      { title: "Mixed seventh qualities", spec: ch(SEVENTHS, { roots: "random", order: "random" }), stage: "test" },
      { title: "Diatonic seventh chords ascending and descending", spec: dia("upDown", { sevenths: true }), stage: "drill" },
      { title: "Four-position inversion cycles", spec: ch(["major-7", "minor-7", "dominant-7"], { roots: "diatonic", inversions: "cycle" }), stage: "drill" },
      { title: "Seventh-chord arpeggios", spec: ar([1, 3, 5, 7, 8, 7, 5, 3], { sevenths: true }), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "Seventh-chord progressions", spec: pr(["Imaj7", "vi7", "ii7", "V7"], { voicing: "closest" }), stage: "integrate" },
      { title: "Third-and-seventh shell voicings", spec: pr(["Imaj7", "vi7", "ii7", "V7"], { texture: "shell" }), stage: "drill" },
      { title: "Seventh chords with independent melody", spec: ind("invSeventh", "quarterMelody"), stage: "integrate", defaults: BOTH },
    ],
  },
  {
    module: 15, slug: "ninth-chords", category: "Ninth Chords",
    theory: "A ninth chord stacks one more third on a seventh chord; an add9 chord adds the ninth to a triad without the seventh. Five notes do not fit comfortably in one hand, so play the root in the left hand and leave out the fifth if needed.",
    presets: [
      { title: "Add9 versus major 9", spec: ch(["add-9", "major-9"], { order: "alternate", split: "noFifth" }), stage: "learn", defaults: BOTH },
      { title: "Minor add9 versus minor 9", spec: ch(["minor-add-9", "minor-9"], { order: "alternate", split: "noFifth" }), stage: "learn", defaults: BOTH },
      { title: "Major ninth construction", spec: ch(["major-9"], { roots: "random", split: "root" }), stage: "learn", defaults: BOTH },
      { title: "Minor ninth construction", spec: ch(["minor-9"], { roots: "random", split: "root" }), stage: "learn", defaults: BOTH },
      { title: "Dominant ninth construction", spec: ch(["dominant-9"], { roots: "random", split: "root" }), stage: "learn", defaults: BOTH },
      { title: "Seventh to ninth transformations", spec: ch(["major-7", "major-9", "minor-7", "minor-9", "dominant-7", "dominant-9"], { order: "alternate", split: "noFifth" }), stage: "drill", defaults: BOTH },
      { title: "Ninth-chord arpeggios", spec: ar([1, 3, 5, 7, 9], { ninths: true, chords: "progression", numerals: ["Imaj9", "ii9", "V9", "Imaj9"] }), stage: "drill", defaults: { subdivision: "eighth" } },
      { title: "Split-hand extended voicings", spec: pr(["Imaj9", "vi9", "ii9", "V9"], { texture: "split", voicing: "closest" }), stage: "drill", defaults: BOTH },
      { title: "Compact voicings omitting the fifth", spec: ch(["major-9", "minor-9", "dominant-9"], { roots: "diatonic", split: "noFifth" }), stage: "drill", defaults: BOTH },
      { title: "Rootless voicings with supplied bass", spec: pr(["ii9", "V9", "Imaj9", "Imaj9"], { texture: "rootless" }), stage: "drill", defaults: BOTH },
      { title: "Ninth-chord progressions", spec: pr(["Imaj9", "vi9", "ii9", "V9"], { texture: "split" }), stage: "integrate", defaults: BOTH },
    ],
  },
  {
    module: 16, slug: "jazz-harmony", category: "Jazz Harmony",
    theory: "Jazz harmony is built from seventh and ninth chords. The ii–V–I is its basic move; the thirds and sevenths (guide tones) carry the harmony and move by step, while the bass and rhythm section supply the root and groove.",
    presets: ([
      { title: "ii7–V7–Imaj7", spec: pr(["ii7", "V7", "Imaj7", "Imaj7"], { mode: "major", voicing: "closest" }), stage: "learn" },
      { title: "iiø7–V7–i", spec: pr(["iiø7", "V7", "i7", "i7"], { mode: "minor", voicing: "closest" }), stage: "learn" },
      { title: "ii9–V9–Imaj9", spec: pr(["ii9", "V9", "Imaj9", "Imaj9"], { mode: "major", texture: "split" }), stage: "drill" },
      { title: "Imaj7–vi7–ii7–V7", spec: pr(["Imaj7", "vi7", "ii7", "V7"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "Minor seventh vamps", spec: pr(["i7", "iv7"], { mode: "minor", texture: "comp" }), stage: "drill" },
      { title: "Minor ninth vamps", spec: pr(["i9", "iv9"], { mode: "minor", texture: "split" }), stage: "drill" },
      { title: "Guide-tone voice leading", spec: pr(["ii7", "V7", "Imaj7", "vi7"], { mode: "major", texture: "guideTones" }), stage: "drill" },
      { title: "Syncopated chord comping", spec: pr(["ii7", "V7", "Imaj7", "Imaj7"], { mode: "major", texture: "comp" }), stage: "integrate" },
      { title: "Walking bass with RH chords", spec: pr(["Imaj7", "vi7", "ii7", "V7"], { mode: "major", texture: "walking" }), stage: "integrate" },
      { title: "Chord extensions over repeated grooves", spec: pr(["Imaj7", "Imaj9", "ii7", "ii9"], { mode: "major", texture: "comp" }), stage: "integrate" },
    ] as Preset[]).map((p) => ({ ...p, defaults: BOTH })),
  },
  {
    module: 17, slug: "tension-resolution", category: "Tension and Resolution",
    theory: "Some notes lean toward others: the leading tone (7̂) toward the tonic, 4̂ toward 3̂. In a dominant seventh both sit a tritone apart, and their resolution is what makes a cadence sound finished. Cadences are the punctuation of music.",
    presets: [
      { title: "Leading tone to tonic", spec: { kind: "tendency", tendency: "leadingTone" }, stage: "learn" },
      { title: "Fourth scale degree to third", spec: { kind: "tendency", tendency: "fourToThree" }, stage: "learn" },
      { title: "Isolated tritone resolution", spec: { kind: "tendency", tendency: "tritone" }, stage: "learn" },
      { title: "G7 to C and transpositions", spec: pr(["V7", "I"], { mode: "major", voicing: "closest", texture: "block", transpose: "fifths", beatsPerChord: 4 }), stage: "drill", about: "Starts in the selected key and moves round the circle of fifths." },
      { title: "E7 to Am and transpositions", spec: pr(["V7", "i"], { mode: "minor", voicing: "closest", texture: "block", transpose: "fifths", beatsPerChord: 4 }), stage: "drill", defaults: { scaleKind: "naturalMinor" } },
      { title: "Diminished chord resolution", spec: pr(["I", "vii°7/I", "I", "vii°"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "Authentic cadences", spec: pr(["I", "IV", "V7", "I"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "Plagal cadences", spec: pr(["I", "IV", "IV", "I"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "Deceptive resolutions", spec: pr(["I", "IV", "V7", "vi"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "Unresolved phrases followed by resolution", spec: pr(["I", "IV", "ii", "V", "I", "IV", "V7", "I"], { mode: "major", voicing: "closest" }), stage: "integrate" },
    ],
  },
  {
    module: 18, slug: "secondary-dominants", category: "Secondary Dominants",
    theory: "A secondary dominant is the V (or V7) of a chord other than I, borrowed for a moment to make that chord sound like a temporary tonic. V/V is the dominant of V: in C major D7 leading to G.",
    presets: [
      { title: "V/V → V → I", spec: pr(["I", "V7/V", "V", "I"], { mode: "major", voicing: "closest" }), stage: "learn" },
      { title: "V/vi → vi → V → I", spec: pr(["V7/vi", "vi", "V", "I"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "V/ii → ii → V → I", spec: pr(["V7/ii", "ii", "V", "I"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "V/IV → IV → V → I", spec: pr(["V7/IV", "IV", "V", "I"], { mode: "major", voicing: "closest" }), stage: "drill" },
      { title: "Chains of applied dominants", spec: pr(["V7/vi", "V7/ii", "V7/V", "V7", "I"], { mode: "major", voicing: "closest" }), stage: "integrate" },
      { title: "Temporary tonicization followed by return home", spec: pr(["I", "V7/vi", "vi", "V7/V", "V", "V7", "I", "I"], { mode: "major", voicing: "closest" }), stage: "integrate" },
    ],
  },
  {
    module: 19, slug: "creative", category: "Creative Integration",
    theory: "Improvising uses everything so far: chord tones on strong beats, scale notes between, motifs that repeat and change. The accompaniment loops; the right-hand line is a suggestion, and notes outside it are not counted as mistakes.",
    presets: ([
      { title: "Chord-tone improvisation", spec: cr(["I", "vi", "IV", "V"], "chordTones"), stage: "learn" },
      { title: "Scale-based improvisation", spec: cr(["I", "vi", "IV", "V"], "scale"), stage: "drill" },
      { title: "Minor pentatonic improvisation", spec: cr(["i", "iv", "i", "v"], "pentatonic", "minor"), stage: "drill" },
      { title: "Target chord tones on strong beats", spec: cr(["I", "IV", "V", "I"], "targets"), stage: "drill" },
      { title: "Chromatic approach notes", spec: cr(["I", "vi", "ii", "V"], "approach"), stage: "drill" },
      { title: "Repeating and developing motifs", spec: cr(["I", "IV", "I", "V"], "motifs"), stage: "integrate" },
      { title: "Harmonized improvisation", spec: cr(["I", "vi", "IV", "V"], "harmonized"), stage: "integrate" },
      { title: "Call and response", spec: cr(["I", "IV", "V", "I"], "callResponse"), stage: "integrate" },
      { title: "Improvisation over seventh and ninth chords", spec: cr(["Imaj9", "vi9", "ii9", "V9"], "extended"), stage: "integrate" },
      { title: "Independent accompaniment and melody", spec: cr(["ii7", "V7", "Imaj7", "vi7"], "independent"), stage: "integrate" },
    ] as Preset[]).map((p) => ({ ...p, validation: "freeImprovisation" as const, defaults: { hands: "right" as const } })),
  },
  {
    module: 20, slug: "meters", category: "Meters and Time Signatures",
    theory: "A time signature sets the length of a measure and how its pulses group. Simple meters divide each beat in two; compound meters such as 6/8 group eighth notes in threes. Asymmetric meters become playable when counted in smaller groups such as 3+2 or 2+2+3.",
    presets: [
      { title: "Counting 3/4 with waltz bass", spec: ind("waltz", "quarterMelody", ["I", "IV", "V", "I"]), stage: "learn", defaults: { ...BOTH, meter: "3/4" } },
      { title: "Melodies in 3/4", spec: mel([1, 2], "vary"), stage: "drill", defaults: { meter: "3/4", accompaniment: "roots" } },
      { title: "6/8 dotted-quarter pulse", spec: rh("dottedQuarterPulse"), stage: "learn", defaults: { meter: "6/8" } },
      { title: "6/8 count all six eighths", spec: rh("compoundEighths"), stage: "drill", defaults: { meter: "6/8", subdivision: "eighth" } },
      { title: "6/8 versus 3/4 hemiola", spec: rh("hemiola"), stage: "integrate", defaults: { meter: "6/8" } },
      { title: "Compound-meter melodies", spec: mel([1, 2], "qa"), stage: "drill", defaults: { meter: "9/8", subdivision: "eighth" } },
      { title: "2/4 march", spec: ind("root", "quarterMelody", ["I", "V", "V", "I"]), stage: "drill", defaults: { ...BOTH, meter: "2/4" } },
      { title: "5/4 groove in 3+2", spec: rh("groupedFive", { lh: "groupedFive" }), stage: "drill", defaults: { ...BOTH, meter: "5/4" } },
      { title: "7/8 groove in 2+2+3", spec: rh("groupedSeven", { lh: "groupedSeven" }), stage: "drill", defaults: { ...BOTH, meter: "7/8" } },
      { title: "12/8 slow blues shuffle", spec: pr(["I7", "IV7", "I7", "V7"], { texture: "lhChordsRhMelody", voicing: "closest" }), stage: "integrate", defaults: { ...BOTH, meter: "12/8", subdivision: "swing" } },
      { title: "Meter changes between sections", spec: rh("hemiola", { lh: "dottedQuarterPulse", meterSequence: ["3/4", "6/8"] }), stage: "integrate", defaults: { ...BOTH, meter: "6/8" }, about: "Alternating written 3/4 and 6/8 measures reveal two ways to group the same six eighth notes." },
    ],
  },
];

// ---- Derived metadata ------------------------------------------------------------------------

const TWO_HAND = (spec: ExerciseSpec) =>
  spec.kind === "progression" || spec.kind === "independence" || spec.kind === "creative" || spec.kind === "tendency" || spec.kind === "diatonic" ||
  (spec.kind === "rhythm" && !!spec.lh) || (spec.kind === "arpeggio" && spec.hands !== "single") || (spec.kind === "chords" && !!spec.split && spec.split !== "none");

function optionsFor(spec: ExerciseSpec): FundamentalsOption[] {
  const withMeter = (options: FundamentalsOption[]): FundamentalsOption[] => [...options, "meter"];
  switch (spec.kind) {
    case "interval": return withMeter(["scale", "direction", "ordering", ...(spec.diatonic ? (["degrees"] as const) : []), "accompaniment"]);
    case "scale": return withMeter(spec.pattern === "randomDegree" ? ["scale", "degrees"] : ["scale", "octaves", "direction", "subdivision", "accompaniment"]);
    case "chords": return withMeter([...(spec.qualities === "config" ? (["chordQualities"] as const) : []), ...(spec.roots === "diatonic" ? (["scale", "degrees"] as const) : []), ...(spec.inversions === "config" || spec.inversions === "random" ? (["inversions"] as const) : []), "ordering", ...(spec.texture === "broken" ? (["subdivision"] as const) : [])]);
    case "arpeggio": return withMeter(["subdivision", ...(spec.chords === "config" ? (["chordQualities"] as const) : []), ...(spec.inverted ? (["inversions"] as const) : []), ...(spec.octaves || spec.hands === "single" ? (["octaves"] as const) : [])]);
    case "progression": return withMeter([...(spec.texture === "config" ? (["texture", "melodyComplexity", "subdivision"] as const) : []), ...(spec.voicing === "config" ? (["voicing"] as const) : [])]);
    case "diatonic": return withMeter(["scale", "texture", "voicing", "ordering"]);
    case "melody": return withMeter(["scale", "melodyComplexity", "subdivision", "accompaniment"]);
    case "dyad": return withMeter(["scale", "subdivision", "ordering"]);
    case "independence": return withMeter(["scale", "melodyComplexity"]);
    case "rhythm": return spec.meterSequence ? ["scale"] : withMeter(["scale"]);
    case "tendency": return withMeter(["scale"]);
    case "creative": return withMeter(["texture", "melodyComplexity"]);
    case "mix": return [];
  }
}

function validationFor(spec: ExerciseSpec): FundamentalsValidation {
  switch (spec.kind) {
    case "rhythm": return "rhythmOnly";
    case "creative": return "freeImprovisation";
    case "mix": return "exact";
    case "interval":
    case "scale":
    case "melody":
    case "dyad":
    case "arpeggio": return "ordered";
    case "chords": return Array.isArray(spec.inversions) && spec.inversions.some((i) => i > 0) || spec.inversions === "cycle" || spec.inversions === "cycleOctaves" || spec.inversions === "random" ? "requiredBass" : "chordPitchClasses";
    case "progression": return spec.voicing === "prescribed" ? "requiredBass" : spec.voicing === "closest" || spec.texture === "guideTones" ? "flexibleVoicing" : "exact";
    default: return "exact";
  }
}

/** Modules whose material reads easily on a staff (single lines, simple chords, rhythms). */
const READING_MODULES = new Set([1, 2, 3, 9, 10, 12]);

/**
 * Default view: easy material (Learn/Drill in the reading modules, and the first lessons of
 * any module) is sheet music; harder material is falling notes, with every third exercise
 * showing both so the score stays familiar; tests are falling notes.
 */
function displayFor(module: number, stage: FundamentalsStage, index: number, spec: ExerciseSpec): FundamentalsDefinition["display"] {
  if (spec.kind === "mix") return "falling";
  if ((READING_MODULES.has(module) && (stage === "learn" || stage === "drill")) || (index === 0 && stage === "learn")) return "score";
  return index % 3 === 2 ? "both" : "falling";
}

const DIFFICULTY: Record<FundamentalsStage, Difficulty> = { learn: 1, drill: 2, test: 3, integrate: 4 };

/** Every module ends with three tests built from its exercises (and earlier ones). */
const TESTS: Preset[] = [
  { title: "Test: this module", spec: { kind: "mix", scope: "module", parts: 4 }, stage: "test", about: "Four exercises from this module in random keys, without note names." },
  { title: "Test: this and every earlier module", spec: { kind: "mix", scope: "upTo", parts: 5 }, stage: "test", about: "Five exercises from this module and everything before it, in random keys." },
  { title: "Random mix", spec: { kind: "mix", scope: "all", parts: 5 }, stage: "test", about: "Five exercises from anywhere in the curriculum. Press Regenerate for a new mix." },
];

export const FUNDAMENTALS_REGISTRY: readonly FundamentalsDefinition[] = MODULES.map((m) => ({ ...m, presets: [...m.presets, ...TESTS] })).flatMap((m) =>
  m.presets.map((p, index): FundamentalsDefinition => {
    const stage = p.stage ?? "drill";
    const id = `${m.slug}.${slugify(p.title)}`;
    return {
      id,
      module: m.module,
      category: m.category,
      title: p.title,
      description: p.about ?? `${m.category}: ${p.title}.`,
      objective: `Play “${p.title}” accurately and evenly in the selected key.`,
      theory: p.about ? `${m.theory} ${p.about}` : m.theory,
      stage,
      difficulty: DIFFICULTY[stage],
      prerequisites: index === 0 ? (m.module > 1 ? [`${MODULES[m.module - 2].slug}.${slugify(MODULES[m.module - 2].presets[0].title)}`] : []) : [`${m.slug}.${slugify(m.presets[index - 1].title)}`],
      defaults: p.defaults ?? {},
      options: optionsFor(p.spec),
      validation: p.validation ?? validationFor(p.spec),
      spec: p.spec,
      twoHand: TWO_HAND(p.spec),
      display: displayFor(m.module, stage, index, p.spec),
    };
  }),
);

/** Course unit tests (this unit) and reviews (every unit so far): module 0, not listed in a module. */
export const COURSE_TESTS: readonly FundamentalsDefinition[] = COURSE.flatMap((unit, u) => {
  const own = unit.lessons.map((l) => l.id);
  const sofar = COURSE.slice(0, u + 1).flatMap((x) => x.lessons.map((l) => l.id));
  const make = (id: string, title: string, ids: string[], parts: number, about: string): FundamentalsDefinition => ({
    id, module: 0, category: "Course", title, description: about, objective: `Play “${title}” accurately in unfamiliar keys.`,
    theory: `${unit.title}: ${unit.goal} ${about}`, stage: "test", difficulty: 3, prerequisites: own.slice(-1), defaults: {}, options: [],
    validation: "exact", spec: { kind: "mix", scope: "ids", ids: [...new Set(ids)], parts }, twoHand: false, display: "falling",
  });
  return [
    make(unitTestId(unit.slug), `${unit.title}: unit test`, own, 4, "Four lessons from this unit in random keys, without note names."),
    ...(u > 0 ? [make(unitReviewId(unit.slug), `${unit.title}: review of units 1–${u + 1}`, sofar, 5, "Five lessons from this and every earlier unit.")] : []),
  ];
});

const BY_ID = new Map([...FUNDAMENTALS_REGISTRY, ...COURSE_TESTS].map((d) => [d.id, d]));

export function getFundamentalsDefinition(id: string): FundamentalsDefinition | undefined {
  return BY_ID.get(id);
}

export const FUNDAMENTALS_MODULES = MODULES.map(({ module, slug, category }) => ({ id: `${String(module).padStart(2, "0")}-${slug}`, module, slug, category, label: `${String(module).padStart(2, "0")} · ${category}` }));

/** The suggested path (§9): scale fluency → triads → inversions → arpeggios → transitions → two hands → sevenths → minor → creative. */
export const RECOMMENDED_PATH = [
  "scales.one-octave-ascending-and-descending",
  "triads.major-triads",
  "triads.minor-triads",
  "inversions.complete-inversion-cycle-up-one-octave-and-back",
  "arpeggios.1-3-5-8",
  "voice-leading.connect-four-chord-progressions-smoothly",
  "two-hand-independence.lh-held-triad-rh-half-note-melody",
  "seventh-chords.dominant-seventh-construction",
  "minor-tonality.harmonic-minor-scale-and-diatonic-chords",
  "creative.chord-tone-improvisation",
];

/** Keys suggested first (§9): C, G, F major; A, D minor. All 12 stay available. */
export const SUGGESTED_KEYS = [
  { tonic: 0, scaleKind: "major" as const },
  { tonic: 7, scaleKind: "major" as const },
  { tonic: 5, scaleKind: "major" as const },
  { tonic: 9, scaleKind: "naturalMinor" as const },
  { tonic: 2, scaleKind: "naturalMinor" as const },
];
