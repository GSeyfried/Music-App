# Purpose review: Fundamentals modules, course units, guided trainings

Reviewed 2026-12-20. This is a common-sense review, the way a piano teacher would do it. For each
item: what a learner would think it is for, a score for how well it does that, and why.
Every claim about what an exercise plays comes from generating it (`generateFundamental`, tonic C
unless noted) and reading the notes. Other agents were editing at the same time, so re-check
anything marked **BUG** before fixing it.

Scores: **5** clear purpose, well served, good step in difficulty · **4** good, small gaps ·
**3** purpose clear but only partly served (or redundant) · **2** the exercise works against its
stated purpose or doesn't match its text · **1** purpose unclear or not delivered at all.

Sources: [registry.ts](../../../src/learn/fundamentals/registry.ts) (modules 1–20),
[course.ts](../../../src/learn/fundamentals/course.ts) (11 units),
[module01-03.ts](../../../src/learn/fundamentals/lessons/module01-03.ts) and
[module04-08.ts](../../../src/learn/fundamentals/lessons/module04-08.ts) (guided).
`module09-13.ts` **did not exist yet** when this was written, so guided modules 9–13 are not reviewed.
See also [FUNDAMENTALS.md](FUNDAMENTALS.md).

## Summary

### Top 10 problems

1. **Tests and "recall" exercises give the answer away.** Interval recall, chord-symbol
   construction, Roman-numeral recall and every "Test" hide the note *names*, but the notes still
   fall and light up the keys. So the learner follows the keys instead of working the answer out.
   Roman-numeral recall doesn't even hide the names. Fix: a "blind" mode for test and recall items.
   It shows only the prompt (symbol, numeral, interval name) and reveals the notes after the
   attempt or on a miss.
2. **Reading exercises print the answer on the page.** `learn.fundamentals.noteNames` defaults to
   on, and reading modules (1, 2, 3, 9, 10, 12) open in sheet music, so every note has its name
   under it. The interval Learn exercises are one fixed pair played back and forth 8 times (C–D♭
   ×8). That trains following, not reading or knowing how notes relate. Fix: names off by default
   in score view for Drill/Test; vary the root on every repeat after the first bar; add a
   "name/play the interval from the staff" step.
3. **BUG: two inversion exercises play no inversions.** "Random inversions of one chord" plays C
   root position 8 times. "Mixed chords and inversions" is all root position. Cause: in
   [generators.ts](../../../src/learn/fundamentals/generators.ts), `inversions: "random"` gives
   `inv = [0]`. It should use `c.allowedInversions`.
4. **BUG: when `roots: "diatonic"`, the chord quality is overwritten.** "Suspended chords and
   resolution" plays plain C Dm Em F G Am B° with no sus chords. "Compact voicings omitting the
   fifth" (ninths) plays **seventh** chords. The diatonic branch replaces the requested quality
   with the key's own chord.
5. **BUG: guide-tone exercises play only the third.** "Seventh-chord guide-tone movement" and
   "Guide-tone voice leading" play LH root + one RH note (F, B, E). The seventh is dropped, and the
   seventh is the whole point (3→7, 7→3). The `guideTones` part uses `split(…,"shell")`'s RH,
   which holds only the third.
6. **BUG: the inversion cycle doesn't climb in most keys.** In F, G and A the second inversion
   drops an octave (F: F65-A69-C72, A69-C72-F77, then **C60**-F65-A69, then F77…). It only climbs
   properly in C and E. The guided "inversion cycle through the keys" uses F, G and A.
7. **The guided step text often doesn't match what plays.** `triads.major-triads` walks four roots
   around the circle of fifths, so "F major: F, A, C" plays F, C, G and D major. "D major" plays
   D, A, E and **B** major. "F♯ major" plays F♯, D♭, A♭ and E♭. The "A minor" inversion cycle plays
   **A major**, because `chordQualities` config is ignored when the spec fixes qualities. "Mixed
   major or minor" includes dim and aug for the same reason. A left-hand scale step plays the right
   hand, and "only the numerals show" still shows note names. Fix: one-root mode for
   construction exercises, and honour `config.chordQualities` and `hands`.
