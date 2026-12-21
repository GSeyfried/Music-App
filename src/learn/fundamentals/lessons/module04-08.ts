// Guided Modules 4–8: chords in a key, arpeggios, two hands, rhythm and meter,
// minor keys. Keys: 0 C, 2 D, 4 E, 5 F, 7 G, 9 A, 10 B♭, 3 E♭, 6 F♯.

import type { GuidedModule } from "./types";

const MAJ = { scaleKind: "major" as const };
const MIN = { scaleKind: "naturalMinor" as const };
const HMIN = { scaleKind: "harmonicMinor" as const };

export const MODULES_4_8: GuidedModule[] = [
  {
    number: 4,
    slug: "chords-in-a-key",
    title: "Chords in a key and first progressions",
    intro: "Every key has its own family of seven chords. Learn the family in C, G, F and D, then string the chords into the progressions behind thousands of songs.",
    trainings: [
      {
        slug: "m4-chord-families", letter: "a", title: "The chord family of a key",
        intro: "Stack thirds on each note of the scale, using only that scale's notes. The pattern of qualities never changes: major, minor, minor, major, major, minor, diminished.",
        steps: [
          { id: "diatonic-harmony.all-seven-triads-ascending-through-a-key", ...MAJ, tonic: 0, hands: "right", say: "C first, as a warm-up: C, Dm, Em, F, G, Am, B°. One hand shape, walked up the white keys.", praise: "I ii iii IV V vi vii°. That order is the same in every major key." },
          { id: "diatonic-harmony.all-seven-triads-ascending-through-a-key", ...MAJ, tonic: 7, hands: "right", say: "G major has one sharp, F♯. It shows up in three chords: D (D-F♯-A), Bm (B-D-F♯) and F♯° (F♯-A-C).", praise: "G, Am, Bm, C, D, Em, F♯°: same pattern, one black key.", tip: "Every F in this key is F♯. Find it once and keep your finger ready for it." },
          { id: "diatonic-harmony.all-seven-triads-ascending-through-a-key", ...MAJ, tonic: 5, hands: "right", say: "F major has one flat, B♭. Watch for it in Gm (G-B♭-D), B♭ (B♭-D-F) and E° (E-G-B♭).", praise: "F, Gm, Am, B♭, C, Dm, E°." },
          { id: "diatonic-harmony.all-seven-triads-ascending-through-a-key", ...MAJ, tonic: 2, hands: "right", say: "D major: two sharps, F♯ and C♯. D, Em, F♯m, G, A, Bm, C♯°.", tip: "Slow down on F♯m and C♯°: two black keys close together. Keep the hand forward on the keys." },
          { id: "diatonic-harmony.all-seven-triads-descending", ...MAJ, tonic: 7, hands: "left", say: "Back down the G family with the left hand: fingers 5-3-1 on every chord." },
        ],
      },
      {
        slug: "m4-numerals", letter: "b", title: "Scale, then chords, then numbers",
        intro: "Roman numerals name a chord by its place in the key, so the same progression works in every key. Capitals are major, lowercase minor.",
        steps: [
          { id: "diatonic-harmony.scale-followed-by-corresponding-triads", ...MAJ, tonic: 7, hands: "right", say: "Play the G scale, then a chord on each note. The chord on note 1 is I, on note 4 is IV, on note 5 is V." },
          { id: "diatonic-harmony.scale-followed-by-corresponding-triads", ...MAJ, tonic: 5, hands: "left", say: "Same in F with the left hand. Scale fingering for F left hand: 5-4-3-2-1, 3-2-1." },
          { id: "diatonic-harmony.roman-numeral-recall", ...MAJ, tonic: 0, hands: "right", say: "Now only the numerals show, in C. Count up from C: ii is D minor, vi is A minor, V is G.", praise: "You can read a progression in any key now: count up the scale and build the chord.", tip: "Count on your fingers from the tonic: I is C, so IV is the fourth note, F." },
        ],
      },
      {
        slug: "m4-primary", letter: "c", title: "I, IV and V",
        intro: "The three major chords of a key carry most of its music. Left hand plays the root, right hand the chord.",
        steps: [
          { id: "diatonic-harmony.i-iv-v-primary-chords", ...MAJ, tonic: 0, hands: "both", say: "C, F, G, C. Listen to G: it leans toward C, and landing on C feels like home.", praise: "That lean from V to I is the strongest pull in music." },
          { id: "progressions.I-IV-V-I", ...MAJ, tonic: 7, hands: "both", config: { voicing: "closest" }, say: "G, C, D, G with close inversions in the right hand: the right hand barely moves.", tip: "Keep the common note held. G and C share G; C and D share nothing, so move a step." },
          { id: "progressions.I-IV-V-I", ...MAJ, tonic: 5, hands: "both", config: { voicing: "closest" }, say: "F, B♭, C, F. B♭ is the black key in IV." },
          { id: "progressions.I-IV-V-I", ...MAJ, tonic: 2, hands: "both", config: { voicing: "closest" }, say: "D, G, A, D. F♯ in I, C♯ in V.", praise: "I–IV–V in four keys. That's the blues, folk, and early rock and roll." },
        ],
      },
      {
        slug: "m4-minor-and-dim", letter: "d", title: "The minor chords and the odd one out",
        intro: "ii, iii and vi are the minor chords of a major key. vii° is diminished: two minor thirds, tense and unstable.",
        steps: [
          { id: "diatonic-harmony.ii-iii-vi-minor-chords-in-major-keys", ...MAJ, tonic: 0, hands: "both", say: "Dm, Em, Am. Notice they sound softer and more wistful than C, F and G, though it's the same key." },
          { id: "diatonic-harmony.ii-iii-vi-minor-chords-in-major-keys", ...MAJ, tonic: 7, hands: "both", say: "In G: Am, Bm, Em. Bm has F♯ on top." },
          { id: "diatonic-harmony.diminished-leading-tone-chord", ...MAJ, tonic: 0, hands: "both", say: "B° (B-D-F) to C, then D-F-B to C. B rises a half step to C; F falls a half step to E.", praise: "Two half steps closing in on home: that's why vii° pulls so hard to I.", tip: "Listen for B going up to C on each change. That's the leading tone." },
        ],
      },
      {
        slug: "m4-pop", letter: "e", title: "Pop progressions",
        intro: "Four chords, looped. The same four in a different order give a completely different mood.",
        steps: [
          { id: "progressions.I-V-vi-IV", ...MAJ, tonic: 7, hands: "both", config: { voicing: "closest" }, say: "G, D, Em, C: I–V–vi–IV. You've played it in C; now in G.", praise: "That's the 'four chords' song. You'll hear it everywhere now." },
          { id: "progressions.vi-IV-I-V", ...MAJ, tonic: 5, hands: "both", config: { voicing: "closest" }, say: "Dm, B♭, F, C: the same four chords, starting on vi. Notice it sounds darker, more searching." },
          { id: "progressions.I-vi-IV-V", ...MAJ, tonic: 2, hands: "both", config: { voicing: "closest" }, say: "D, Bm, G, A: the '50s doo-wop progression.", tip: "Bm and D share D and F♯: keep them down and move one finger." },
          { id: "progressions.I-IV-vi-V", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest", texture: "quarters" }, say: "C, F, Am, G in steady quarter notes. Keep the left hand still on each root while the right repeats." },
        ],
      },
      {
        slug: "m4-together", letter: "f", title: "Putting it together",
        intro: "Chord families, numerals and progressions in mixed keys.",
        steps: [
          { id: "diatonic-harmony.random-diatonic-chord-order", ...MAJ, tonic: 7, hands: "both", say: "Chords of G in random order. Read the name, find the root, build it." },
          { id: "progressions.I-vi-ii-V", ...MAJ, tonic: 5, hands: "both", config: { voicing: "closest" }, say: "F, Dm, Gm, C: I–vi–ii–V. The ii chord is a new colour leading into V." },
          { id: "diatonic-harmony.test-this-module", ...MAJ, tonic: 0, hands: "right", say: "A mixed review of chords in a key. It changes every visit.", praise: "Module complete: you know the seven chords of any major key." },
        ],
      },
      {
        slug: "m4-play", letter: "g", title: "Play with it",
        intro: "A progression loops; you choose the rhythm and the voicings.",
        steps: [
          { id: "progressions.I-V-vi-IV", ...MAJ, tonic: 0, hands: "both", free: true, say: "C, G, Am, F loops. Try whole notes, then quarters, then a rhythm of your own. Anything you play counts." },
          { id: "creative.harmonized-improvisation", ...MAJ, tonic: 7, hands: "right", free: true, say: "Free play in G: pick any chords of the family, in any order. End on G and hear it settle." },
        ],
      },
    ],
  },
  {
    number: 5,
    slug: "arpeggios",
    title: "Arpeggios and broken chords",
    intro: "Play a chord one note at a time and it starts to move. Arpeggios turn block chords into accompaniment patterns and flowing lines.",
    trainings: [
      {
        slug: "m5-1-3-5", letter: "a", title: "1-3-5",
        intro: "Root, third, fifth, one after another: the chord you know, spread out in time.",
        steps: [
          { id: "arpeggios.1-3-5", ...MAJ, tonic: 0, hands: "right", say: "C, E, G, one at a time. Fingers 1, 3, 5, the same as the block chord.", praise: "Same chord, now it moves." },
          { id: "arpeggios.1-3-5", ...MAJ, tonic: 7, hands: "right", say: "G, B, D. Let each note ring into the next." },
          { id: "arpeggios.1-3-5", ...MAJ, tonic: 5, hands: "left", say: "Left hand, F: F, A, C with fingers 5, 3, 1." },
          { id: "arpeggios.1-3-5", ...MIN, tonic: 9, hands: "right", say: "A minor: A, C, E. Notice it sounds different, darker, even spread out.", praise: "Major and minor arpeggios: the middle note decides." },
        ],
      },
      {
        slug: "m5-octave", letter: "b", title: "Up to the octave: 1-3-5-8",
        intro: "Add the root on top and the arpeggio spans the whole hand.",
        steps: [
          { id: "arpeggios.1-3-5-8", ...MAJ, tonic: 0, hands: "right", say: "C, E, G, C. Right hand fingers 1-2-3-5: the 4th finger rests.", tip: "Open the hand before you start so the pinky is already over the top C." },
          { id: "arpeggios.1-3-5-8", ...MAJ, tonic: 0, hands: "left", say: "Left hand, C: fingers 5-4-2-1. The 4th finger plays E here, not the 3rd." },
          { id: "arpeggios.1-3-5-8", ...MAJ, tonic: 2, hands: "right", say: "D major: D, F♯, A, D. F♯ falls under finger 2; reach a little forward." },
          { id: "arpeggios.1-3-5-8-5-3-1", ...MAJ, tonic: 7, hands: "right", say: "G, up and back down in eighths: 1-2-3-5-3-2-1. Smooth, no bumps at the top.", praise: "Even up and down: that's the shape behind countless intros." },
        ],
      },
      {
        slug: "m5-patterns", letter: "c", title: "Broken-chord patterns",
        intro: "Reorder the chord notes and you get the classic accompaniment figures.",
        steps: [
          { id: "arpeggios.1-5-3-5", ...MAJ, tonic: 0, hands: "left", say: "C, G, E, G: low, high, middle, high. This is the Alberti bass, all over Mozart.", praise: "The left hand's oldest job: keep the chord moving under a tune.", tip: "Keep the thumb light on the repeated G; the low C is the one to feel." },
          { id: "arpeggios.1-5-8-5", ...MAJ, tonic: 7, hands: "left", say: "G, D, G, D: root, fifth, octave, fifth. A pop and ballad left hand, fingers 5-2-1-2." },
          { id: "arpeggios.1-3-5-3", ...MAJ, tonic: 5, hands: "right", say: "F, A, C, A in the right hand: a rocking figure." },
        ],
      },
      {
        slug: "m5-inversions", letter: "d", title: "Inverted and longer arpeggios",
        intro: "Start an arpeggio on the third or fifth, then carry it across two octaves with the thumb.",
        steps: [
          { id: "arpeggios.inverted-arpeggios", ...MAJ, tonic: 0, hands: "right", say: "Arpeggios from first and second inversion: start on the third or the fifth, same chord.", tip: "Name the bottom note before you play: is it the root, the third or the fifth?" },
          { id: "arpeggios.multi-octave-continuous-arpeggios", ...MAJ, tonic: 0, hands: "right", say: "Two octaves. Right hand C: 1-2-3, thumb under to C, 1-2-3-5. Tuck the thumb early.", praise: "Thumb-under is the move behind every long arpeggio.", tip: "Slide the thumb under while finger 3 holds G, so it arrives on C without a jump." },
          { id: "arpeggios.multi-octave-continuous-arpeggios", ...MAJ, tonic: 0, hands: "left", say: "Left hand, two octaves of C: 5-4-2-1, then finger 4 crosses over to E: 4-2-1." },
        ],
      },
      {
        slug: "m5-progressions", letter: "e", title: "Arpeggios through progressions",
        intro: "The pattern stays the same while the chords change under it.",
        steps: [
          { id: "arpeggios.arpeggios-through-a-chord-progression", ...MAJ, tonic: 0, hands: "right", say: "C, G, Am, F, each as 1-5-8-5. Keep the pattern going and let the chords move.", praise: "A progression and a pattern: that's a whole accompaniment." },
          { id: "arpeggios.arpeggios-through-a-chord-progression", ...MAJ, tonic: 7, hands: "left", say: "Same in G with the left hand: G, D, Em, C. This is where arpeggios usually live." },
          { id: "progressions.I-IV-V-I", ...MAJ, tonic: 5, hands: "right", config: { texture: "broken" }, say: "F, B♭, C, F as broken chords. Each chord spreads out in time." },
        ],
      },
      {
        slug: "m5-hands", letter: "f", title: "Hands together",
        intro: "Same arpeggio in both hands, then handing it from one hand to the other.",
        steps: [
          { id: "arpeggios.parallel-hands", ...MAJ, tonic: 0, hands: "both", say: "C, Am, F, G as 1-3-5-8, both hands an octave apart. Different fingers, same notes.", tip: "Hands alone first if it tangles: right 1-2-3-5, left 5-4-2-1." },
          { id: "arpeggios.alternating-hands", ...MAJ, tonic: 7, hands: "both", say: "Left hand plays the chord low, right hand picks it up higher. One unbroken line passed between hands." },
          { id: "arpeggios.arpeggios-underneath-a-sustained-melody", ...MAJ, tonic: 5, hands: "both", say: "Left hand arpeggios in F under long right-hand notes. Let the melody sing over the moving bass.", praise: "Melody on top, arpeggio below: that's how most piano songs are built." },
        ],
      },
      {
        slug: "m5-together", letter: "g", title: "Putting it together",
        intro: "Patterns, keys and hands, mixed.",
        steps: [
          { id: "arpeggios.1-3-5-8", ...MAJ, tonic: 4, hands: "right", say: "E major: E, G♯, B, E. Black keys can be tricky: G♯ under finger 2, hand forward." },
          { id: "arpeggios.test-this-module", ...MAJ, tonic: 0, hands: "right", say: "A mixed arpeggio review in changing keys.", praise: "Module complete: you can spread any chord into a moving line." },
          { id: "creative.chord-tone-improvisation", ...MAJ, tonic: 2, hands: "right", free: true, say: "Free play in D: use only chord notes, in any order, like your own arpeggios. Anything you play counts." },
        ],
      },
    ],
  },
  {
    number: 6,
    slug: "two-hands",
    title: "Two hands together",
    intro: "The left hand holds the harmony, the right hand sings. Start with the left hand still, then let it move, then swap jobs.",
    trainings: [
      {
        slug: "m6-held-roots", letter: "a", title: "Left hand holds, right hand moves",
        intro: "One long note in the left hand, a slow melody in the right. Your hands learn to do different things.",
        steps: [
          { id: "two-hand-independence.lh-held-root-rh-half-note-melody", ...MAJ, tonic: 0, hands: "both", say: "Left hand holds the root; right hand plays half notes in C. Keep the left hand down the whole bar.", praise: "Two hands, two jobs. That's the hardest first step done.", tip: "Play the right hand alone once, then add the left hand on beat 1 only." },
          { id: "two-hand-independence.lh-held-root-rh-half-note-melody", ...MAJ, tonic: 7, hands: "both", say: "Same in G. Watch the melody, feel the left hand: don't look down at it." },
          { id: "two-hand-independence.lh-held-root-rh-half-note-melody", ...MAJ, tonic: 5, hands: "both", say: "In F. Listen to the bass changing under the melody." },
        ],
      },
      {
        slug: "m6-held-triads", letter: "b", title: "Left-hand chords under a melody",
        intro: "Now the left hand holds a whole triad. Then the melody speeds up to quarters.",
        steps: [
          { id: "two-hand-independence.lh-held-triad-rh-half-note-melody", ...MAJ, tonic: 0, hands: "both", say: "Left hand holds triads (5-3-1 in root position); right hand plays half notes in C." },
          { id: "two-hand-independence.lh-held-triad-rh-quarter-note-melody", ...MAJ, tonic: 7, hands: "both", say: "Quarter notes in the right hand now, in G. The left hand changes chord only on beat 1.", tip: "Count out loud: '1 2 3 4'. The left hand moves on 1 and nowhere else." },
          { id: "two-hand-independence.lh-mixed-inversions-rh-quarter-note-melody", ...MAJ, tonic: 5, hands: "both", say: "Left hand chords now use inversions, so it hardly moves between chords. In F.", praise: "Close left-hand chords free your attention for the melody." },
        ],
      },
      {
        slug: "m6-moving-lh", letter: "c", title: "The left hand starts moving",
        intro: "Broken chords and arpeggios in the left hand while the right hand plays a tune.",
        steps: [
          { id: "two-hand-independence.lh-broken-chords-rh-sustained-melody", ...MAJ, tonic: 0, hands: "both", say: "Left hand breaks the chord while the right hand holds long notes. Make the right hand louder than the left." },
          { id: "two-hand-independence.lh-arpeggios-rh-moving-melody", ...MAJ, tonic: 7, hands: "both", say: "Both hands moving, in G. The left hand pattern repeats: once it's automatic, give your eyes to the right hand.", tip: "Loop the left hand alone until you could play it without thinking, then add the melody." },
          { id: "two-hand-independence.lh-arpeggios-rh-moving-melody", ...MAJ, tonic: 2, hands: "both", say: "Same in D. F♯ and C♯ in both hands." },
        ],
      },
      {
        slug: "m6-swap", letter: "d", title: "Swap jobs: right-hand chords, moving bass",
        intro: "Now the right hand keeps the chords and the left hand carries the line.",
        steps: [
          { id: "progressions.I-IV-V-I", ...MAJ, tonic: 0, hands: "both", config: { texture: "lhRootsRhChords", voicing: "closest" }, say: "Warm-up: C, F, G, C with left-hand roots and right-hand chords." },
          { id: "two-hand-independence.rh-triads-lh-moving-bass-melody", ...MAJ, tonic: 0, hands: "both", say: "Right hand holds triads; the left hand walks a bass line between them. Listen to the bass: it's a melody too.", praise: "A moving bass is what makes a progression go somewhere." },
          { id: "two-hand-independence.rh-triads-lh-double-notes", ...MAJ, tonic: 7, hands: "both", say: "Left hand plays two notes at once under right-hand chords in G. Keep the two left-hand fingers firm and even." },
        ],
      },
      {
        slug: "m6-richer-rh", letter: "e", title: "A richer right hand",
        intro: "The melody gets a second voice and a few notes from outside the key.",
        steps: [
          { id: "two-hand-independence.lh-triads-rh-thirds-and-sixths", ...MAJ, tonic: 0, hands: "both", say: "Right hand plays thirds and sixths over left-hand chords. The top note is the melody; keep it on top." },
          { id: "two-hand-independence.lh-familiar-chords-rh-chromatic-passing-tones", ...MAJ, tonic: 5, hands: "both", say: "A melody in F with chromatic passing notes: black keys that slip between two key notes by half steps.", tip: "A passing note is just a half step on the way somewhere. Find where it's going and it gets easy." },
        ],
      },
      {
        slug: "m6-together", letter: "f", title: "Putting it together",
        intro: "Different rhythms in each hand, then a review.",
        steps: [
          { id: "two-hand-independence.independent-rhythmic-patterns-in-both-hands", ...MAJ, tonic: 0, hands: "both", say: "Each hand has its own rhythm. Learn each alone, then put them together slowly with Wait for me.", tip: "Find the beats where both hands play together; those are your anchor points." },
          { id: "two-hand-independence.test-this-module", ...MAJ, tonic: 0, hands: "both", say: "A mixed two-hand review. It changes every visit.", praise: "Module complete: your hands can work independently." },
        ],
      },
      {
        slug: "m6-play", letter: "g", title: "Play with it",
        intro: "Your own accompaniment and your own tune.",
        steps: [
          { id: "creative.independent-accompaniment-and-melody", ...MAJ, tonic: 0, hands: "right", free: true, say: "Make up a melody over the backing in C. If you're ready, add left-hand roots on beat 1. Anything you play counts." },
          { id: "progressions.I-V-vi-IV", ...MAJ, tonic: 7, hands: "both", free: true, say: "G, D, Em, C loops. Left hand roots or broken chords, right hand a tune or chords: your choice." },
        ],
      },
    ],
  },
  {
    number: 7,
    slug: "rhythm-and-meter",
    title: "Rhythm and meter",
    intro: "Right notes at the wrong time sound wrong. Learn to count the beat and its subdivisions, then feel music in threes, sixes and odd meters.",
    trainings: [
      {
        slug: "m7-pulse", letter: "a", title: "The steady beat",
        intro: "Whole, half, quarter, eighth: each is half the length of the one before.",
        steps: [
          { id: "rhythm.whole-and-half-notes", ...MAJ, tonic: 0, hands: "right", say: "A whole note lasts four beats, a half note two. Count '1 2 3 4' and hold until the count runs out.", tip: "Most misses here are letting go early. Keep the key down through the last count." },
          { id: "rhythm.quarter-notes", ...MAJ, tonic: 0, hands: "right", say: "One note per beat. Steady like a clock." },
          { id: "rhythm.eighth-note-subdivisions", ...MAJ, tonic: 0, hands: "left", say: "Two notes per beat: count '1 & 2 & 3 & 4 &'. Left hand this time.", praise: "Quarters are the beat; eighths split it in two." },
        ],
      },
      {
        slug: "m7-rests", letter: "b", title: "Mixing values and rests",
        intro: "A rest is a silence that still takes up time. Keep counting through it.",
        steps: [
          { id: "rhythm.mixed-quarters-and-eighths", ...MAJ, tonic: 7, hands: "right", say: "Quarters and eighths mixed, in G. Count the '&' even when nothing is played on it." },
          { id: "rhythm.quarter-and-eighth-rests", ...MAJ, tonic: 0, hands: "right", say: "Rests now. Lift the hand on the rest: silence is part of the rhythm.", tip: "Say the count out loud through the rests, so the next note comes in on time." },
          { id: "rhythm.offbeat-entries", ...MAJ, tonic: 5, hands: "right", say: "Notes that start on the '&', between the beats. Feel the beat, then play just after it.", praise: "Coming in off the beat is the first step to groove." },
        ],
      },
      {
        slug: "m7-syncopation", letter: "c", title: "Dotted notes and syncopation",
        intro: "A dot adds half the note's length. Ties and syncopation put the accent where you don't expect it.",
        steps: [
          { id: "rhythm.dotted-quarters", ...MAJ, tonic: 0, hands: "right", say: "A dotted quarter lasts one and a half beats, usually followed by an eighth: 'long-short'. Count '1 & 2 &' and play on 1 and the & of 2." },
          { id: "rhythm.tied-notes-and-syncopation", ...MAJ, tonic: 7, hands: "right", say: "Notes tied across the beat. Hold through the beat; don't strike again.", tip: "Tap the beat with your foot; the tied note keeps sounding while your foot lands." },
          { id: "rhythm.syncopated-chord-accompaniment-against-independent-melody", ...MAJ, tonic: 0, hands: "both", say: "Left-hand chords on syncopated rhythms under a right-hand melody. Hands alone first if needed.", praise: "Syncopation is what makes pop and funk feel alive." },
        ],
      },
      {
        slug: "m7-triplets-swing", letter: "d", title: "Triplets and swing",
        intro: "Three notes in the space of one beat, and the lopsided long-short feel that grows out of it.",
        steps: [
          { id: "rhythm.triplets", ...MAJ, tonic: 0, hands: "right", say: "Three even notes per beat: count '1-trip-let 2-trip-let'. Even, not rushed." },
          { id: "rhythm.swing-eighths", ...MAJ, tonic: 5, hands: "right", say: "Swing: each pair of eighths is played long-short, like the first and last note of a triplet. Doo-ba, doo-ba.", tip: "Play triplets and leave out the middle note. That's swing." },
          { id: "rhythm.lh-chords-on-the-of-beats-1-and-3-with-steady-rh-quarters", ...MAJ, tonic: 7, hands: "both", say: "Left-hand chords on beats 1 and 3, right hand steady quarters. In G.", praise: "Steady right hand, left on the strong beats: a basic accompaniment pattern." },
        ],
      },
      {
        slug: "m7-threes", letter: "e", title: "Music in three and two",
        intro: "Not all music counts to four. 3/4 is the waltz: strong-weak-weak. 2/4 is the march.",
        steps: [
          { id: "meters.counting-3-4-with-waltz-bass", ...MAJ, tonic: 0, hands: "both", say: "Waltz: left hand plays the bass on 1, chords on 2 and 3. Count '1 2 3', lean on 1.", praise: "Oom-pah-pah. That's a waltz." },
          { id: "meters.melodies-in-3-4", ...MAJ, tonic: 7, hands: "right", say: "A melody in 3/4 in G, over roots on beat 1. Feel each bar as one big swing." },
          { id: "meters.2-4-march", ...MAJ, tonic: 5, hands: "both", say: "A march in 2/4: left, right, left, right. Strong on 1, light on 2." },
        ],
      },
      {
        slug: "m7-six-eight", letter: "f", title: "6/8 and compound time",
        intro: "6/8 has six eighths in a bar, felt as two big beats of three: ONE-two-three FOUR-five-six.",
        steps: [
          { id: "meters.6-8-dotted-quarter-pulse", ...MAJ, tonic: 0, hands: "right", say: "Play on the two big beats: 1 and 4. Each lasts a dotted quarter. It rocks like a boat.", tip: "Count all six quietly and play only on 1 and 4." },
          { id: "meters.6-8-count-all-six-eighths", ...MAJ, tonic: 0, hands: "right", say: "Now every eighth: 1-2-3 4-5-6. Accent 1 and 4 a little." },
          { id: "meters.6-8-versus-3-4-hemiola", ...MAJ, tonic: 7, hands: "right", say: "Six eighths can be two groups of three (6/8) or three groups of two (3/4). Feel the switch: that's a hemiola.", praise: "Same six notes, two different feels. Your ear is learning to group." },
          { id: "meters.12-8-slow-blues-shuffle", ...MAJ, tonic: 7, hands: "both", say: "12/8: four big beats of three. The slow blues shuffle. Relax into it." },
        ],
      },
      {
        slug: "m7-odd", letter: "g", title: "Odd meters and putting it together",
        intro: "5/4 and 7/8 are short and long groups added together. Count the groups, not every beat.",
        steps: [
          { id: "meters.5-4-groove-in-3-2", ...MAJ, tonic: 0, hands: "both", say: "5/4 as 3 + 2: '1 2 3 1 2'. The bar feels like it has a limp, on purpose.", tip: "Say 'one-two-three one-two' with the accent on each 'one'." },
          { id: "meters.7-8-groove-in-2-2-3", ...MIN, tonic: 9, hands: "both", say: "7/8 as 2 + 2 + 3, in A minor: 'quick quick slow'.", praise: "You can count in fives and sevens. Most pianists can't." },
          { id: "rhythm.test-this-module", ...MAJ, tonic: 0, hands: "right", say: "A mixed rhythm review. It changes every visit.", praise: "Module complete: you can count it, whatever the meter." },
        ],
      },
    ],
  },
  {
    number: 8,
    slug: "minor-keys",
    title: "Minor keys",
    intro: "Minor keys have a lowered third and their own family of chords. Learn how minor relates to major, why the seventh gets raised, and the progressions minor music is built on.",
    trainings: [
      {
        slug: "m8-relative", letter: "a", title: "Relative and parallel minor",
        intro: "A minor uses the same notes as C major; it just treats A as home. C minor shares C as home but changes three notes.",
        steps: [
          { id: "scales.relative-major-and-minor-comparison", ...MAJ, tonic: 0, hands: "right", say: "C major, then A minor: the same white keys, starting three half steps lower. Notice it sounds different: sadder, though no note changed.", praise: "A minor is the relative minor of C: same notes, different home." },
          { id: "minor-tonality.major-versus-relative-minor-tonal-centers", ...MAJ, tonic: 7, hands: "right", say: "G major and its relative, E minor. Both have one sharp, F♯." },
          { id: "minor-tonality.major-versus-parallel-minor", ...MAJ, tonic: 0, hands: "right", say: "C major, then C minor. Same home note, but E, A and B drop to E♭, A♭ and B♭.", tip: "The third is the big one: E to E♭ is the switch from major to minor." },
          { id: "minor-tonality.major-versus-relative-minor-tonal-centers", ...MAJ, tonic: 5, hands: "left", say: "F major and D minor, left hand. Both have B♭." },
        ],
      },
      {
        slug: "m8-natural", letter: "b", title: "The natural minor chord family",
        intro: "Same chords as the relative major, starting in a new place: i ii° III iv v VI VII.",
        steps: [
          { id: "minor-tonality.natural-minor-scale-and-diatonic-chords", ...MIN, tonic: 9, hands: "both", say: "A minor scale, then its chords: Am, B°, C, Dm, Em, F, G. The C major family, starting on A.", praise: "Minor on i, iv and v; major on III, VI and VII." },
          { id: "minor-tonality.natural-minor-scale-and-diatonic-chords", ...MIN, tonic: 2, hands: "both", say: "D minor: B♭ joins. Dm, E°, F, Gm, Am, B♭, C." },
          { id: "minor-tonality.natural-minor-scale-and-diatonic-chords", ...MIN, tonic: 4, hands: "both", say: "E minor: F♯. Em, F♯°, G, Am, Bm, C, D.", tip: "F♯° is F♯-A-C: two minor thirds, one black key." },
        ],
      },
      {
        slug: "m8-harmonic", letter: "c", title: "Harmonic minor: raise the seventh",
        intro: "In natural minor, the seventh note is a whole step below home, so it doesn't pull. Raise it a half step and it becomes a leading tone.",
        steps: [
          { id: "scales.natural-and-harmonic-minor-comparison", ...MIN, tonic: 9, hands: "right", say: "A natural minor, then A harmonic minor: G becomes G♯. Listen to the gap from F to G♯: a step and a half, an exotic sound.", praise: "One raised note gives minor its pull home.", tip: "Right hand A minor fingering is 1-2-3, 1-2-3-4-5 for both forms; only the key under 4 changes." },
          { id: "minor-tonality.harmonic-minor-scale-and-diatonic-chords", ...HMIN, tonic: 9, hands: "both", say: "The harmonic minor family: Am, B°, C+, Dm, E, F, G♯°. G♯ turns v into V (E major) and VII into vii°." },
          { id: "minor-tonality.raise-the-seventh-and-observe-changing-chord-qualities", ...MIN, tonic: 2, hands: "both", say: "D minor with C, then with C♯. Watch three chords change: Am becomes A, C becomes C♯°, F becomes F+.", praise: "Raise one note and three chords change quality." },
        ],
      },
      {
        slug: "m8-v-i", letter: "d", title: "Why minor music borrows V",
        intro: "A minor v chord drifts home; a major V pulls home. Compare them back to back.",
        steps: [
          { id: "minor-tonality.compare-v-i-against-v-i", ...MIN, tonic: 9, hands: "both", say: "Am, Em, Am, then Am, E, Am. Em has G; E has G♯, a half step below A.", praise: "Hear it? G♯ to A is the leading tone resolving.", tip: "Listen only to the top of the V chord: G versus G♯." },
          { id: "minor-tonality.compare-v-i-against-v-i", ...MIN, tonic: 2, hands: "both", say: "Same in D minor: Am versus A. C versus C♯." },
          { id: "minor-tonality.compare-v7-i-against-v7-i", ...MIN, tonic: 9, hands: "both", say: "With sevenths: Em7 versus E7 (E-G♯-B-D). The dominant seventh pulls even harder." },
        ],
      },
      {
        slug: "m8-progressions", letter: "e", title: "Minor progressions",
        intro: "The progressions behind ballads, rock and flamenco. Left hand roots, right hand chords.",
        steps: [
          { id: "progressions.i-iv-v-i", ...MIN, tonic: 9, hands: "both", config: { voicing: "closest" }, say: "Am, Dm, Em, Am: all minor, soft and plain." },
          { id: "progressions.i-iv-V-i", ...MIN, tonic: 2, hands: "both", config: { voicing: "closest" }, say: "Dm, Gm, A, Dm: the major V gives the ending its punch. C♯ in the A chord.", tip: "C♯ is a black key next to D: the right hand barely moves from A to Dm." },
          { id: "progressions.i-VI-III-VII", ...MIN, tonic: 9, hands: "both", config: { voicing: "closest" }, say: "Am, F, C, G: the pop-ballad minor loop. Same chords as I–V–vi–IV, starting on vi." },
          { id: "progressions.i-VII-VI-V", ...MIN, tonic: 9, hands: "both", config: { voicing: "closest" }, say: "Am, G, F, E: stepping down to E major. The Andalusian cadence, all over flamenco and rock.", praise: "The bass walks A, G, F, E: four steps down to the dominant." },
          { id: "progressions.i-VI-VII-i", ...MIN, tonic: 4, hands: "both", config: { voicing: "closest" }, say: "Em, C, D, Em: VI and VII climbing back home. The epic-rock minor." },
        ],
      },
      {
        slug: "m8-together", letter: "f", title: "Putting it together",
        intro: "Inversions, both minors and a review.",
        steps: [
          { id: "diatonic-harmony.natural-versus-harmonic-minor-chord-families", ...MIN, tonic: 4, hands: "both", say: "E minor's two families back to back: Bm becomes B, D becomes D♯°, G becomes G+. All from one raised note, D♯." },
          { id: "minor-tonality.minor-chord-progressions-with-mixed-inversions", ...MIN, tonic: 9, hands: "both", say: "An A minor progression with written inversions. Follow the bass line, and listen for G♯ in the bass leading up to A at the end." },
          { id: "minor-tonality.test-this-module", ...MIN, tonic: 9, hands: "right", say: "A mixed minor-key review. It changes every visit.", praise: "Module complete: you know how minor keys work." },
        ],
      },
      {
        slug: "m8-play", letter: "g", title: "Play with it",
        intro: "Five notes of A minor that always sound good.",
        steps: [
          { id: "creative.minor-pentatonic-improvisation", ...MIN, tonic: 9, hands: "right", free: true, say: "A minor pentatonic: A, C, D, E, G. No wrong notes over this backing. Anything you play counts." },
          { id: "minor-tonality.minor-pentatonic-melody-over-minor-harmony", ...MIN, tonic: 4, hands: "right", free: true, say: "E minor pentatonic over Em, Am, Em, Bm: E, G, A, B, D. Make a short idea and repeat it." },
          { id: "progressions.i-VI-III-VII", ...MIN, tonic: 9, hands: "both", free: true, say: "Am, F, C, G loops. Play it your way: broken chords, a rhythm, or a melody on top." },
        ],
      },
    ],
  },
];
