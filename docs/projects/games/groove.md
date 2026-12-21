# GROOVE rhythm mini-game family

Status: **Echo implemented 2026-11-18; shared Beat Practice engine, broad Beat
Lab curriculum, percussion engraving, rhythm Library/assessment, and Pulse Gap
implemented 2026-12-08.** Other family members remain exploratory/PENDING.

## Implemented: shared written percussion

`BeatNotation` engraves the same `RhythmPattern` consumed by playback and
grading. It writes a percussion clef, meter, tempo, rests, accents, beamed
eighths/sixteenths, triplets, and simultaneous kick/snare/hi-hat chords. Beat
Practice places the score beneath its mnemonic cells; Beat Lab pairs it with
the accessible step grid. The notation is therefore a view of the beat engine,
not a second rhythm description that can drift out of sync.

The score renderer and percussion renderer already share the lazy VexFlow font
and redraw infrastructure. Their content seam is tempo/meter plus timed musical
events: melody parts and Claude's chord/harmony work remain canonical `Score`
data, while drum exercises remain `RhythmPattern` data until the canonical
model can represent unpitched instruments without pretending that drum staff
positions are sounding pitches. Importing/exporting MusicXML unpitched notes
and combining a percussion part with a melody staff are **PENDING** that
mirrored Rust/TypeScript model extension.

## Implemented: Beat Practice and shared beat engine

Beat Practice uses the same content pattern as melody courses: declarative
course data becomes timed events, while playback, display, inputs and scoring
are adapters. `src/games/beatEngine.ts` is the shared pure model and generator;
GROOVE Echo's scheduler/scoring and drum preview path consume its
`RhythmPattern`. This avoids a second transport, sequencer, drum synth or
results stack.

The first word cells each occupy one quarter-note beat:

| Word | Attacks | Note values |
| --- | --- | --- |
| Rest | none; keep counting | quarter rest |
| Pear | `1` | quarter |
| Lemon | `1 &` | two eighths |
| Trip-o-let | `1 trip let` | three even eighth-note triplets |
| Coconut | `1 e &` | two sixteenths, then one eighth |
| Watermelon | `1 e & a` | four sixteenths |

The built-in courses are Coconut coconut, Watermelon, Watermelon lemon, and a
four-cell Fruit mix, plus Play and rest and Trip-o-let. Each card shows its
spoken syllables and metric counts. A setting can add an eighth-note hi-hat or hi-hat plus
snare backbeats; those are real phrase events, not decorative playback. The
word cards expose every syllable/attack before the attempt because this is
guided practice, while Echo intentionally keeps its future phrase hidden.

Both reasonable timing behaviours are implemented: **Follow the pulse** keeps
a quarter-note guide sounding and scores against the selected BPM; **My own
tempo** reuses Echo's tempo fitting and scores rhythmic proportions. Inputs all
normalize to kick/snare/hi-hat events: touch pads, configurable F/J/K, A/S/D or
1/2/3 computer-key maps, configurable GM-style MIDI notes (36/38/42 defaults),
or threshold-gated microphone attacks. A microphone cannot distinguish
simultaneous kit voices reliably, so its scoring view collapses layered events
at the same instant and scores timing only.

External piano/MIDI controllers use the same explicit three-lane mapping in
every GROOVE mode: `groove.midiKickNote`, `groove.midiSnareNote` and
`groove.midiHatNote` default to General MIDI notes 36, 38 and 42. They are
editable in the GROOVE options, so a pianist can assign any three keys; note-on
events are reduced to kick/snare/hi-hat by the shared `useDrumInput` adapter.
Unmapped notes are ignored, and no second keyboard or game-specific MIDI map is
maintained.

## Implemented: Beat Lab (2026-12-08)

Graded practice of **named beat types**. Code: `src/games/BeatLab.tsx`, curriculum and
grading in `src/games/beatLabLogic.ts`, audio in `scheduleBeatAttempt` (`src/audio/drums.ts`),
shared inputs in `src/games/useDrumInput.ts` (Echo uses the same hook).