8. **"Test this module" in a guided module is the registry module's test.** Guided Module 3's
   final review pulls scales in sixths, contrary motion and Parallel motion in A major. Guided M5
   pulls 1-3-5-7-9 ninth arpeggios. Guided M6 pulls inverted sevenths. None of these has been
   taught yet. Course unit 1's test picks from all 12 keys (B major, F♯ major). Fix: build guided
   and course tests from the steps already taken, in the keys already used.
9. **Three overlapping curricula with different numbering.** Registry Module 3 is Triads, guided
   Module 3 is Inversions, and course unit 4 is Inversions. Nine registry exercises duplicate one
   another: M13 repeats M2 relative/parallel scales and M4 natural/harmonic families, M13 minor
   pentatonic ≈ M19 minor pentatonic, M5 "Same inversion across chords" ≈ "First inversion". A
   learner can't tell which path is "the course". Fix: say plainly that Guided is the course, the
   modules are the library and the old course units are retired (or merge them).
10. **Most exercises have no stated purpose.** 212 of 283 descriptions are the generated
    "Category: Title." The objective for every exercise is the same: "Play X accurately and evenly
    in the selected key." Also, Module 1 already offers a "Random mix" from the whole curriculum
    (ninths, secondary dominants). Fix: a one-line "what this trains / what to notice" for each
    exercise; hide "Random mix" until a few modules are done.

### Overall patterns

- **The harmony content is sound; the teaching mechanics are where it slips.** The modules cover
  the right material in a sensible order. The losses come from generators that ignore their spec
  (bugs 3–6) and from tests that show the answer (1, 2).
- **The guided text is good.** The say/praise/tip lines are warm, specific and correct (fingerings,
  why E–F is a half step, the Alberti bass, why minor borrows V). Where a training scores low, it's
  because the exercise underneath doesn't do what the words say.
- **Free/improvisation items have no feedback** ("anything you play counts"). The modules ask for
  "target chord tones on strong beats", yet nothing checks strong-beat chord tones, so learners
  just follow the suggested line. Fix: give soft feedback on one measurable thing per exercise,
  such as the share of chord tones on beats 1 and 3, or ending on the tonic.
- **Rhythm exercises ignore pitch but don't say so.** Validation is `rhythmOnly`, but the notes
  jump around (C F A G) and the text never says "any key is fine". Either use one repeated pitch
  for the first rhythm lessons or say that only timing counts.
- **Spelling unfriendly to beginners.** E♭♭, C♭ and F♭ appear in random-root triads, dim7 chords
  and random intervals. 7/8 in A minor spells G♯ as A♭. Prefer the simpler enharmonic for random
  roots (G♯m rather than A♭m with C♭).
- **One hand vs two:** mostly appropriate. Diatonic exercises always add an LH root even when the
  step says `hands: "right"`. That's harmless, but the text and the notes disagree.

### Lowest-scoring items

| Item | Score | Why |
|---|---|---|
| M5 Random inversions of one chord | 1 | No inversions are played (BUG 3) |
| M5 Mixed chords and inversions | 1 | All root position (BUG 3) |
| M3 Suspended chords and resolution | 1 | No sus chords are played (BUG 4) |
| M15 Compact voicings omitting the fifth | 1 | Plays 7th chords, not 9ths (BUG 4) |
| M8 Seventh-chord guide-tone movement / M16 Guide-tone voice leading | 1 | The seventh is missing (BUG 5) |
| M1 Interval recall from a supplied root | 2 | The target note still falls and lights up |
| M3 Random chord construction from chord symbols | 2 | Same: the shape is shown |
| M4 Roman numeral recall | 2 | Note names still shown |
| Module 5 Inversions (overall) | 2 | 3 of 10 exercises broken; the cycle breaks outside C/E |
| Guided 2a, 2d, 2e, 3d, 4b, Course "Color" | 2 | Step text doesn't match the notes / broken lessons |

## Fundamentals modules (registry)

