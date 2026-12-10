// Articles that connect scales, chords, arpeggios and keys (REQUESTS #14 step 2): the
// learner's main pain was that these felt like separate topics. Every chord example here is
// computed from the same scale spelling Theory uses (scaleChords over spellScaleFromPc).

import { formatName, spellScaleFromPc } from "../../music/spelling";
import { SCALE_INTERVALS } from "../../practice/scales";
import { scaleChords } from "../scaleChords";
import type { WikiArticle } from "../types";
import { deep, keys, listen, remember, rule, staff, steps, strip, text } from "./build";
import type { ExplainBlock } from "../../explain/types";

const C_MAJOR = spellScaleFromPc(60, "major", SCALE_INTERVALS.major, false);
const A_HARMONIC = spellScaleFromPc(57, "harmonicMinor", SCALE_INTERVALS.harmonicMinor, false);
const C_TRIADS = scaleChords(C_MAJOR);
const C_SEVENTHS = scaleChords(C_MAJOR, true);
const A_MINOR_TRIADS = scaleChords(A_HARMONIC);

/** One listen button per chord of a scale, playable one after the other. */
function chordClips(chords: ReturnType<typeof scaleChords>, caption: string): ExplainBlock {
  return { kind: "listen", mode: "listen", caption, clips: chords.map((c) => ({ label: `${c.numeral} ${c.symbol}`, midis: c.midis, simultaneous: true, role: "context" as const })) };
}

