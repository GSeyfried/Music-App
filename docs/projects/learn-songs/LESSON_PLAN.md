# Guided lessons: teaching plan

The guided curriculum for **Play along: Fundamentals**: thirteen modules that
teach like a patient piano teacher instead of a menu of drills. Each module is
a set of trainings (a, b, c…), each training a short walk of steps. The
exercises come from the Fundamentals registry
([FUNDAMENTALS.md](FUNDAMENTALS.md)); the lessons only choose, order and talk
about them.

Code: `src/learn/fundamentals/lessons/` (`types.ts` is the data contract,
`index.ts` assembles the curriculum). Validate with
`npx tsx scripts/check-lessons.ts [files]`.

| Modules | File | Written by | Status |
| --- | --- | --- | --- |
| 1–3 | `module01-03.ts` | coordinator | written |
| 4–8 | `module04-08.ts` | lesson agent | written (35 trainings, 111 steps) |
| 9–13 | written in parallel by another agent from the same outline | lesson agent | in progress; described below from the outline |

## How a lesson works

- **Module → training → step.** A module has 4–7 trainings; a training has
  2–6 steps. Most trainings move one exercise through several keys
  (C, then F and G, then A minor, then a key with black keys), so the hand
  learns one shape while the colours change.
- **Say, praise, tip.** Every step shows `say` before playing: what to do and
  what to notice (finger numbers, half-step counts, what to listen for). After
  a good pass it shows `praise`; after a pass below the lesson accuracy it
  shows `tip`, a concrete fix (slow down, hands alone, where the black key
  sits). Short, warm and concrete, never fluffy.
- **Seeded variation.** Each step's exercise is generated with a fresh seed
  every time it opens, so the notes change on every visit while the teaching
  text stays true. Text therefore names shapes, chords in the key and
  patterns, never a specific generated melody.
- **One and two hands.** Steps set `hands` to `right`, `left` or `both`.
  New shapes start right hand, then repeat left hand; two-hand steps use LH
  roots or chords with the RH chord or melody.
- **Putting it together.** Most modules end with a mixed training: the
  module's ideas in new keys and the module's `test-this-module` review.
- **Free play.** "Play with it" trainings use `free: true` steps over a
  `creative.*` or progression backing: anything played counts. They invite a
  rule of thumb (end on the tonic, repeat a short idea) rather than a score.

## The curriculum

### Module 1: Notes and intervals (written)

Goal: hear and find the distances melodies and chords are built from.

- a. Half steps: the smallest distance, including E–F and B–C.
- b. Whole steps: two half steps; mixed with half steps.
- c. Thirds: major versus minor third, bright versus dark.
- d. Fifths and coming home: the open fifth and the pull of the root.
- e. Why some sound good and some don't: consonance, dissonance, the tritone.
- f. Play with it: free improvisation with steps, thirds and fifths.

### Module 2: Chords (written)

Goal: build major and minor triads on any root.

- a. This is a chord: root, third, fifth on C, F and G.
- b. Minor chords: lower the middle note; major and minor on one root.
- c. The chords of the C scale: the seven diatonic triads, I–IV–V.
- d. Black keys join in: D, E and A major.
- e. Black-key roots: B♭, E♭, F♯ major; mixed qualities.
- f. Play with chords: I–V–vi–IV and free chord play.

### Module 3: Chord inversions (written)

Goal: play the same chord in three positions and connect chords smoothly.

- a. Root position: the root on the bottom.
- b. First inversion: the third on the bottom.
- c. Second inversion: the fifth on the bottom.
- d. The inversion cycle through the keys: up and back in C, F, G, Am, E.
- e. Smooth changes: closest inversions and common tones.
- f. Putting it together: progressions with inversions and a review.

### Module 4: Chords in a key and first progressions (written)

Goal: know the seven chords of a major key and play the common progressions
with LH roots and RH chords.

- a. The chord family of a key: diatonic triads in C, G, F and D, then down in G left hand.
- b. Scale, then chords, then numbers: scale followed by triads; Roman numeral recall.
- c. I, IV and V: primary chords in C, G, F and D with close RH voicings.
- d. The minor chords and the odd one out: ii, iii, vi and the vii° pull to I.
- e. Pop progressions: I–V–vi–IV, vi–IV–I–V, I–vi–IV–V, I–IV–vi–V.
- f. Putting it together: random chord order, I–vi–ii–V, module review.
- g. Play with it: free rhythm over I–V–vi–IV; free chord choice in G.

### Module 5: Arpeggios and broken chords (written)

Goal: turn block chords into moving lines and accompaniment patterns, hands
alone then together.

- a. 1-3-5: major and minor arpeggios, both hands.
- b. Up to the octave: 1-3-5-8 with real fingerings (RH 1-2-3-5, LH 5-4-2-1).
- c. Broken-chord patterns: Alberti bass (1-5-3-5), 1-5-8-5, 1-3-5-3.
- d. Inverted and longer arpeggios: inversions; two octaves with thumb-under.
- e. Arpeggios through progressions: one pattern over changing chords.
- f. Hands together: parallel, alternating, arpeggios under a sustained melody.
- g. Putting it together: E major, module review, free chord-tone play.

### Module 6: Two hands together (written)

Goal: hands doing different jobs: still LH under a melody, moving LH, then
RH chords over a moving bass.

- a. Left hand holds, right hand moves: held root under half notes.
- b. Left-hand chords under a melody: held triads, quarters, close inversions.
- c. The left hand starts moving: broken chords and arpeggios under a tune.
- d. Swap jobs: LH roots/RH chords, RH triads over a moving bass, LH double notes.
- e. A richer right hand: RH thirds and sixths, chromatic passing tones.
- f. Putting it together: independent rhythms in each hand, module review.
- g. Play with it: own melody over a backing; free two-hand play over I–V–vi–IV.