| Item | Purpose (as a learner sees it) | Score | Notes |
|---|---|---|---|
| 1 Intervals | Know and play the distance between two notes; hear blend vs clash | 3 | Learn items repeat one fixed pair 8 times (C–D♭ ×8), with names shown. That's following, not reading. Order is odd: "Consonance" (uses tritones and sevenths) comes before thirds, sixths and sevenths are taught. Recall is defeated by the falling target note. Random mode spells F♭. Good: diatonic intervals through a scale, and the harmonic consonance demo. Fix: vary the root each bar after bar 1; put consonance after the sevenths; blind recall; add an "identify by ear" step. |
| 2 Scales | Get each key's scale under the fingers, then patterns | 4 | Good progression: 1 and 2 octaves, hands separate, parallel, contrary, thirds and sixths, sequences. The theory never mentions thumb-under or fingering, the core skill (the fingering data exists; surface it). "Hands separately" (Learn) is listed after the 2-octave Drill. "Pentatonic and blues" is labelled Integrate but is just three scales. Relative/natural-harmonic comparisons are repeated in M13. |
| 3 Triads | Build any triad from its two thirds | 3 | Build-up texture (1, 3, 5, then the block chord) is excellent for construction. **BUG:** sus exercise plays no sus. Chord-symbol test shows the shape. "Random roots" is really the circle of fifths (fine, but the name is off). Double flats (A♭dim = A♭-C♭-E♭♭) in random roots. |
| 4 Diatonic harmony | The seven chords of a key, and why each is major, minor or dim | 3 | Clear purpose, good LH root + RH triad texture. Roman-numeral recall shows note names (not recall). Major-vs-relative and natural-vs-harmonic are repeated in M13. The I–IV–V subset and leading-tone chord are good. Needs per-exercise "notice" text (all descriptions are generic). |
| 5 Inversions | Same chord, different bass note; move between chords with less hand motion | 2 | **BUG** ×2 (random and mixed play root position only). **BUG:** the cycle drops an octave in F, G, A. "Same inversion across multiple chords" duplicates "First inversion" and only checks pitch classes, so the bass isn't enforced. "Root position recognition" has nothing to recognise: it is just root-position diatonic triads. Closest transitions and seventh inversions are good. |
| 6 Arpeggios | Play chords one note at a time as accompaniment patterns and runs | 3 | Rich pattern set; Alberti and 1-5-8-5 are useful. "1–3–5" in 4/4 becomes 1-3-5-**1** each bar (an awkward fill). Use triplets or hold the 5th. Most items stay in one hand position, so they're broken chords. True arpeggio technique (thumb crossing) appears only in "Multi-octave", with no fingering note. 1-3-5-7-9 at Drill before ninths are taught (M15). |
| 7 Progressions | Recognise and play common chord loops by numeral in any key | 3 | 13 near-identical drills (same texture, same length). Redundant as a list; there's no "about" saying why each matters (doo-wop, Andalusian, ii–V). Good that voicing stays close. i–v6–iv6–vii°–i has a good explanatory line. Fix: an about line each; group into "pop loops / cadential / minor"; vary texture by default. |
| 8 Voice leading | Connect chords smoothly: keep common tones, move the others by step | 3 | Good concept and exercises (held common tones, descending bass line with prescribed inversions, moving bass). **BUG:** guide tones lack the 7th. "Ascending top voice" top line is C-F-G-**E**-F-G, which isn't ascending. Show the top-voice line on the staff, and fix the generator. |
| 9 Melodic reading | Read and play a melody from the staff: steps, leaps, motifs | 3 | Right idea, score view. But note names are printed under the notes by default (reading is bypassed). The stepwise melody is monotonous (C B C D C D E D E D E D E D…). "Mixed intervals" is a Test without any harder reading. Motif, Q&A and octave displacement are good. Fix: names off; a less trill-like stepwise generator; add rhythm variety by stage. |
| 10 Dyads | Play two notes in one hand; hold one voice while the other moves | 4 | Well served; held-voice exercises are a nice bridge to two voices. "Fourths and fifths" opens with all fourths (fifths are rare early). Fine one-handed. |
| 11 Two-hand independence | Play two different things at once, one new demand at a time | 4 | The best-designed module: an explicit step ladder, "Hands" lets you practise either part. A few big jumps (thirds and sixths over LH triads; RH inverted sevenths). Per-exercise descriptions are generic. |
| 12 Rhythm | Read and count note values, rests, syncopation, triplets, swing | 4 | Good sequence; pitch is ignored (`rhythmOnly`), which is right. But pitches jump and the learner isn't told pitch doesn't matter. Add counting text ("1 & 2 &") to each description. The LH-on-& integrate items are good. |
| 13 Minor tonality | How minor relates to major; why the 7th is raised | 3 | v–i vs V–i (and v7/V7) comparisons are excellent ear training. 3 of 9 exercises duplicate M2/M4, and minor pentatonic duplicates M19. Mixed-inversion minor progression is good. Merge the duplicates; add melodic minor (missing everywhere). |
| 14 Seventh chords | Build and use the six seventh-chord qualities | 4 | Clear and complete; construction, then transformation, then diatonic, then inversions, then shells. Dim7 spelled with B♭♭/F♭/C♭ is correct but hard; mixed qualities on random roots give E♭♭. Good. |
| 15 Ninth chords | Add colour with 9ths, and fit them in two hands | 3 | **BUG:** "Compact voicings omitting the fifth" plays 7ths. Order is backwards: "Add9 vs maj9" comparisons (Learn) come before "Major ninth construction". Construction items are block only; use build-up as in M3/M14. Split/rootless items are good. |
| 16 Jazz harmony | ii–V–I, guide tones, comping, walking bass | 3 | Walking bass (chromatic approach) and comping are good. **BUG:** guide tones lack the 7th, and guide tones are this module's core idea (theory text says so). "Minor ninth vamps" vs "Minor seventh vamps": fine. |
| 17 Tension and resolution | Feel tendency tones and cadences | 4 | Leading tone, 4→3 and tritone, then authentic/plagal/deceptive: a good, clear set. "Isolated tritone" isn't isolated (full G7 in LH); play the tritone alone first. G7→C round the circle is a nice drill. |
| 18 Secondary dominants | Borrow a V to make another chord sound like home | 4 | Clear and well chosen (V/V, V/vi, V/ii, V/IV, chains). Short. No per-exercise note pointing at the new chromatic note (F♯ in D7 → G); add one. |
| 19 Creative integration | Improvise using chord tones, scales, motifs | 2 | Purpose clear, but nothing is assessed, so "chord tones on strong beats", "chromatic approach" and "scale-based" are indistinguishable to the learner except for the suggested line, which they'll copy. Fix: one soft metric per item (strong-beat chord-tone %, landing on the tonic, motif repetition). |
| 20 Meters | Count and feel 3/4, 2/4, 6/8, 12/8, 5/4, 7/8 | 4 | Good set; grouped clicks for 5/4 and 7/8. The 12/8 shuffle uses `subdivision: "swing"` (12/8 is already a triplet feel) and its melody plays B♮ over C7/F7 (a clash). The melody generator ignores dominant 7ths. |
| Test: this module / earlier / Random mix (×20) | Check what you learned | 2 | Notes still fall, so these test following. "Random mix" from Module 1 includes the whole curriculum. "Earlier modules" in random keys from M1 is a large jump. See problems 1, 8, 10. |

