// Rhythm & meter and Form articles: beat, tempo, meter, note values, syncopation; phrases,
// cadences, motifs and song form (song building, REQUESTS #21). Original text.

import type { WikiArticle } from "../types";
import { deep, listen, remember, rule, staff, steps, strip, text } from "./build";

export const RHYTHM_ARTICLES: WikiArticle[] = [
  {
    id: "beat-tempo-meter",
    title: "Beat, tempo and meter",
    category: "rhythm",
    origin: "article",
    summary: "The beat is the steady pulse you tap your foot to; tempo is how fast it goes; meter is how beats group into strong and weak.",
    terms: ["tempo", "meter"],
    tags: ["pulse", "bpm", "bar", "measure", "downbeat"],
    body: [
      text("Tap along to any song: that even tap is the beat. Count how many taps per minute and you have the tempo in BPM. Notice which taps feel heavier and you have found the meter."),
      steps([
        "Find the beat: the steady pulse under the music.",
        "Tempo: beats per minute. 60 BPM is one per second; 120 BPM is two.",
        "Bars (measures) group the beats; the first beat of each bar, the downbeat, is the strongest.",
        "Duple meter counts 1-2, triple 1-2-3 (a waltz), quadruple 1-2-3-4 (most pop).",
      ]),
      strip(["1", "2", "3", "4"], "Quadruple meter: strong, weak, medium, weak.", { highlight: [0, 2] }),
      strip(["1", "2", "3"], "Triple meter: strong, weak, weak.", { highlight: [0] }),
      listen([
        { label: "Four beats", notes: "C5 C4 G4 C4 C5 C4 G4 C4" },
        { label: "Three beats", notes: "C5 C4 C4 C5 C4 C4" },
      ], "The higher note marks the strong beats."),
      rule("Beat = pulse. Tempo = speed. Meter = grouping."),
      deep("Simple meters divide each beat in two (1-and-2-and); compound meters divide it in three (1-la-li 2-la-li), which is what gives 6/8 its rolling feel."),
    ],
    related: ["time-signatures", "note-values", "syncopation"],
    practice: [
      { label: "Keep the pulse (Pulse Gap)", to: "pulse" },
      { label: "Named beats (Beat Lab)", to: "beats" },
    ],
  },
  {
    id: "time-signatures",
    title: "Time signatures",
    category: "rhythm",
    origin: "article",
    summary: "Two stacked numbers at the start of the music: the top says how many beats per bar, the bottom which note value is one beat.",
    terms: ["time-signature"],
    tags: ["4/4", "3/4", "6/8", "2/4", "common time"],
    body: [
      text("4/4 means four beats per bar, each a quarter note. 3/4: three quarter-note beats. 6/8: six eighth notes, usually felt as two beats of three."),
      strip(["4/4", "3/4", "2/4", "6/8", "12/8"], "Common time signatures."),
      steps([
        "Top number: how many to count in each bar.",
        "Bottom number: what gets counted. 4 = quarter note, 8 = eighth note, 2 = half note.",
        "4/4 is also written as C (common time); 2/2 as ¢ (cut time).",
        "In 6/8 and 12/8 count the groups of three: 6/8 feels like two big beats.",
      ]),
      listen([
        { label: "3/4", notes: "C5 E4 E4 C5 E4 E4" },
        { label: "6/8", notes: "C5 E4 E4 G4 E4 E4", beats: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5] },
      ], "3/4 has three beats; 6/8 has two beats, each split in three."),
      remember("3/4 counts “1 2 3”; 6/8 counts “1-la-li 2-la-li”."),
    ],
    related: ["beat-tempo-meter", "note-values"],
    practice: [{ label: "Beats in 6/8 and swing (Beat Lab)", to: "beats" }],
  },
  {
    id: "note-values",
    title: "Note values and rests",
    category: "rhythm",
    origin: "article",
    summary: "A note's shape says how long it lasts, relative to the beat. Each step down the family halves the length.",
    tags: ["whole note", "half note", "quarter note", "eighth note", "sixteenth", "dotted", "rest"],
    body: [
      text("Note values are fractions: a whole note splits into two halves, four quarters, eight eighths, sixteen sixteenths. Rests have the same family of lengths for silence."),
      strip(["Whole 4", "Half 2", "Quarter 1", "Eighth ½", "Sixteenth ¼"], "Beats each note lasts in 4/4."),
      steps([
        "Hollow head, no stem: whole note. Hollow with a stem: half. Filled with a stem: quarter.",
        "Each flag (or beam) halves it again: one flag = eighth, two = sixteenth.",
        "A dot adds half the note's value: a dotted half = 3 beats, a dotted quarter = 1½.",
        "A tie joins two notes into one longer sound across a beat or a barline.",
      ]),
      listen([
        { label: "Halves", notes: "C4 C4", beats: [2, 2] },
        { label: "Quarters", notes: "C4 C4 C4 C4" },
        { label: "Eighths", notes: "C4 C4 C4 C4 C4 C4 C4 C4", beats: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5] },
        { label: "Dotted rhythm", notes: "C4 C4 C4 C4", beats: [1.5, 0.5, 1.5, 0.5] },
      ], "The same note in different lengths."),
      rule("Lengths are relative to the beat; the tempo decides how long a beat is in seconds."),
    ],
    related: ["beat-tempo-meter", "time-signatures", "syncopation"],
    practice: [{ label: "Rhythm practice (GROOVE)", to: "groove" }],
  },
  {
    id: "syncopation",
    title: "Syncopation",
    category: "rhythm",
    origin: "article",
    summary: "Syncopation puts accents where the beat doesn't: on weak beats or between beats. It only works because you still feel the steady beat underneath.",
    terms: ["syncopation"],
    tags: ["off-beat", "groove", "anticipation", "push"],
    body: [
      text("Clap on 1 and 3 and it feels square; clap on the “and” between beats and it feels pushed and lively. That surprise against a steady pulse is syncopation."),
      steps([
        "Off-beat accents: stress the “and” (1 AND 2 AND).",
        "Anticipation: a note arrives just before the beat it belongs to and holds through it.",
        "Backbeat: accents on 2 and 4, the basis of rock, pop and soul.",
      ]),
      strip(["1", "&", "2", "&", "3", "&", "4", "&"], "A common syncopated pattern: accents on 1, the “and” of 2, and 4.", { highlight: [0, 3, 6] }),
      listen([
        { label: "On the beat", notes: "C4 C4 C4 C4" },
        { label: "Syncopated", notes: "C4 C4 C4 C4", beats: [1.5, 1, 0.5, 1] },
      ], "The second clip lands its notes between the beats."),
    ],
    related: ["beat-tempo-meter", "note-values"],
    practice: [{ label: "Backbeat, clave and more (Beat Lab)", to: "beats" }],
  },
];