### Module 7: Rhythm and meter (written)

Goal: count the beat and its subdivisions, then feel threes, compound time
and odd meters.

- a. The steady beat: whole, half, quarter and eighth notes.
- b. Mixing values and rests: quarters and eighths, rests, offbeat entries.
- c. Dotted notes and syncopation: dotted quarters, ties, syncopated LH chords.
- d. Triplets and swing: even triplets, swing eighths, LH on beats 1 and 3.
- e. Music in three and two: 3/4 waltz bass, 3/4 melody, 2/4 march.
- f. 6/8 and compound time: dotted-quarter pulse, six eighths, hemiola, 12/8 shuffle.
- g. Odd meters and putting it together: 5/4 as 3+2, 7/8 as 2+2+3, review.

### Module 8: Minor keys (written)

Goal: understand relative and parallel minor, natural versus harmonic minor,
why V is borrowed, and the main minor progressions.

- a. Relative and parallel minor: C/Am, G/Em, C/Cm, F/Dm.
- b. The natural minor chord family: A, D and E minor.
- c. Harmonic minor: raise the seventh, the new chord family, three chords change.
- d. Why minor music borrows V: v–i against V–i, v7–i against V7–i.
- e. Minor progressions: i–iv–v–i, i–iv–V–i, i–VI–III–VII, i–VII–VI–V (Andalusian), i–VI–VII–i.
- f. Putting it together: E minor's two families, mixed inversions, review.
- g. Play with it: A and E minor pentatonic, free play over i–VI–III–VII.

### Module 9: Seventh chords (in progress, from the outline)

Goal: build the five common seventh chords, find them in a key and play ii–V–I.

- a. Major seventh and minor seventh: add a third on top of the triad.
- b. Dominant seventh: the major triad with a minor seventh, the tense one.
- c. Half-diminished and diminished seventh: ø7 versus °7.
- d. Diatonic sevenths: Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7 through a key.
- e. Seventh-chord inversions: four positions, including third inversion.
- f. ii–V–I: the jazz cadence with sevenths.
- g. Putting it together / Play with it.

### Module 10: Voice leading (in progress, from the outline)

Goal: connect chords with the least motion and hear lines inside chords.

- a. Common tones: hold what the chords share.
- b. Minimal motion: move the other voices by the smallest step.
- c. Guide tones: thirds and sevenths moving by step.
- d. Bass lines: descending and independent bass.
- e. Putting it together / Play with it.

### Module 11: Tension and resolution (in progress, from the outline)

Goal: feel where music pulls and where it rests.

- a. The leading tone: 7 to 1, and 4 to 3.
- b. The tritone: inside V7, resolving inward or outward.
- c. Cadences: authentic, plagal, deceptive.
- d. Secondary dominants: V/V, V/vi, V/ii and back home.
- e. Putting it together / Play with it.

### Module 12: Colour: ninths and jazz harmony (in progress, from the outline)

Goal: add colour tones and play simple jazz textures.

- a. add9 versus 9: with and without the seventh.
- b. Major, minor and dominant ninths.
- c. Rootless voicings: LH or partner supplies the bass.
- d. Comping: syncopated chords over grooves.
- e. Walking bass with RH chords.
- f. Putting it together / Play with it.

### Module 13: Make music (in progress, from the outline)

Goal: use everything to make your own music.

- a. Improvisation: chord tones and scales over a backing.
- b. Motifs: repeat and develop a short idea.
- c. Call and response: answer a phrase.
- d. Accompaniment and melody: both hands, your own tune.
- e. Play with it: open free play.

## Exercises to add

Exercises the lessons wanted but that do not exist yet. Each lesson used the
closest existing exercise for now.

- **Alberti bass under a melody** (LH 1-5-3-5, RH tune). Module 5c and 6c
  use `arpeggios.1-5-3-5` hands alone and
  `two-hand-independence.lh-broken-chords-rh-sustained-melody` instead.
- **Open LH ballad arpeggio 1-5-10** (root, fifth, tenth), the common pop
  ballad left hand. Module 5c uses `arpeggios.1-5-8-5`.
- **Swing comping: LH chords on 2 and 4 under a swung RH melody.** Module 7d
  uses `rhythm.swing-eighths` (one hand) and the straight
  `rhythm.lh-chords-on-the-of-beats-1-and-3-with-steady-rh-quarters`.
- **Parallel major/minor chord families** (C major's seven triads against
  C minor's). Only the relative and natural/harmonic comparisons exist;
  Module 8a uses the parallel *scale* comparison
  `minor-tonality.major-versus-parallel-minor`.
- **Pick-up (anacrusis) entries**: a phrase that starts before beat 1.
  Module 7b uses `rhythm.offbeat-entries`.

## PENDING

- PENDING: modules 9–13 are being written in parallel; the module 9–13
  sections above follow the outline and should be updated to the real
  training titles once that file lands.
- PENDING: `index.ts` does not yet include `MODULES_4_8`; the coordinator
  wires it in.
- PENDING: the lesson accuracy that switches between `praise` and `tip` is
  set by the player, not the lesson data; confirm its setting row in the
  settings index.
- PENDING: text was checked against generated output for seed 1 only;
  claims are written to stay true for any seed (shapes, chords in the key),
  but a native run through every step with the keyboard has not been done.
- PENDING: whether "Play with it" free-play steps should record anything
  (time played, notes in key) or just complete on stop.