### Flagged exercises (beyond the module notes)

| Exercise | Score | Notes |
|---|---|---|
| intervals.interval-recall-from-a-supplied-root | 2 | Target label hidden, but the note is drawn and lit. |
| intervals.consonance-and-dissonance | 4 | Good demo; move it after the 6ths/7ths. |
| triads.suspended-chords-and-resolution | 1 | BUG 4. |
| triads.random-chord-construction-from-chord-symbols | 2 | Shape still shown. |
| triads.mixed-qualities-across-randomized-roots | 3 | E♭♭/C♭/F♭ spellings. |
| diatonic-harmony.roman-numeral-recall | 2 | Note names shown. |
| inversions.root-position-recognition | 2 | Nothing to recognise; rename "Root position" or mix positions and ask which. |
| inversions.random-inversions-of-one-chord | 1 | BUG 3. |
| inversions.mixed-chords-and-inversions | 1 | BUG 3. |
| inversions.same-inversion-across-multiple-chords | 2 | Duplicates "First inversion"; bass not enforced. |
| inversions.complete-inversion-cycle-… | 3 | Fine in C/E; BUG 6 elsewhere. |
| arpeggios.1-3-5 | 3 | Becomes 1-3-5-1 per bar. |
| voice-leading.ascending-top-voice | 2 | The top voice doesn't ascend. |
| voice-leading.seventh-chord-guide-tone-movement | 1 | BUG 5. |
| melodic-reading.stepwise-quarter-note-melodies | 3 | E-D trill for 10 notes. |
| minor-tonality.major-versus-relative-minor-tonal-centers | 2 | Same as scales.relative-major-and-minor-comparison. |
| minor-tonality.raise-the-seventh-… | 2 | Same as diatonic-harmony.natural-versus-harmonic-minor-chord-families. |
| ninth-chords.compact-voicings-omitting-the-fifth | 1 | BUG 4 (plays 7ths). |
| jazz-harmony.guide-tone-voice-leading | 1 | BUG 5. |
| tension-resolution.isolated-tritone-resolution | 3 | Not isolated. |
| meters.12-8-slow-blues-shuffle | 3 | Swing on 12/8; B♮ over dominant chords. |