export const CONNECT_ARTICLES: WikiArticle[] = [
  {
    id: "how-it-fits",
    title: "Scales, chords and keys: how they fit together",
    category: "harmony",
    origin: "article",
    summary: "A key is a family of notes (its scale). Chords are built from that family by stacking every other note. An arpeggio is one of those chords spread out in time, and a melody moves between chord tones using the other scale notes.",
    tags: ["overview", "start here", "connect", "big picture"],
    body: [
      text("Scales, chords and arpeggios are three views of the same notes. Learn them as one family, not as separate topics."),
      steps([
        "Pick a key: C major. Its scale is C D E F G A B — that's the whole family of notes.",
        "Stack every other note of the scale on any degree and you get a chord: C E G (degree 1) is the C major triad, the I chord.",
        "Do that on every degree and you get the seven chords of the key: C Dm Em F G Am B°.",
        "Play a chord one note at a time and it's an arpeggio: C E G C. Same notes, different timing.",
        "A melody over the C chord leans on C, E and G (chord tones) and passes through D, F, A and B (scale tones) to get between them.",
      ]),
      strip(C_MAJOR.map(formatName), "C major: the family of notes. Every other note from C gives the C chord.", { highlight: [0, 2, 4] }),
      staff("C4 D4 E4 F4 G4 A4 B4 C5", "The C major scale."),
      staff("C4 E4 G4", "Every other note from C, played together: the C major chord (I).", { together: true }),
      staff("C4 E4 G4 C5", "The same chord one note at a time: a C major arpeggio."),
      keys("C4 E4 G4", "Chord tones (highlighted) inside the scale.", "D4 F4 A4 B4"),
      listen([
        { label: "Scale", notes: "C4 D4 E4 F4 G4 A4 B4 C5" },
        { label: "Chord", notes: "C4 E4 G4", together: true },
        { label: "Arpeggio", notes: "C4 E4 G4 C5" },
        { label: "Melody on the chord", notes: "E4 D4 C4 D4 E4 G4 E4 C4" },
      ], "Scale, chord, arpeggio, and a melody that uses all three."),
      rule("Same key → same notes. The scale is the pool, chords are stacks from the pool, arpeggios are chords in time."),
      deep("Why every other note? Skipping one scale note at a time stacks 3rds, and stacked 3rds are what make the common chords. Neighbouring notes (2nds) would clash; every other note blends."),
    ],
    related: ["diatonic-harmony", "arpeggios", "chord-tones-and-scale-tones", "keys-and-key-signatures", "lesson/scales", "lesson/chords"],
    practice: [
      { label: "Build scales in Theory", to: "theory", topic: "scales" },
      { label: "Chords of C major in Theory", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key", "practice.theory.chordKeyTonic": "C", "practice.theory.chordKeyMode": "major" } },
      { label: "Sing scales and arpeggios", to: "scales", params: { scaleId: "scale:0:major" } },
    ],
  },
  {
    id: "diatonic-harmony",
    title: "Chords from a scale (diatonic harmony)",
    category: "harmony",
    origin: "article",
    summary: "Stack every other note of a scale on each of its degrees and you get the key's chords. In every major key the pattern is the same: I ii iii IV V vi vii°.",
    terms: ["diatonic", "roman-numeral"],
    tags: ["diatonic chords", "chords in a key", "roman numerals", "harmonised scale", "scale degrees"],
    body: [
      text("Every scale degree can be the root of a chord. Build each chord from the scale's own notes (every other note) and you get the diatonic chords of the key."),
      steps([
        "Write the scale: C D E F G A B.",
        "On each note, take it, skip one, take one, skip one, take one: C-E-G, D-F-A, E-G-B …",
        "Measure the thirds to name each chord: a major 3rd at the bottom = major, a minor 3rd = minor; two minor 3rds = diminished.",
        "Number them with Roman numerals from the scale degree: upper case for major, lower case for minor, ° for diminished.",
      ]),
      strip(C_TRIADS.map((c) => c.numeral), "Every major key: I ii iii IV V vi vii°."),
      strip(C_TRIADS.map((c) => c.symbol), "In C major."),
      chordClips(C_TRIADS, "The seven triads of C major. Hear how vii° sounds tense and I sounds like home."),
      staff("C4 E4 G4", "I — C major: the home chord (tonic).", { together: true }),
      staff("F4 A4 C5", "IV — F major (subdominant).", { together: true }),
      staff("G4 B4 D5", "V — G major (dominant): its B is the leading tone.", { together: true }),
      keys("D4 F4 A4", "ii — D minor uses only white keys: every C major chord stays inside the C major scale.", "C4 E4 G4 B4"),
      rule("Major keys: major on 1, 4, 5; minor on 2, 3, 6; diminished on 7. The pattern moves with the key, so a numeral means the same job in any key."),
      text("Minor keys usually borrow the raised 7th from harmonic minor so that V is major and pulls home:", "steps"),
      strip(A_MINOR_TRIADS.map((c) => `${c.numeral} ${c.symbol}`), "A minor with the raised 7th (G♯): i ii° III+ iv V VI vii°. Classical harmony mostly uses natural minor's III (C) and harmonic minor's V (E)."),
      chordClips(A_MINOR_TRIADS.filter((c) => [0, 3, 4].includes(c.degree)), "i – iv – V in A minor: the G♯ in E major makes V pull to i."),
      strip(C_SEVENTHS.map((c) => `${c.numeral} ${c.symbol}`), "Add one more third and every degree gets a seventh chord."),
      remember("Major-key quality pattern: “M m m M M m dim” — major, minor, minor, major, major, minor, diminished."),
      deep("Why does the pattern never change? Every major scale has the same steps (W W H W W W H), so the thirds stacked on each degree always come out the same size. Only the letter names change from key to key."),
    ],
    related: ["how-it-fits", "chord-progressions", "dominant-function", "scale/major", "chords/triad", "chords/seventh"],
    practice: [
      { label: "Chords of C major (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key", "practice.theory.chordKeyTonic": "C", "practice.theory.chordKeyMode": "major" } },
      { label: "Chords of A minor (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key", "practice.theory.chordKeyTonic": "A", "practice.theory.chordKeyMode": "minor" } },
    ],
  },
  {
    id: "arpeggios",
    title: "Arpeggios: chords one note at a time",
    category: "harmony",
    origin: "article",
    summary: "An arpeggio is a chord whose notes are played one after another. It's still the same chord: same notes, same name, same function.",
    terms: ["arpeggio"],
    tags: ["broken chord", "arpeggio", "chord tones", "singing chords"],
    body: [
      text("Play C, E and G together and you hear a chord. Play them one after another and you hear an arpeggio of the same chord."),
      steps([
        "Find the chord tones: root, 3rd, 5th (and 7th for a seventh chord).",
        "Play them in order from the root up, then add the root an octave higher.",
        "Come back down the same way, or start from another chord tone (an inverted arpeggio).",
        "Change the chord quality and the arpeggio changes with it: C E G is major, C E♭ G minor.",
      ]),
      staff("C4 E4 G4 C5", "C major arpeggio: 1 3 5 8."),
      staff("A3 C4 E4 A4", "A minor arpeggio: 1 ♭3 5 8."),
      staff("G3 B3 D4 F4 G4", "G7 arpeggio: 1 3 5 ♭7 8."),
      keys("C4 E4 G4 C5", "The same keys as the C major chord, played in turn."),
      listen([
        { label: "C chord", notes: "C4 E4 G4", together: true },
        { label: "C arpeggio", notes: "C4 E4 G4 C5 G4 E4 C4" },
        { label: "Am arpeggio", notes: "A3 C4 E4 A4 E4 C4 A3" },
        { label: "G7 arpeggio", notes: "G3 B3 D4 F4 G4 F4 D4 B3 G3" },
      ]),
      rule("An arpeggio skips every other scale note — that's why its shape on the staff is line-line-line or space-space-space."),
      deep("Arpeggios connect scales and chords: a scale walks through every note of the key, an arpeggio jumps between only the chord tones. Practising both over the same key trains your ear to hear which notes belong to the chord."),
    ],
    related: ["how-it-fits", "chords/triad", "chord-tones-and-scale-tones", "term/inversion"],
    practice: [
      { label: "Sing arpeggios (Scales & arpeggios)", to: "scales" },
      { label: "Chord spelling in Theory", to: "theory", topic: "chords" },
    ],
  },
  {
    id: "chord-tones-and-scale-tones",
    title: "Chord tones and scale tones",
    category: "harmony",
    origin: "article",
    summary: "Over any chord, the notes of the key split in two: chord tones (stable, good places to land) and the other scale tones (movement between them).",
    terms: ["chord-tone", "non-chord-tone"],
    tags: ["melody", "passing tone", "neighbour tone", "target notes", "chord tones"],
    body: [
      text("Hold a C chord. Of the seven notes of C major, three are in the chord (C E G) and four are not (D F A B). The chord tones sound settled; the others sound like they're going somewhere."),
      steps([
        "Find the chord tones of the chord under the melody.",
        "On strong beats, melodies usually sit on a chord tone.",
        "Between them, a passing tone steps from one chord tone to the next (C – D – E).",
        "A neighbour tone steps away and comes back (E – F – E).",
        "When the chord changes, the chord tones change: over G, the stable notes become G B D.",
      ]),
      keys("C4 E4 G4", "Over C: chord tones highlighted, other scale tones shown lighter.", "D4 F4 A4 B4"),
      keys("G3 B3 D4", "Over G: different chord tones, same scale.", "C4 E4 F4 A3"),
      staff("C4 D4 E4 F4 E4", "Over C: C and E are chord tones; D passes between them, F is a neighbour to E."),
      listen([
        { label: "C chord", notes: "C3 E3 G3", together: true },
        { label: "Melody on C", notes: "C4 D4 E4 F4 E4", beats: [1, 1, 1, 1, 2] },
        { label: "G chord", notes: "G2 B2 D3", together: true },
        { label: "Melody on G", notes: "B3 C4 D4 C4 B3", beats: [1, 1, 1, 1, 2] },
      ], "Play the chord, then the melody: hear which notes rest and which move."),
      rule("Chord tones = where a phrase can rest. Other scale tones = how it gets there."),
      deep("This is why scales and chords belong together: the scale gives you every note that fits the key; the chord tells you which of those notes are stable right now. Improvisers aim for chord tones on strong beats and use scale tones to connect them."),
    ],
    related: ["how-it-fits", "arpeggios", "improvising-with-chord-tones", "suspensions", "ornaments"],
    practice: [
      { label: "Hear chords in Theory", to: "theory", topic: "chords" },
      { label: "Sing it back a melody", to: "sing" },
    ],
  },
  {
    id: "keys-and-key-signatures",
    title: "Keys and key signatures",
    category: "scales",
    origin: "article",
    summary: "A key is a home note plus its scale. The key signature lists that scale's sharps or flats once, at the start of every line, so you don't have to write them on every note.",
    terms: ["key-signature", "circle-of-fifths"],
    tags: ["key", "sharps", "flats", "circle of fifths", "relative minor"],
    body: [
      text("“In G major” means: G is home, and the notes come from the G major scale, G A B C D E F♯. The F♯ is the only black key, so G major's key signature is one sharp, on the F line."),
      steps([
        "Sharps are always added in the order F C G D A E B; flats in the order B E A D G C F.",
        "Sharp keys: the major key is a half step above the last sharp (F♯ → G major).",
        "Flat keys: the major key is the second-to-last flat (B♭ E♭ → B♭ major). One flat is F major.",
        "Each major key shares its signature with a minor key three half steps lower: its relative minor (G major / E minor).",
      ]),
      strip(["C", "G", "D", "A", "E", "B", "F♯"], "Up the circle of fifths: each key adds one sharp (0 to 6).", { gaps: ["+♯", "+♯", "+♯", "+♯", "+♯", "+♯"] }),
      strip(["C", "F", "B♭", "E♭", "A♭", "D♭", "G♭"], "Down the circle: each key adds one flat (0 to 6).", { gaps: ["+♭", "+♭", "+♭", "+♭", "+♭", "+♭"] }),
      staff("G4 A4 B4 C5 D5 E5 F#5 G5", "G major: the same step pattern as C major needs F♯."),
      keys("G4 A4 B4 C5 D5 E5 F#5", "G major on the keyboard: one black key."),
      listen([
        { label: "C major", notes: "C4 D4 E4 F4 G4 A4 B4 C5" },
        { label: "G major", notes: "G4 A4 B4 C5 D5 E5 F#5 G5" },
        { label: "E minor (relative)", notes: "E4 F#4 G4 A4 B4 C5 D5 E5" },
      ]),
      remember("Sharps: “Father Charles Goes Down And Ends Battle”. Flats: the same backwards, “Battle Ends And Down Goes Charles' Father”."),
      rule("Neighbours on the circle of fifths share six of their seven notes, which is why moving to a neighbouring key sounds smooth."),
      deep("Why fifths? Start a major scale on its own 5th degree and only one note has to change (the 4th is raised) to keep the W W H W W W H pattern. So each step up a fifth adds exactly one sharp."),
    ],
    related: ["term/relative-key", "term/accidental", "scale/major", "diatonic-harmony", "modes"],
    practice: [
      { label: "Scales in many keys (Theory)", to: "theory", topic: "scales" },
      { label: "Chords of G major (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key", "practice.theory.chordKeyTonic": "G", "practice.theory.chordKeyMode": "major" } },
    ],
  },
  {
    id: "chord-progressions",
    title: "Common chord progressions",
    category: "harmony",
    origin: "article",
    summary: "A handful of chord orders, written as Roman numerals, power a huge amount of music. Numerals let you play the same progression in any key.",
    terms: ["chord-progression"],
    tags: ["progression", "I IV V", "ii V I", "pop progression", "song building"],
    body: [
      text("A progression is a path away from home and back. Written as numerals it's a recipe that works in every key."),
      steps([
        "I – IV – V – I: the classic away-and-home; folk, rock and roll, hymns.",
        "I – V – vi – IV: the most common pop loop of recent decades.",
        "ii – V – I: the core move of jazz; each chord's root falls a fifth to the next.",
        "I – vi – IV – V: the “doo-wop” loop of 1950s ballads.",
      ]),
      strip(["I", "IV", "V", "I"], "In C: C – F – G – C."),
      listen(
        [
          { label: "I C", notes: "C4 E4 G4", together: true },
          { label: "IV F", notes: "C4 F4 A4", together: true },
          { label: "V G", notes: "B3 D4 G4", together: true },
          { label: "I C", notes: "C4 E4 G4", together: true },
        ],
        "I – IV – V – I with smooth voice leading (press “One after the other”).",
      ),
      listen(
        [
          { label: "I C", notes: "C4 E4 G4", together: true },
          { label: "V G", notes: "B3 D4 G4", together: true },
          { label: "vi Am", notes: "C4 E4 A4", together: true },
          { label: "IV F", notes: "C4 F4 A4", together: true },
        ],
        "I – V – vi – IV.",
      ),
      listen(
        [
          { label: "ii7 Dm7", notes: "D3 F3 A3 C4", together: true },
          { label: "V7 G7", notes: "G2 F3 B3 D4", together: true },
          { label: "Imaj7 Cmaj7", notes: "C3 E3 G3 B3", together: true },
        ],
        "ii7 – V7 – Imaj7 in C.",
      ),
      rule("Roots that fall by a fifth (G → C, D → G) sound like strong forward motion; that's the engine of V – I and ii – V – I."),
      deep("Voice leading: in the examples above, each chord keeps its common notes and moves the others by step. Chords from the same key share notes, which is why diatonic progressions sound connected."),
    ],
    related: ["diatonic-harmony", "dominant-function", "phrases-and-cadences", "song-form"],
    practice: [{ label: "Chords of a key (Theory)", to: "theory", topic: "chords", settings: { "practice.theory.chordSource": "key" } }],
  },
  {
    id: "improvising-with-chord-tones",
    title: "First steps in improvising",
    category: "harmony",
    origin: "article",
    summary: "Improvising is choosing notes in real time. Start small: a few notes that fit, a short idea, and chord tones to land on.",
    tags: ["improvisation", "improvise", "solo", "pentatonic", "call and response"],
    body: [
      text("You don't need every scale to start. Pick a small set of notes that can't clash, make a short idea, and land it on a chord tone."),
      steps([
        "Use a pentatonic scale first: no half steps, so no note sounds wrong over the key's main chords.",
        "Sing or play a short motif (3–5 notes) and repeat it with a small change.",
        "Leave space. Rests make phrases; call and answer like a conversation.",
        "End phrases on a chord tone of the chord underneath; it sounds intentional.",
        "Then add the other scale notes as passing tones between chord tones.",
      ]),
      keys("C4 D4 E4 G4 A4", "C major pentatonic: five safe notes over C, F, G and Am."),
      listen([
        { label: "Idea", notes: "E4 G4 A4 G4", beats: [1, 1, 1, 2] },
        { label: "Answer", notes: "E4 D4 C4", beats: [1, 1, 3] },
        { label: "Idea moved up", notes: "G4 A4 C5 A4", beats: [1, 1, 1, 2] },
      ], "A call, an answer that lands on the tonic, and the call again a step higher."),
      rule("Fewer notes, more rhythm: a strong rhythm with three notes beats a scale run with no shape."),
    ],
    related: ["scale/majorPentatonic", "scale/minorPentatonic", "chord-tones-and-scale-tones", "motif-and-development"],
    practice: [
      { label: "Sing the major pentatonic", to: "scales", params: { scaleId: "scale:0:majorPentatonic" } },
      { label: "A minor pentatonic in the Library", to: "library", item: "scale:9:minorPentatonic" },
    ],
  },
];
