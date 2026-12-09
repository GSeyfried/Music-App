// A short lesson per Theory topic, opened in the explanation panel (“Lesson” on the page).
// Content only — glossary terms are linked automatically by the panel.

import type { ExplainDoc } from "../explain/types";
import type { TheoryTopic } from "../settings/registry";

const p = (letter: "C" | "D" | "E" | "F" | "G" | "A" | "B", octave: number, alter = 0) => ({ letter, alter, octave });

export const LESSONS: Record<TheoryTopic, ExplainDoc> = {
  notes: {
    id: "lesson:notes",
    title: "Reading notes",
    source: "Theory · Lesson",
    blocks: [
      { kind: "text", mode: "quick", text: "Every line and every space of the staff is one letter, going up the alphabet A–G and starting again." },
      { kind: "steps", mode: "steps", steps: [
        "Find the clef: treble (G) clef curls around the G line; bass (F) clef's dots sit around the F line.",
        "Count up or down from a line you know, one letter per line or space.",
        "Beyond the five lines, keep counting through ledger lines.",
        "Add the accidental: ♯ is the next key to the right, ♭ the next key to the left.",
        "The octave number changes at every C: middle C is C4.",
      ] },
      { kind: "mnemonic", mode: "steps", text: "Treble lines E G B D F “Every Good Boy Does Fine”, spaces F A C E. Bass lines G B D F A “Good Boys Do Fine Always”, spaces A C E G “All Cows Eat Grass”." },
      { kind: "strip", mode: "visual", cells: ["E4", "F4", "G4", "A4", "B4", "C5", "D5", "E5", "F5"], highlight: [0, 2, 4, 6, 8], caption: "Treble staff bottom to top: lines highlighted, spaces between." },
      { kind: "staff", mode: "visual", pitches: [p("E", 4), p("G", 4), p("B", 4), p("D", 5), p("F", 5)], simultaneous: false, clef: "treble", caption: "The five treble lines: E G B D F." },
      { kind: "rule", mode: "quick", text: "Landmarks speed you up: middle C (C4) between the staves, treble G (2nd line), bass F (4th line)." },
      { kind: "text", mode: "deep", text: "Accidentals never move a note to another line or space — that's why E♯ sits on the E line even though it sounds like F. The letter is where it's written; the accidental is which key you press." },
      { kind: "listen", mode: "listen", clips: [{ label: "Treble lines", midis: [64, 67, 71, 74, 77], simultaneous: false, role: "context" }, { label: "Middle C", midis: [60], simultaneous: false, role: "context" }] },
    ],
  },
  intervals: {
    id: "lesson:intervals",
    title: "Naming intervals",
    source: "Theory · Lesson",
    blocks: [
      { kind: "text", mode: "quick", text: "An interval has a number (count the letters) and a quality (count the half steps)." },
      { kind: "steps", mode: "steps", steps: [
        "Count letters from the lower note to the upper, counting both ends: C–D–E is 3 letters, a 3rd.",
        "Count half steps (every key, black and white): C to E is 4.",
        "Compare with the reference size: 3rds are major at 4, minor at 3.",
        "Unisons, 4ths, 5ths and octaves are perfect (0, 5, 7, 12); one more is augmented, one fewer diminished.",
        "2nds, 3rds, 6ths and 7ths are major (2, 4, 9, 11) or minor (one fewer); beyond those, augmented or diminished.",
      ] },
      { kind: "strip", mode: "visual", cells: ["P1 · 0", "m2 · 1", "M2 · 2", "m3 · 3", "M3 · 4", "P4 · 5", "A4/d5 · 6", "P5 · 7", "m6 · 8", "M6 · 9", "m7 · 10", "M7 · 11", "P8 · 12"], caption: "Common intervals and their half steps." },
      { kind: "rule", mode: "quick", text: "Letters first, then half steps. The letters tell you which name is written when two intervals sound the same (A4 vs d5)." },
      { kind: "mnemonic", mode: "steps", text: "Hear them by song openings you know: a perfect 4th starts many anthems and wedding marches; a perfect 5th sounds open and hollow; a minor 3rd sounds sad, a major 3rd bright." },
      { kind: "text", mode: "deep", text: "Turning an interval upside down (inversion) gives numbers adding to 9 (3rd ↔ 6th, 4th ↔ 5th) and swaps major ↔ minor, augmented ↔ diminished; perfect stays perfect." },
      { kind: "listen", mode: "listen", clips: [{ label: "Major 3rd", midis: [60, 64], simultaneous: false, role: "context" }, { label: "Minor 3rd", midis: [60, 63], simultaneous: false, role: "context" }, { label: "Perfect 5th", midis: [60, 67], simultaneous: false, role: "context" }] },
    ],
  },
  scales: {
    id: "lesson:scales",
    title: "Building scales",
    source: "Theory · Lesson",
    blocks: [
      { kind: "text", mode: "quick", text: "A scale starts on its tonic and follows a fixed pattern of whole (W) and half (H) steps up to the octave." },
      { kind: "steps", mode: "steps", steps: [
        "Write the letters from the tonic to its octave, each letter once (for seven-note scales).",
        "Apply the step pattern, adding ♯ or ♭ where a step needs to be bigger or smaller.",
        "Major: W W H W W W H. Natural minor: W H W W H W W.",
        "Harmonic minor raises the 7th (a leading tone); melodic minor raises the 6th and 7th going up.",
      ] },
      { kind: "strip", mode: "visual", cells: ["C", "D", "E", "F", "G", "A", "B", "C"], gaps: ["W", "W", "H", "W", "W", "W", "H"], caption: "C major: the half steps fall between E–F and B–C." },
      { kind: "strip", mode: "visual", cells: ["G", "A", "B", "C", "D", "E", "F♯", "G"], gaps: ["W", "W", "H", "W", "W", "W", "H"], highlight: [6], caption: "G major: the same pattern needs F♯." },
      { kind: "rule", mode: "quick", text: "Same pattern, any tonic: the accidentals change from key to key so the pattern stays the same." },
      { kind: "text", mode: "deep", text: "Modes reuse the major scale's notes from another degree: D dorian is C major from D. Each mode has a character note (dorian's raised 6th, lydian's raised 4th, mixolydian's lowered 7th)." },
      { kind: "listen", mode: "listen", clips: [{ label: "C major", midis: [60, 62, 64, 65, 67, 69, 71, 72], simultaneous: false, role: "context" }, { label: "A natural minor", midis: [57, 59, 60, 62, 64, 65, 67, 69], simultaneous: false, role: "context" }, { label: "A harmonic minor", midis: [57, 59, 60, 62, 64, 65, 68, 69], simultaneous: false, role: "context" }] },
    ],
  },
  chords: {
    id: "lesson:chords",
    title: "Chords and inversions",
    source: "Theory · Lesson",
    blocks: [
      { kind: "text", mode: "quick", text: "A triad is three notes stacked in thirds: root, 3rd, 5th. The root names the chord; the bass note decides the inversion." },
      { kind: "steps", mode: "steps", steps: [
        "Stack the notes in thirds (every other letter): C E G.",
        "The bottom of the stack is the root: C.",
        "Check the 3rd above the root: major 3rd (4 half steps) = major, minor 3rd (3) = minor.",
        "Check the 5th: perfect (7) is normal, diminished (6) makes it diminished, augmented (8) augmented.",
        "Now look at the lowest sounding note: root = root position, 3rd = 1st inversion, 5th = 2nd inversion, 7th = 3rd inversion.",
      ] },
      { kind: "strip", mode: "visual", cells: ["C (root)", "E (3rd)", "G (5th)"], gaps: ["M3", "m3"], caption: "C major: a major 3rd then a minor 3rd." },
      { kind: "strip", mode: "visual", cells: ["C (root)", "E♭ (♭3rd)", "G (5th)"], gaps: ["m3", "M3"], caption: "C minor: the thirds swap." },
      { kind: "staff", mode: "visual", pitches: [p("E", 4), p("G", 4), p("C", 5)], simultaneous: true, clef: "treble", caption: "C/E — first inversion: E in the bass, still a C major chord." },
      { kind: "rule", mode: "quick", text: "Same notes, same name — whatever order they're in. Only the bass changes the inversion (and the slash: C/E)." },
      { kind: "mnemonic", mode: "steps", text: "Seventh chords add another third: C7 = C E G B♭ (dominant), Cmaj7 = C E G B, Cm7 = C E♭ G B♭." },
      { kind: "listen", mode: "listen", clips: [{ label: "C major", midis: [60, 64, 67], simultaneous: true, role: "context" }, { label: "C minor", midis: [60, 63, 67], simultaneous: true, role: "context" }, { label: "C/E", midis: [64, 67, 72], simultaneous: true, role: "context" }] },
    ],
  },
};