## Course units (course.ts)

| Item | Purpose | Score | Notes |
|---|---|---|---|
| 1 First steps | Find your way round the keyboard: steps, C scale, first chord, steady time | 3 | Good choice of material. "Major triads" plays C, G, D, A (F♯, C♯) in the first unit's "first chord". The unit test picks from all 12 keys (B, F♯ major). Rhythm items don't say pitch is free. |
| 2 Scales and thirds | Both hands on scales, thirds, minor chords | 3 | Hands-together parallel scales in unit 2 is a big jump. "Minor triads" walks Cm, Gm, Dm, Am (E♭, B♭). The rest fits the goal. |
| 3 Chords in a key | The seven chords, I–IV–V, first two-hand progression | 4 | Coherent. Eighth notes and the F scale are filler, unrelated to the goal. |
| 4 Inversions and smooth changes | Turn chords over so the hand barely moves | 3 | The cycle is fine in C. But the last lesson, I–V–vi–IV, has no voicing set, so the payoff isn't connected to inversions. Set `voicing: "closest"` and say so. "Root position recognition" has nothing to recognise. |
| 5 Two hands together | Keep an LH pattern under an RH melody | 4 | Good ladder. "Harmonized melodies" and "Dotted quarters" are one-hand items in a two-hands unit; move them or say why. |
| 6 Arpeggios and broken chords | Chords one note at a time, through progressions, under a melody | 4 | Sensible. Multi-octave eighths come with no fingering note for the thumb crossing. |
| 7 Minor keys | Relative minor, raised 7th, minor progressions | 4 | Strong: v–i vs V–i is the right ear moment. i–v6–iv6–vii°–i in D minor is a hard Integrate item for a first minor unit. |
| 8 Seventh chords | The seventh chords and how they move | 3 | Goal says "the five seventh chords", but only three are taught (no half-dim or dim7). Shells and ii–V–I are a good finish. |
| 9 Tension and resolution | Why V7 goes home; cadences; borrowed dominants | 3 | Good core. "Tied notes and syncopation" is unrelated. Plagal is missing though the goal says "cadences". |
| 10 Color: ninths and jazz | Richer chords, comping, walking bass | 2 | Two of seven lessons are broken: compact voicings (BUG 4) and guide tones (BUG 5). The rest is good. |
| 11 Make music | Improvise over loops | 3 | Clear goal, but nothing is assessed (see M19). There's no unit test idea for free play; a "record and listen back" step would suit. |
| Unit tests / reviews | Check the unit in unfamiliar keys | 2 | Answer is visible (falling notes); all 12 keys from unit 1. |

## Guided trainings: Modules 1–3 (module01-03.ts)

