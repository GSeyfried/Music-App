// Guided Modules 1–3: intervals, chords, inversions. Keys: 0 C, 2 D, 4 E, 5 F,
// 7 G, 9 A, 10 B♭, 3 E♭, 6 F♯.

import type { GuidedModule } from "./types";

const MAJ = { scaleKind: "major" as const };
const MIN = { scaleKind: "naturalMinor" as const };

export const MODULES_1_3: GuidedModule[] = [
  {
    number: 1,
    slug: "notes-and-intervals",
    title: "Notes and intervals",
    intro: "Every melody and chord is built from distances between notes. Learn the few that matter most, hear why some sound sweet and some clash, then play with them.",
    trainings: [
      {
        slug: "m1-half-steps", letter: "a", title: "Half steps",
        intro: "A half step is the very next key, up or down. Black keys included.",
        steps: [
          { id: "intervals.half-steps", ...MAJ, tonic: 0, hands: "right", say: "Start on C. Play C, then the black key just above it. That tiny distance is a half step.", praise: "That's it: the smallest distance on the piano." },
          { id: "intervals.half-steps", ...MAJ, tonic: 4, hands: "right", say: "Now from E. There's no black key between E and F, so E to F is already a half step.", praise: "E–F and B–C are the two white-key half steps. Remember them.", tip: "Look for the gap in the black keys: E–F and B–C have nothing between them." },
          { id: "intervals.half-steps", ...MAJ, tonic: 7, hands: "left", say: "Same idea, left hand, from G. Keep your fingers close: half steps barely move.", praise: "Both hands know half steps now." },
        ],
      },
      {
        slug: "m1-whole-steps", letter: "b", title: "Whole steps",
        intro: "Two half steps make a whole step: skip exactly one key.",
        steps: [
          { id: "intervals.whole-steps", ...MAJ, tonic: 0, hands: "right", say: "C to D: skip the black key between them. That's a whole step.", praise: "Good. Count it: C–C♯ is one half step, C♯–D is two." },
          { id: "intervals.whole-steps", ...MAJ, tonic: 4, hands: "right", say: "From E, a whole step lands on F♯, a black key, because E–F is only a half.", tip: "Count two keys up, black ones included: E → F → F♯." },
          { id: "intervals.whole-and-half-steps", ...MAJ, tonic: 0, hands: "right", say: "Now mixed. Listen to the difference: the half step is tight, the whole step is open.", praise: "Scales are nothing but whole and half steps in a pattern. You've got the pieces." },
        ],
      },
      {
        slug: "m1-thirds", letter: "c", title: "Thirds",
        intro: "Skip a white key and you get a third. Thirds are the bricks chords are made of.",
        steps: [
          { id: "intervals.major-and-minor-thirds", ...MAJ, tonic: 0, hands: "right", say: "C to E is a major third (4 half steps), bright. C to E♭ is a minor third (3 half steps), darker.", praise: "Major third bright, minor third dark: that one sound decides happy versus sad chords." },
          { id: "intervals.major-and-minor-thirds", ...MAJ, tonic: 7, hands: "right", say: "From G: G to B is major, G to B♭ is minor. Same shape on the page, one key different." },
          { id: "dyads.parallel-diatonic-thirds", ...MAJ, tonic: 0, hands: "right", say: "Thirds up the C scale, two notes at once. Some are major, some minor: let your ear notice which.", praise: "Every chord you'll learn is thirds stacked on top of each other." },
        ],
      },
      {
        slug: "m1-fifths", letter: "d", title: "Fifths and coming home",
        intro: "The fifth is the strongest, most stable interval after the octave, and music loves to return to the root.",
        steps: [
          { id: "intervals.perfect-fifths", ...MAJ, tonic: 0, hands: "right", say: "C to G: seven half steps, thumb to pinky. Open and solid, like an empty frame.", praise: "That open sound is under almost every chord in pop and rock." },
          { id: "intervals.perfect-fifths", ...MAJ, tonic: 2, hands: "left", say: "Left hand, D to A. Fifths are where the left hand lives: root and fifth make a great bass." },
          { id: "melodic-reading.stepwise-quarter-note-melodies", ...MAJ, tonic: 0, hands: "right", say: "A short melody in C. Notice how the last note feels like home: it lands on the root, C.", praise: "That 'home' feeling is the root. Melodies wander and come back to it.", tip: "Go slower with Wait for me; listen for the end landing on C." },
        ],
      },
      {
        slug: "m1-consonance", letter: "e", title: "Why some sound good and some don't",
        intro: "Two notes at once either blend or rub. Both are useful: the rub is tension, the blend is release.",
        steps: [
          { id: "intervals.consonance-and-dissonance", ...MAJ, tonic: 0, hands: "right", say: "Play each pair together. Thirds, fifths and octaves blend. Half steps, tritones and sevenths clash.", praise: "Clashing isn't wrong: it's tension that wants to move. Blending is where it settles." },
          { id: "intervals.tritones-and-octaves", ...MAJ, tonic: 5, hands: "right", say: "The tritone (F to B) is the most restless sound: it wants to resolve. The octave is the calmest.", praise: "You'll hear the tritone again inside every dominant 7th chord." },
        ],
      },
      {
        slug: "m1-play", letter: "f", title: "Play with it",
        intro: "No right answers here. A backing plays in C; use thirds, fifths and steps, and finish on C.",
        steps: [
          { id: "creative.chord-tone-improvisation", ...MAJ, tonic: 0, hands: "right", free: true, say: "Improvise over the chords. Try steps, then thirds, then a fifth, and end on C. Anything you play counts." },
          { id: "creative.scale-based-improvisation", ...MAJ, tonic: 7, hands: "right", free: true, say: "Same game in G. Make a short idea, then repeat it: repetition makes it sound like music." },
        ],
      },
    ],
  },
  {
    number: 2,
    slug: "chords",
    title: "Chords",
    intro: "Stack two thirds and you have a triad: the basic chord. Build them on white keys, then in keys with black keys, then on black-key roots.",
    trainings: [
      {
        slug: "m2-what-is-a-chord", letter: "a", title: "This is a chord",
        intro: "Root, third, fifth: skip a key, skip a key.",
        steps: [
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 0, hands: "right", config: { measures: 4 }, say: "C major: C, E, G. Fingers 1, 3, 5. A major third, then a minor third on top.", praise: "Your first chord. The shape is 4 half steps + 3 half steps." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 5, hands: "right", say: "F major: F, A, C. Same shape, new root." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 7, hands: "right", say: "G major: G, B, D. Still all white keys.", praise: "C, F and G: the three white-key major chords. With these you can already play hundreds of songs." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 0, hands: "left", say: "C major with the left hand: fingers 5, 3, 1." },
        ],
      },
      {
        slug: "m2-minor-chords", letter: "b", title: "Minor chords",
        intro: "Lower the middle note by a half step and major turns minor.",
        steps: [
          { id: "triads.minor-triad-on-the-key-note", ...MIN, tonic: 9, hands: "right", say: "A minor: A, C, E. Notice it sounds different: darker, more serious. The bottom third is minor now (3 + 4).", praise: "Same skip-skip shape on the white keys, different sound." },
          { id: "triads.minor-triad-on-the-key-note", ...MIN, tonic: 2, hands: "right", say: "D minor: D, F, A. And E minor: E, G, B, coming up." },
          { id: "triads.major-minor-alternation-on-a-fixed-root", ...MAJ, tonic: 0, hands: "right", say: "C major, then C minor: only the middle finger moves, E to E♭. Hear the light switch off.", praise: "One half step decides major or minor. That's the whole secret." },
        ],
      },
      {
        slug: "m2-chords-of-c", letter: "c", title: "The chords of the C scale",
        intro: "Build a triad on every note of the C scale, using only white keys. Some come out major, some minor, one diminished.",
        steps: [
          { id: "diatonic-harmony.all-seven-triads-ascending-through-a-key", ...MAJ, tonic: 0, hands: "right", say: "Walk the shape up the white keys: C, Dm, Em, F, G, Am, B°. Same hand shape every time.", praise: "Major on 1, 4, 5; minor on 2, 3, 6; diminished on 7. Every major key works this way." },
          { id: "diatonic-harmony.i-iv-v-primary-chords", ...MAJ, tonic: 0, hands: "both", say: "The three most important: I, IV, V (C, F, G). Left hand plays the root, right hand the chord." },
        ],
      },
      {
        slug: "m2-black-keys", letter: "d", title: "Black keys join in",
        intro: "On D, E and A the major shape needs a black key in the middle.",
        steps: [
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 2, hands: "right", say: "D major: D, F♯, A. The third is a black key: keep the 4 + 3 shape and let the middle finger reach up.", praise: "Your hand remembers the shape, whatever the colours." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 4, hands: "right", say: "E major: E, G♯, B. Black keys can be tricky: play the black key a little further in, toward the fallboard.", tip: "Slide your hand forward so the middle finger sits on G♯ naturally; thumb and pinky stay on the white edges." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 9, hands: "right", say: "A major: A, C♯, E. Compare it to A minor from before: just the middle note.", praise: "D, E and A major: white-black-white. Same family." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 2, hands: "left", say: "Left hand: D major again, 5-3-1." },
        ],
      },
      {
        slug: "m2-black-roots", letter: "e", title: "Black-key roots",
        intro: "Now the root itself is a black key. The shape still never changes.",
        steps: [
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 10, hands: "right", say: "B♭ major: B♭, D, F. Root on a black key, the rest white. Thumb on the black key is fine here." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 3, hands: "right", say: "E♭ major: E♭, G, B♭. Black, white, black." },
          { id: "triads.major-triad-on-the-key-note", ...MAJ, tonic: 6, hands: "right", say: "F♯ major: F♯, A♯, C♯. All black keys, the easiest shape to feel without looking.", praise: "You can build a major chord on any key now." },
          { id: "triads.mixed-qualities-across-randomized-roots", ...MAJ, tonic: 0, hands: "right", config: { chordQualities: ["major", "minor"] }, say: "Mixed: read the chord name, find the root, build major or minor. Take your time.", tip: "Root first, then count: major is 4 + 3, minor 3 + 4." },
        ],
      },
      {
        slug: "m2-play", letter: "f", title: "Play with chords",
        intro: "Make your own progression from the chords you know.",
        steps: [
          { id: "progressions.I-V-vi-IV", ...MAJ, tonic: 0, hands: "both", say: "C, G, Am, F: the most-used progression in pop. Left hand roots, right hand chords." },
          { id: "creative.harmonized-improvisation", ...MAJ, tonic: 0, hands: "right", free: true, say: "Free play: pick any of C, F, G, Am, Dm, Em and play them in any order and rhythm. End on C." },
        ],
      },
    ],
  },
  {
    number: 3,
    slug: "inversions",
    title: "Chord inversions",
    intro: "The same three notes can be stacked in three orders. Inversions let your hand stay put while the chords change.",
    trainings: [
      {
        slug: "m3-root-position", letter: "a", title: "Root position",
        intro: "Root on the bottom: the shape you already know, 4 + 3 for major.",
        steps: [
          { id: "inversions.root-position-recognition", ...MAJ, tonic: 0, hands: "right", say: "Chords of C in root position. The root is the lowest note each time." },
          { id: "inversions.root-position-recognition", ...MAJ, tonic: 7, hands: "left", say: "Same with the left hand in G." },
        ],
      },
      {
        slug: "m3-first-inversion", letter: "b", title: "First inversion",
        intro: "Move the root to the top: now the third is on the bottom.",
        steps: [
          { id: "inversions.first-inversion", ...MAJ, tonic: 0, hands: "right", say: "C/E: E, G, C. The gap is now on top (3 + 5 half steps). Fingers 1, 2, 5.", praise: "Written C/E: C chord, E in the bass. The numeral gets a 6 (I6)." },
          { id: "inversions.first-inversion", ...MAJ, tonic: 5, hands: "right", say: "Now in F: A, C, F. Look for the root at the top of each shape." },
        ],
      },
      {
        slug: "m3-second-inversion", letter: "c", title: "Second inversion",
        intro: "Move the third up too: the fifth is on the bottom.",
        steps: [
          { id: "inversions.second-inversion", ...MAJ, tonic: 0, hands: "right", say: "C/G: G, C, E. The gap is on the bottom now (5 + 4). Fingers 1, 3, 5.", praise: "Second inversion, written I64. It often sounds like it's about to move." },
          { id: "inversions.second-inversion", ...MAJ, tonic: 7, hands: "right", say: "In G: D, G, B." },
        ],
      },
      {
        slug: "m3-cycle", letter: "d", title: "The inversion cycle through the keys",
        intro: "Root, first, second, root an octave up, and back down. Then the same walk in other keys.",
        steps: [
          { id: "inversions.complete-inversion-cycle-up-one-octave-and-back", ...MAJ, tonic: 0, hands: "right", say: "Starting with C major: walk it up. Remember the shapes: 4 + 3, then 3 + 5, then 5 + 4.", praise: "You did great. Same walk in F next." },
          { id: "inversions.complete-inversion-cycle-up-one-octave-and-back", ...MAJ, tonic: 5, hands: "right", say: "F major: F-A-C, A-C-F, C-F-A." },
          { id: "inversions.complete-inversion-cycle-up-one-octave-and-back", ...MAJ, tonic: 7, hands: "right", say: "G major: G-B-D, B-D-G, D-G-B." },
          { id: "inversions.complete-inversion-cycle-up-one-octave-and-back", ...MIN, tonic: 9, hands: "right", config: { chordQualities: ["minor"] }, say: "A minor. Notice it sounds different: the same walk, darker colour. Shapes are 3 + 4, 4 + 5, 5 + 3.", praise: "Minor inversions: the gaps move just like major." },
          { id: "inversions.complete-inversion-cycle-up-one-octave-and-back", ...MAJ, tonic: 4, hands: "right", say: "Now E major. Black keys can be tricky: G♯ moves from the middle, to the bottom, to the top.", tip: "Slow down and keep the hand forward on the keys so G♯ is always under a finger." },
          { id: "inversions.complete-inversion-cycle-up-one-octave-and-back", ...MAJ, tonic: 0, hands: "left", say: "Back to C with the left hand." },
        ],
      },
      {
        slug: "m3-smooth", letter: "e", title: "Smooth changes",
        intro: "Pick the inversion closest to where your hand already is. Chords connect with tiny moves.",
        steps: [
          { id: "inversions.closest-inversion-transitions", ...MAJ, tonic: 0, hands: "right", say: "Each chord takes the inversion nearest the last. Notes you share stay put; the rest move a step.", praise: "That's voice leading: the secret of smooth-sounding piano." },
          { id: "voice-leading.preserve-common-tones-between-two-chords", ...MAJ, tonic: 7, hands: "right", say: "Hold the shared notes down and move only what changes." },
        ],
      },
      {
        slug: "m3-together", letter: "f", title: "Putting it together",
        intro: "Everything up to now: intervals, chords, black keys and inversions.",
        steps: [
          { id: "progressions.I-V-vi-IV", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "C, G, Am, F with close inversions in the right hand and roots in the left." },
          { id: "progressions.I-IV-V-I", ...MAJ, tonic: 2, hands: "both", config: { voicing: "closest" }, say: "D, G, A, D: black keys and inversions together." },
          { id: "inversions.test-this-and-every-earlier-module", ...MAJ, tonic: 0, hands: "right", say: "A mixed review of everything so far, in random keys. It changes every time.", praise: "Module complete. You know intervals, chords and inversions." },
        ],
      },
    ],
  },
];
