# GROOVE rhythm mini-game family

Status: **Echo implemented 2026-11-18; shared Beat Practice engine and first
mnemonic/layered course slice implemented 2026-12-08.** Other family members
remain exploratory/PENDING.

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
| Pear | `1` | quarter |
| Lemon | `1 &` | two eighths |
| Coconut | `1 e &` | two sixteenths, then one eighth |
| Watermelon | `1 e & a` | four sixteenths |

The built-in courses are Coconut coconut, Watermelon, Watermelon lemon, and a
four-cell Fruit mix. A setting can add an eighth-note hi-hat or hi-hat plus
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
| Missing or ambiguous rests/subdivision notation confuses learners | Rhythm Trainer reviews; food-rhythm teaching sheets | Current first courses have no rests; word cards show every attack subdivision | PENDING explicit rest cells and standard notation/count labels |
| Coconut incorrectly treated as a triplet because it has three syllables | Food-rhythm references and recurring teaching discussions | Handled: Coconut is `1 e &` (sixteenth, sixteenth, eighth); an even triplet will use another word | Unit-tested offsets |

Deliberately different: guided Beat Practice reveals the complete phrase
because it teaches subdivision vocabulary. Echo retains the no-future-beats
memory-game rule. The first slice uses generated synth drums already present in
GROOVE; sample kits remain owned by Song Builder/sound-library work.

PENDING real-hardware tuning: microphone event-delivery latency, the −24 dBFS / 18 dB
noise thresholds for bongos versus hand claps, the 140 ms proportional timing
window, phrase density, synthesized drum sound, external drum note defaults,
and whether count-ins should vary by difficulty.

GROOVE is a family of short timing exercises for voice, acoustic instruments
(including bongos and piano), MIDI controllers, and touch. The shared design principle is that visuals reward
rhythmic performance without revealing upcoming beats. The player should train
accuracy, consistency, memory, internal pulse, subdivision, and recovery—not reaction to a chart that
pre-announces the answer. Any cue language, accessibility aid, or difficulty
model remains PENDING until tested with real users and hardware.

## Candidate games

- **Echo** — repeat a heard rhythmic phrase from memory after it finishes; vary voice,
  instrument, MIDI, and touch input as separate input modes.
- **Pulse** — sustain a steady pulse while the metronome fades away and score
  consistency through the silent interval.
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
- PENDING: decide whether games share a transport/metronome contract, how
  latency is calibrated per input mode, and how free timing is distinguished
  from intentionally expressive timing.
- PENDING: test whether touch can express the same timing exercises without
  turning the experience into a reaction game.