| Item | Purpose | Score | Notes |
|---|---|---|---|
| **M1 Notes and intervals** | Learn the distances that matter and hear blend vs clash | 4 | Warm, clear, good order. Mostly following lit keys; add one "find it without the light" step. |
| 1a Half steps | The very next key, including E–F and B–C | 4 | Good choice of C, E, LH G. Each step is one pair ×8; 16 notes is long for one idea. |
| 1b Whole steps | Skip exactly one key | 4 | E→F♯ is a smart example. |
| 1c Thirds | Major vs minor third; thirds build chords | 4 | Good. The parallel-thirds step runs up and down two octaves (64 notes); trim with `measures`. |
| 1d Fifths and coming home | The stable fifth; melodies return to the root | 3 | Two ideas in one training. The melody step is a monotone trill, so "home" is weak. Split the "home" idea into its own step with a clearer phrase. |
| 1e Why some sound good and some don't | Consonance vs dissonance | 4 | Good. Tritone from F with the dominant-7th foreshadowing. |
| 1f Play with it | Free play with steps, thirds, fifths | 3 | Free play over a I–vi–IV–V backing before chords are taught. Fine as fun, but nothing checks "end on C"; that's one easy metric. |
| **M2 Chords** | Build triads anywhere | 3 | The text is excellent. The steps don't match the notes (see below). |
| 2a This is a chord | C, F, G major with the 4+3 shape | 2 | "F major: F, A, C" plays F, C, G, D major (circle of fifths); "G major… all white keys" plays G, D, A, E. Needs a one-root option. |
| 2b Minor chords | Lower the middle note | 3 | "A minor… on the white keys" plays Am, Em, **Bm** (F♯). The alternation step is perfect. |
| 2c The chords of the C scale | Triads on every scale note | 4 | Good. Says right hand, but an LH root is added. |
| 2d Black keys join in | D, E, A major | 2 | "D major" plays D, A, E, **B** major (B with D♯ before it's taught). |
| 2e Black-key roots | B♭, E♭, F♯ major | 2 | "F♯ major: all black keys" plays F♯, D♭, A♭, E♭. "Mixed major/minor" includes dim and aug (config ignored) and C♭/F♭ spellings. |
| 2f Play with chords | Your own progression | 4 | I–V–vi–IV plus free play; good. |
| **M3 Chord inversions** | Same notes, three orders; hand stays put | 3 | Clear text; two generator bugs undercut it. |
| 3a Root position | Root on the bottom | 3 | Fine as a reminder, but it's just diatonic triads again. |
| 3b First inversion | Third on the bottom | 3 | Good finger and interval text. The 7-chord walk jumps registers (G/B at G79, then Am/C at C60). |
| 3c Second inversion | Fifth on the bottom | 3 | Same register jumps. |
| 3d The inversion cycle through the keys | Walk root, 1st, 2nd, root up and back in several keys | 2 | **BUG 6:** F, G, A cycles drop an octave mid-climb. "A minor" plays **A major** (C♯). Good in C, E and LH C. |
| 3e Smooth changes | Choose the nearest inversion | 4 | Good and the right climax. |
| 3f Putting it together | Review intervals, chords, inversions | 3 | The two progressions are good. The final review is the registry Module 5 "earlier modules" test, which pulls scales in sixths and contrary motion in random keys. |

## Guided trainings: Modules 4–8 (module04-08.ts)

| Item | Purpose | Score | Notes |
|---|---|---|---|
| **M4 Chords in a key** | The chord family of a key and the progressions built on it | 4 | Strong text; keys C, G, F, D are well chosen. |
| 4a The chord family of a key | Major-minor-minor-major-major-minor-dim in any key | 4 | The per-key sharp/flat callouts are excellent. Diatonic steps add an LH root despite "right". |
| 4b Scale, then chords, then numbers | Numerals name chords by scale degree | 2 | Left-hand step plays the **right** hand (`hands` ignored by this generator). "Only the numerals show" still shows note names (problem 1). |
| 4c I, IV and V | The three primary chords | 5 | Clear, good keys, closest voicing explained. |
| 4d Minor chords and the odd one out | ii, iii, vi and vii° | 4 | Good. The vii°→I resolution text is precise. |
| 4e Pop progressions | Same four chords, different order and mood | 4 | Good musical context (doo-wop, etc.). |
| 4f Putting it together | Mixed review | 3 | The module test pulls registry M4, including natural/harmonic minor families, not yet taught (minor is guided M8). |
| 4g Play with it | Free play over a loop | 3 | Fine; no feedback. |
| **M5 Arpeggios and broken chords** | Turn block chords into moving patterns | 4 | Good ladder; the fingering guidance is a highlight. |
| 5a 1-3-5 | The chord spread out in time | 3 | Exercise plays 1-3-5-**1** per bar and walks all seven diatonic chords, but the text says "C, E, G". |
| 5b Up to the octave | 1-3-5-8 with correct fingers | 4 | Good fingering notes (RH 1-2-3-5, LH 5-4-2-1). |
| 5c Broken-chord patterns | Alberti, 1-5-8-5, rocking | 5 | Named and placed in real music; right hand choice per pattern. |
| 5d Inverted and longer arpeggios | Start on 3rd/5th; thumb under across 2 octaves | 4 | Good thumb-under text. A big jump from 5c. Consider a one-octave-plus-one-note step first. |
| 5e Arpeggios through progressions | Pattern stays, chords change | 4 | Good. |
| 5f Hands together | Parallel, alternating, under a melody | 4 | Good order. |
| 5g Putting it together | Mixed | 3 | The module test pulls 1-3-5-7 and 1-3-5-7-9 (sevenths and ninths not taught). |
| **M6 Two hands together** | LH holds harmony, RH sings; then swap | 4 | Clear ladder; good "don't look down" coaching. |
| 6a Left hand holds, right hand moves | Different jobs per hand | 5 | Ideal first two-hand step, in three keys. |
| 6b Left-hand chords under a melody | LH triads, then quarters, then inversions | 4 | Good. |
| 6c The left hand starts moving | Broken chords and arpeggios under a tune | 4 | Good balance tip ("RH louder"). |
| 6d Swap jobs | RH chords, LH line | 4 | Good warm-up first. |
| 6e A richer right hand | RH thirds/sixths, chromatic passing notes | 3 | Two hard new demands at once; split them, or add a hands-alone step. |
| 6f Putting it together | Independent rhythms, review | 3 | The module test pulls inverted-seventh items (not taught). |
| 6g Play with it | Your own accompaniment and tune | 3 | Fine; no feedback. |
| **M7 Rhythm and meter** | Count beats and subdivisions; feel 3, 6 and odd meters | 4 | Good counting text throughout. |
| 7a The steady beat | Whole, half, quarter, eighth | 4 | Doesn't say pitch is free; the notes jump C-F-A-G. Use one pitch for the first step. |
| 7b Mixing values and rests | Count through silence | 4 | Good. |
| 7c Dotted notes and syncopation | Long-short and off-beat accents | 3 | Step 3 (syncopated LH chords against an RH melody) is a big jump after two one-hand steps. |
| 7d Triplets and swing | Three per beat; long-short swing | 4 | Good explanation linking swing to triplets. |
| 7e Music in three and two | Waltz and march | 4 | Good. |
| 7f 6/8 and compound time | Two big beats of three | 3 | The first three steps are good. The 12/8 shuffle is tacked on (swing on 12/8, B♮ over dominant chords). |
| 7g Odd meters | 5/4 and 7/8 as groups | 3 | Good idea. 7/8 in A minor spells G♯ as A♭. The rhythm test pulls registry M12 two-hand items. |
| **M8 Minor keys** | How minor relates to major; raised 7th; minor progressions | 4 | Accurate, well-sequenced theory; good musical references. |
| 8a Relative and parallel minor | Same notes vs same home | 4 | Uses two ids that are the same generator (M2/M13 duplicates); harmless here. |
| 8b The natural minor chord family | i ii° III iv v VI VII | 4 | Good keys (Am, Dm, Em). |
| 8c Harmonic minor | Raise the 7th, see chords change | 5 | Correct, specific ("Am becomes A, C becomes C♯°, F becomes F+"). |
| 8d Why minor music borrows V | v–i vs V–i by ear | 5 | Exactly the right ear moment. |
| 8e Minor progressions | Ballad, rock, flamenco loops | 4 | Good context. |
| 8f Putting it together | Families, written inversions, review | 4 | Good; the bass-line listening cue is apt. |
| 8g Play with it | Minor pentatonic improvisation | 3 | Fine; no feedback. |

## Fix priority

1. Generator bugs 3–6 (small, local changes in `generators.ts`/`parts.ts`; add one test per
   exercise asserting the stated property: sus present, an inversion > 0 appears, guide tones have
   2 RH notes, the cycle's lowest note rises).
2. Honour `config.chordQualities`, `hands` and a one-root mode, so guided step text matches.
3. Blind mode for recall and tests; note names off by default for score-view Drill/Test.
4. Guided and course tests drawn from steps already taken.
5. About lines for every exercise; merge the duplicates; name Guided as the course.