- **Curriculum (21 beat types, 5 families):** Foundations (quarters, halves, rests,
  backbeat), Subdivisions (eighths, offbeats, triplets, sixteenths, dotted), Grooves (rock,
  swing, shuffle, bossa), Syncopation (Charleston, anticipations, tresillo, son clave 3-2 /
  2-3, rumba clave), Other meters (waltz, 6/8). Original or traditional public-domain figures,
  each with a suggested tempo and a one-line listening tip.
- **Attempt:** optional demo bar → one count-in bar → N bars played along with the
  metronome (throughout / count-in only / off). The attempt always runs to its end; misses
  and extra hits never stop it. Early first hits just before the downbeat still count.
- **Grade:** tempo-fixed `scoreRhythm` (coverage, timing, drum choice) → letter A–E (or the
  app's score bands), plus average early/late tendency, steadiness (spread), right-drum
  percentage, one line of advice and a per-hit timeline coloured on time / early / late /
  missed. Best score per beat type is saved; Again, Slower, Faster and Next beat type follow.
- **Latency:** `groove.latencyOffsetMs` cancels constant input delay (mic, Bluetooth). Echo
  needs none because it times from the player's first hit.
- **Pattern display:** a static step grid (always / before start / never). Unlike Echo it is
  a reading exercise, so the grid may show, but there is never a moving playhead.
- **Crash safety:** every game and practice page sits in an `ErrorBoundary`; a render
  error shows a restart card for that page only. Grading errors fall back to an
  “attempt could not be graded” message.
- **Library and assessment:** all 21 patterns are searchable in the shared
  Library with engraved notation and an Open in Beat Lab action. Rhythm
  Assessment summarizes attempted coverage and best-score averages by family.
  Its setting chooses between the next untried exercise and the least-developed
  family; Beat Lab exposes the same recommendation after an attempt.

### Reference check (Beat Lab, 2026-12-08)

| Product | Relevant behaviour | Lesson / status |
| --- | --- | --- |
| [Melodics](https://www.melodics.com/support-articles/support-scoring) | Colours hits perfect / early / late; partial credit for early/late, deductions for misses; acoustic drums less precise, [calibration](https://support.melodics.com/en/articles/8641253-guide-to-calibrating-acoustic-drums-with-melodics) recommended | Handled: early/late/on-time timeline and partial timing credit; latency offset setting. PENDING: guided calibration (tap along to clicks and measure the offset automatically) |
| [Complete Rhythm Trainer](https://apps.apple.com/us/app/id1550799056) | Chapters of drills, stars per drill, customisable tempo/meter | Handled: families, best grade per beat, tempo control. PENDING: chapters that suggest the next beat by grade |
| [EarMaster forum](https://earmaster.com/forum/viewtopic.php?p=17292) | Users get “off beat” for claps they felt were on time; replies blame mic latency and clap detection | Handled: latency offset, microphone mode grades timing only, advice names a constant early/late tendency instead of just “wrong” |

After-build: all three handled items are implemented and tested. Real-hardware latency on mic
and MIDI drums, and whether letter E should read differently, remain PENDING.

## Implemented: Pulse Gap (2026-12-08)

Pulse Gap gives one audible four-click guide bar, then removes the click and
all animated pulse cues for 1–8 silent bars. The player continues quarter-note
taps through touch, keyboard, MIDI or acoustic microphone input. It reuses
`scheduleBeatAttempt`, `useDrumInput`, the Beat Lab quarter-note pattern and
the same grader/latency offset. Results report matched/missed/extra taps,
average fast/slow drift, timing spread and a saved best. This is deliberately a
small internal-pulse assessment, not another transport.

### Reference check (Pulse Gap and assessment, 2026-12-08)

| Product | Relevant behaviour | Lesson / status |
| --- | --- | --- |
| [Gap Click](https://www.gapclick.app/) | Alternates audible click patterns with visible silent measures | Handled: explicit guide then silent section. Deliberately different: no moving silent-bar cue, so the display cannot become the replacement metronome |
| [Timing](https://apps.apple.com/gb/app/timing-metronome-rhythm/id6834845847) | Drops the click for selectable bar lengths and reports drift/steadiness | Handled: selectable 1–8 silent bars, signed average drift, spread and saved best |
| [PulseMaster](https://apps.apple.com/gb/app/pulsemaster-rhythm-trainer/id6762281595) | Uses loud/silent bars and subdivision drills | Handled by separation: Pulse Gap assesses quarters; Beat Practice/Beat Lab own subdivisions |
| [Melodics hit feedback](https://support.melodics.com/en/articles/6777061-get-started-with-melodics) | Early/late/perfect feedback also has non-colour icons/high-contrast alternatives | Partly handled: text labels and numeric timing do not depend on colour. PENDING: a dedicated high-contrast timing view |

After-build: the guide/silence schedule, all four existing input adapters,
grading, Library routes and recommendation logic are implemented. Native
speaker/input timing and the right default silent length remain PENDING
hardware checks.

## Implemented: Echo

Echo plays a generated two-drum phrase after a four-click count-in, then gives
another four-click count-in before a player-controlled performance window. The
answer starts on its first hit and ends only when the player presses Done, so a
slow answer is not failed. Scoring fits the answer's tempo and evaluates its
rhythmic proportions. The player answers through the shared three-pad,
computer-keyboard, threshold-gated microphone, or configurable MIDI
drum/controller adapters.

The performance view shows accepted system beats as they occur and accepted
player beats as they arrive, using distinct kick/snare/hat shapes; it never reveals a
future beat. After the player finishes, results show matched, missed and extra
hits, tempo-fitted timing error, answer tempo, drum-choice accuracy where
applicable, a post-performance timeline, and a saved best score per difficulty.
Scores of 80+ automatically advance difficulty; Hard success raises tempo.
Scores below 55 make the next round easier (or slow Easy by 6 BPM), while the
middle band keeps the same challenge. Echo shows the result briefly and then
starts the next phrase automatically, continuing until the player leaves or
turns off Keep going.

The mode dropdown also includes **Free drums**, an unscored input visualizer for
testing the same adapters before starting a scored exercise.

## Reference check (2026-12-08, before and after build)

Compared with [Groove Pizza](https://www.musedlab.org/groovepizza/) (educational
rhythm creation, including an accessible keyboard/speech version),
[Groove Scribe](https://github.com/montulli/GrooveScribe/blob/master/gscribe_about.html)
(open-source drum notation/playback; behaviour and documentation only),
[Musicca Rhythm Dictation](https://www.musicca.com/rhythm-dictation) (commercial
ear-training workflow), and Rhythm Trainer's public store feedback. Fruit-word
values were checked against the South Carolina arts teaching guide and the
[Melbourne Symphony Orchestra food-rhythm sheet](https://melbournesymphonyorchestra-assets.s3.amazonaws.com/assets/File/4872.pdf).

| Gap or recurring problem | Source | Us | Action |
| --- | --- | --- | --- |
| Keyboard access, speech/sonification and selectable visual encodings | Accessible Groove Pizza | Partly handled: three keyboard maps, spoken-word labels, non-color lane shapes | PENDING screen-reader and full keyboard-only hardware pass |
| Tempo control, metronome/count-in, layered editable drum voices | Groove Scribe | Handled for tempo, count-in and three generated layers; no free editor | Editor is PENDING; reuse Song Builder rather than build another sequencer |
| Device/input latency makes correct taps grade late | Rhythm Trainer store reviews and user reports | Partly handled: registry tolerance and own-tempo scoring; per-input calibration absent | PENDING calibrated offset per acoustic, MIDI, keyboard and touch adapter |
| First attack lost or duplicated at a phrase/line boundary | Rhythm Trainer Play review | Handled structurally: player origin is scheduled once and attempts end only on explicit Finish | Add a native timing regression when input time can be injected deterministically |
| Missing or ambiguous rests/subdivision notation confuses learners | Rhythm Trainer reviews; food-rhythm teaching sheets | Handled: explicit rest and triplet cells, standard engraving, syllables and metric count labels | Test wording with teachers remains PENDING |
| Coconut incorrectly treated as a triplet because it has three syllables | Food-rhythm references and recurring teaching discussions | Handled: Coconut is `1 e &` (sixteenth, sixteenth, eighth); an even triplet will use another word | Unit-tested offsets |

Deliberately different: guided Beat Practice reveals the complete phrase
because it teaches subdivision vocabulary. Echo retains the no-future-beats
memory-game rule. The first slice uses generated synth drums already present in
GROOVE; sample kits remain owned by Song Builder/sound-library work.

PENDING real-hardware tuning: microphone event-delivery latency, the −24 dBFS / 18 dB
noise thresholds for bongos versus hand claps, the 140 ms proportional timing
window, phrase density, synthesized drum sound, external drum note defaults,
and whether count-ins should vary by difficulty.

After-build verification (2026-12-08): typecheck, all 505 frontend tests, all
271 engine tests and realtime no-allocation tests, reference verification,
production frontend build, and `cargo build -p voiceloop` pass. `tauri dev`
repeatedly rebuilds because generated `src-tauri/resources/scores/catalog.json`
triggers its own resource watcher, so a native visual/hardware pass remains
PENDING rather than being inferred from the successful builds.

GROOVE is a family of short timing exercises for voice, acoustic instruments
(including bongos and piano), MIDI controllers, and touch. The shared design principle is that visuals reward
rhythmic performance without revealing upcoming beats. The player should train
accuracy, consistency, memory, internal pulse, subdivision, and recovery—not reaction to a chart that
pre-announces the answer. Any cue language, accessibility aid, or difficulty
model remains PENDING until tested with real users and hardware.

## Candidate games

- **Echo** — repeat a heard rhythmic phrase from memory after it finishes; vary voice,
  instrument, MIDI, and touch input as separate input modes.
- **Pulse** — first slice implemented as Pulse Gap: sustain quarters after a
  guide bar disappears and score drift/consistency. Gradual fades remain PENDING.
- **Crossfire** — practice syncopation and polyrhythms across two rhythmic roles
  while preserving the shared meter.
- **Missing Musician** — perform the absent percussion part of an arrangement while
  listening for the surrounding groove.
- **Groove Builder** — create or import rhythms, then practice reproducing and
  layering them, adding complexity only after timing remains stable.
- **Rhythm Reactor** — accurate playing powers an immersive visual environment;
  the effects respond to performance without displaying the next event.
- **Tempo Survivor** — maintain timing through changing tempos or controlled
  interruptions, with recovery valued over perfection.
- **Ghost Beat** — maintain a rhythm through periods of silence, testing
  internal time rather than visual tracking.
- **Drum Duel** — exchange rhythmic phrases with a virtual musician; evaluate
  placement, feel, memory, and recovery rather than speed alone.

## Shared constraints and open questions

- Keep a visible Play action, with an optional performance-to-start prompt.
  Rhythm games may eventually begin after the player copies a short bongo beat;
  pitched tools may use a note, chord, scale, or interval prompt.
- Input adapters should reduce voice, instrument, MIDI, and touch to timing
  events/summaries; raw audio must not cross the Tauri bridge.
- Visual feedback may show what was played, current pulse health, and earned
  effects, but must not expose future beats or hidden answer timing.
- Difficulty should be phrased in musical terms (subdivision, density,
  steadiness, tempo change, and recovery). Exact thresholds, scoring, colors,
  latency compensation, and accessibility modes are PENDING and belong in the
  settings registry only when implementation begins.
- Games now share the Beat Lab scheduling/input/scoring contracts. PENDING:
  calibrate latency per input mode and distinguish free timing from
  intentionally expressive timing.
- Typed seams for calibration, sample kits, an editable groove document and a
  mixed-score percussion part are recorded in
  [percussion follow-ups](PERCUSSION_FOLLOWUPS.md).
- PENDING: test whether touch can express the same timing exercises without
  turning the experience into a reaction game.
