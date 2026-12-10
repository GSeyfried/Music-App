// Learning paths (REQUESTS #19 hooks): an ordered walk through wiki articles, each step
// "learn → practise → check". One starter path; the curriculum design itself is PENDING
// (docs/projects/music-theory/WIKI.md › Curriculum hooks).

import type { LearningPath } from "./types";

export const LEARNING_PATHS: LearningPath[] = [
  {
    id: "scales-to-chords",
    title: "From scales to chords",
    summary: "See scales, chords, arpeggios and keys as one family: build a scale, stack its chords, play them as arpeggios, and hear how the dominant pulls home.",
    steps: [
      {
        learn: "lesson/scales",
        practise: { label: "Build major and minor scales (Theory)", to: "theory", topic: "scales", settings: { "practice.theory.scales.kinds": ["major", "naturalMinor"] } },
        check: { question: "Which step pattern makes a major scale?", choices: ["W W H W W W H", "W H W W H W W", "W W W H W W H"], answer: 0, why: "Major is W W H W W W H; W H W W H W W is natural minor, and the third pattern is lydian." },
      },
      {
        learn: "how-it-fits",
        practise: { label: "Sing C major and its arpeggio (Scales & arpeggios)", to: "scales", params: { scaleId: "scale:0:major" } },
        check: { question: "How do you build a chord from a scale?", choices: ["Take every other note", "Take three neighbouring notes", "Take the first, fourth and fifth notes"], answer: 0, why: "Skipping one note each time stacks 3rds: C-E-G from C major." },
      },
      {
        learn: "diatonic-harmony",
        practise: { label: "Chords of C major (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key", "practice.theory.chordKeyTonic": "C", "practice.theory.chordKeyMode": "major" } },
        check: { question: "In any major key, which chord is diminished?", choices: ["vii°", "iii", "IV"], answer: 0, why: "Degree 7's chord has two minor 3rds (B-D-F in C), so it is diminished." },
      },
      {
        learn: "arpeggios",
        practise: { label: "Sing arpeggios (Scales & arpeggios)", to: "scales" },
        check: { question: "An A minor arpeggio uses which notes?", choices: ["A C E", "A C♯ E", "A B C"], answer: 0, why: "A minor = root A, minor 3rd C, perfect 5th E, played one at a time." },
      },
      {
        learn: "chord-tones-and-scale-tones",
        practise: { label: "Hear chords (Theory)", to: "theory", topic: "chords" },
        check: { question: "Over a G chord in C major, which note is a chord tone?", choices: ["B", "C", "F"], answer: 0, why: "G major is G-B-D; C and F are scale tones that move to B or D." },
      },
      {
        learn: "keys-and-key-signatures",
        practise: { label: "Chords of G major (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key", "practice.theory.chordKeyTonic": "G", "practice.theory.chordKeyMode": "major" } },
        check: { question: "Which key has one sharp?", choices: ["G major", "D major", "F major"], answer: 0, why: "G major needs F♯ to keep the major pattern; D has two sharps and F has one flat." },
      },
      {
        learn: "dominant-function",
        practise: { label: "Seventh chords of a key (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key", "practice.theory.chordKeySevenths": true } },
        check: { question: "Why does V7 pull so strongly to I?", choices: ["Its leading tone rises to the tonic and its tritone resolves", "It has the most notes", "It is the loudest chord"], answer: 0, why: "In G7 → C, B rises to C and F falls to E: the tritone B-F closes in." },
      },
    ],
  },
];

export const learningPath = (id: string) => LEARNING_PATHS.find((p) => p.id === id) ?? null;

/** The paths (and step indices) an article appears in. */
export function pathsFor(articleId: string): { path: (typeof LEARNING_PATHS)[number]; step: number }[] {
  return LEARNING_PATHS.flatMap((path) => path.steps.flatMap((s, step) => (s.learn === articleId ? [{ path, step }] : [])));
}

export const stepKey = (pathId: string, step: number) => `${pathId}:${step}`;