export const FORM_ARTICLES: WikiArticle[] = [
  {
    id: "phrases-and-cadences",
    title: "Phrases and cadences",
    category: "form",
    origin: "article",
    summary: "Music is built from phrases, like sentences, and each ends with a cadence, like punctuation: a full stop, a comma, or a surprise.",
    terms: ["cadence", "phrase-form"],
    tags: ["authentic cadence", "half cadence", "plagal", "deceptive", "question and answer"],
    body: [
      text("Sing any song and you'll find places to breathe: those are phrase endings. The chords at those points, the cadences, decide whether the music sounds finished or not yet."),
      steps([
        "Authentic cadence, V → I: the full stop. Sounds finished.",
        "Half cadence, ending on V: the comma or question mark. Sounds open.",
        "Plagal cadence, IV → I: the soft ending often sung as “amen”.",
        "Deceptive cadence, V → vi: sets up the full stop, then swerves.",
      ]),
      listen([
        { label: "Authentic V→I", notes: "B3 D4 G4", together: true },
        { label: "I", notes: "C4 E4 G4 C5", together: true },
      ], "Authentic: G to C."),
      listen([
        { label: "Plagal IV→I", notes: "C4 F4 A4", together: true },
        { label: "I", notes: "C4 E4 G4", together: true },
      ], "Plagal: F to C."),
      listen([
        { label: "Deceptive V", notes: "B3 D4 G4", together: true },
        { label: "→ vi", notes: "C4 E4 A4", together: true },
      ], "Deceptive: G to A minor instead of C."),
      rule("Two phrases often pair up: the first ends with a half cadence (question), the second with an authentic cadence (answer). Together they form a period."),
    ],
    related: ["dominant-function", "chord-progressions", "song-form", "motif-and-development"],
    practice: [{ label: "Chords of a key (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key" } }],
  },
  {
    id: "motif-and-development",
    title: "Motifs and how they develop",
    category: "form",
    origin: "article",
    summary: "A motif is a short idea, a few notes or a rhythm, that a piece keeps coming back to. Changing it a little each time is how melodies grow.",
    terms: ["motif"],
    tags: ["idea", "sequence", "repetition", "variation", "melody writing", "song building"],
    body: [
      text("Memorable music repeats. A short motif heard again (exactly, or slightly changed) gives a listener something to hold on to."),
      steps([
        "Repeat it exactly: builds familiarity.",
        "Sequence: the same shape starting on another note.",
        "Invert it: the same intervals going the other way.",
        "Change the rhythm: same notes, new timing (longer = augmentation, shorter = diminution).",
        "Fragment it: keep only the first few notes and build on them.",
      ]),
      staff("C4 D4 E4 C4", "A four-note motif."),
      staff("D4 E4 F4 D4", "In sequence, one step higher."),
      staff("C4 B3 A3 C4", "Inverted: the steps go down instead of up."),
      listen([
        { label: "Motif", notes: "C4 D4 E4 C4" },
        { label: "Sequence", notes: "D4 E4 F4 D4" },
        { label: "Inversion", notes: "C4 B3 A3 C4" },
        { label: "New rhythm", notes: "C4 D4 E4 C4", beats: [0.5, 0.5, 1, 2] },
      ]),
      rule("Repetition makes it memorable; variation keeps it interesting. Most good melodies are mostly repetition."),
    ],
    related: ["phrases-and-cadences", "song-form", "improvising-with-chord-tones"],
    practice: [{ label: "Sing a phrase back", to: "sing" }],
  },
  {
    id: "song-form",
    title: "Song form",
    category: "form",
    origin: "article",
    summary: "Songs are built from sections that repeat and contrast: verse, chorus, bridge; or older shapes like AABA and the 12-bar blues.",
    tags: ["verse", "chorus", "bridge", "AABA", "12-bar blues", "structure", "song building"],
    body: [
      text("Form is the map of a piece: which sections there are and in what order. Labelling sections with letters (A, B …) shows what repeats."),
      steps([
        "Verse: the story; music repeats, words change.",
        "Chorus: the hook; music and words repeat, usually the high point.",
        "Pre-chorus: builds tension into the chorus. Bridge: a contrasting section, often near the end.",
        "AABA (32-bar form): three similar sections around a contrasting B, common in older standards.",
        "12-bar blues: I I I I · IV IV I I · V IV I I (a common variant uses V in bar 12 to lead back).",
      ]),
      strip(["Intro", "Verse", "Chorus", "Verse", "Chorus", "Bridge", "Chorus"], "A typical verse–chorus song.", { highlight: [2, 4, 6] }),
      strip(["I", "I", "I", "I", "IV", "IV", "I", "I", "V", "IV", "I", "I"], "12-bar blues, one numeral per bar.", { highlight: [4, 8] }),
      staff("C4 E4 G4 Bb4", "C7, the I chord of a blues in C: a blues often makes all three of its chords dominant 7ths.", { together: true }),
      listen([
        { label: "I7 C7", notes: "C4 E4 G4 Bb4", together: true },
        { label: "IV7 F7", notes: "C4 Eb4 F4 A4", together: true },
        { label: "V7 G7", notes: "B3 D4 F4 G4", together: true },
      ], "The three chords of a 12-bar blues in C."),
      rule("Contrast comes from changing at least one thing: melody, chords, rhythm, register or density."),
      deep("Song building in practice: write one motif, turn it into a phrase, pair phrases into a section, then contrast that section with a new one. The chorus is usually the section built most directly around the motif."),
    ],
    related: ["phrases-and-cadences", "chord-progressions", "motif-and-development", "scale/blues"],
    practice: [{ label: "Play along with a score", to: "sheet" }],
  },
];

