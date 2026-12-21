# Play Along: Fundamentals

**Status (2026-12-20): built.** 217 exercise presets across 20 modules, all
generated in every key (tested across all 12 tonics), opened on the shared
falling-notes player. Physical-keyboard checks are listed under PENDING.

Play Along: Fundamentals is a generated-practice companion to Play Along:
Practice. It uses the same MIDI input, `LearnSong` timeline, transport,
falling notes, keyboard, output, looping, sections, judging, diagnosis and
progress machinery. Its only new engine is a pure, deterministic content
generator. It must not add a second playback or scheduling path.

## Product contract

- A new **Play Along: Fundamentals** card appears beside Play Along: Practice.
- A registry of 20 modules exposes Learn, Drill, Test and Integrate exercises.
  Stages recommend an order but never lock an exercise.
- Module, exercise, tonic, scale, variation, hands, tempo and Regenerate are
  compact primary controls. Only relevant advanced controls are shown.
- Replay preserves the current seed. Regenerate changes the seed. Identical
  normalized configuration plus seed must produce identical `LearnSong` data.
- Each exercise provides a collapsible Learn panel from existing VoiceLoop
  knowledge sources plus a generated example in the selected key.
- The current chord symbol/Roman numeral, interval or scale degree is carried
  on generated events where applicable. Note names and other hints are
  independent toggles.
- Defaults are C major, 4/4, 60 bpm and a playable C2–C7 range.

## Reuse boundaries

```text
data/chords.json ─ generate ─▶ generatedChordCatalog ─▶ renderChord ─┐
spelling + scales + chordSources + wiki/lessons ─────────────────────┤
                                                                    ▼
Fundamentals registry ─▶ seeded pure generator ─▶ LearnSong + metadata
                                                        │
                                                        ▼
LearnStore.openGenerated ─▶ existing LearnSurface / transport / judges
                             / output / falling notes / DigitalKeyboard
```

Authoritative dependencies:

- Chord formulas, names, families and aliases: `data/chords.json`, consumed
  through `src/library/generatedChordCatalog.ts` and `src/library/chords.ts`.
- Chord references and inversions: `ChordRef` plus `renderChord`. Chord root,
  bass note and key tonic stay distinct.
- Key-aware theoretical spelling and intervals: `src/music/spelling.ts`.
- Scales: `src/practice/scales.ts` and `src/library/scales.ts`.
- Diatonic triads/sevenths and Roman numerals:
  `src/theory/chordSources.ts`; additional stacked-scale-degree material may
  use `src/wiki/scaleChords.ts`.
- Existing explanations: `src/theory/lessons.ts` and structured content under
  `src/wiki/content/`. Fundamentals selects/adapts these sources and adds the
  live key example; it does not copy them into exercise definitions.
- Player boundary: `LearnSong`, `LearnStore.openGenerated` and `LearnSurface`.

The private formula table in `src/learn/harmony.ts` is legacy live-analysis
code and is not a source for new exercises. No new chord or scale formula
table belongs in Fundamentals.

## Course, Modules view and tests

The page opens on **Modules** (`learn.fundamentals.view`): a guided piano
course (`course.ts`), units in teaching order (First steps → Scales and
thirds → Chords in a key → Inversions → Two hands → Arpeggios → Minor keys
→ Sevenths → Tension → Ninths and jazz → Make music). Each unit is a short
sequence of lessons drawn from the modules, with a suggested key and hands,
then a **unit test** and (from unit 2) a **review** of every unit so far.
A lesson is ticked after one pass at 90 % or better; **Continue** opens the
first unticked step, **Resume** the exercise played last (same key and
seed), and the view scrolls to the next step. Below the course, **All
modules** lists every exercise by topic. Nothing is locked.

Every module also ends with three tests: *this module*, *this and every
earlier module*, and *random mix*. Tests (`MixSpec`) pick a seeded set of
exercises, each in a random key and shortened to four measures, hide note
names, and join them one section per exercise (`concatExercises`), so a
section that trips you up can be looped. Regenerate gives a new test.

On the player, **Next lesson** follows the course. The bottom bar (also in
full screen) has **At the end: Loop / Continue to next** (`learn.fundamentals.atEnd`;
continue opens and starts the next step after a whole-exercise pass) and
**Skip to next**, always available. In full screen, right-click › **Lessons…**
opens the course and module list as a modal over the player (Esc closes it),
so you can move between lessons without leaving full screen. Also in full screen a
collapsible **Learn** pill (`learn.fullscreenLearnOpen`) shows the
exercise's explanation and, live, the chord you are holding.

## Guided lessons and the coach

- **Guided lessons** (`src/learn/fundamentals/lessons/`): 13 modules → trainings
  (a, b, c…) → steps. Each step is a Fundamentals exercise in a named key and
  hands, with words before (`say`), after a good pass (`praise`) and after a
  hard one (`tip`), freshly seeded every visit. The teaching plan is
  [LESSON_PLAN.md](LESSON_PLAN.md); `npx tsx scripts/check-lessons.ts` and the
  "guided lessons" test check every step (real exercise, generates, the named
  hands play, single-chord steps start on their key).
- **The coach** (`fundamentals/coachRules.ts`, thresholds `learn.coach.*`)
  listens to every pass: ≥ 5 % wrong keys → slower; chord changes ≥ 0.2 s
  late → slower and loop the slowest change; loose timing → slower; rough →
  much slower and Wait for me; clean → faster, Play instead of Wait, next
  step or a new key. With `learn.coach.auto` the tempo / mode change is
  applied before the next pass. Lessons advance only after a good pass.
- **Review**: [PURPOSE_REVIEW.md](PURPOSE_REVIEW.md) scores every module,
  unit and training for clarity of purpose; fixed so far: inversion cycles
  climb in every key, random inversions vary, sus / ninth chords keep their
  quality on scale degrees, steps apply chord qualities / measures / texture,
  rhythm exercises respect the hands, on-the-key triad exercises for lessons.

## Keys and looping

- ⌘← / ⌘→ previous / next step (lesson step, else exercise in the module;
  any page can register `onStep` on `LearnSurface`); ⇧← / ⇧→ start / last
  measure of the selection; ⌥← / ⌥→ measure start (again: previous measure)
  / next measure.
- **Change after N loops** (`learn.fundamentals.changeAfter`,
  `learn.fundamentals.changeMode`): while looping, after N whole passes the
  exercise changes. Smart: shape drills (scale, arpeggio, chords, diatonic,
  interval, dyad, tendency) go to the next key round the circle of fifths;
  musical exercises alternate new notes and a new key. PENDING: the same
  for Play along: Practice (it has Every key / Every type instead).

## Views, full screen and fingering

- **Sheet music or falling notes.** `songScore.ts` turns a generated
  `LearnSong` into a two-staff `Score` (RH treble, LH bass; overlapping notes
  in a hand go to a second voice; ties at barlines; triplets) so the existing
  `ScoreView` engraves it, with a cursor on the next notes. Each exercise has
  a default view (`display` in `registry.ts`): easy reading material is sheet
  music, harder material falling notes, and every third exercise shows both
  so the score stays familiar; tests are falling notes. Right-click the stage
  (or the full-screen header) to choose Automatic, Sheet music, Falling notes
  or Both (`learn.fundamentals.display`).
- **Full-screen header** (`learn.fullscreenHeader`, shared by every
  play-along page): one thin line with the exercise, key and quick controls
  (faint until hovered), the chord now · numeral → next, the chord you are
  holding, the measure, mode and tempo.
- **Fingering** (`learn.fundamentals.fingerings`, on by default) comes from
  the research dataset (`FINGERING_RESEARCH.md`, `data/piano-fingering.json`,
  compacted by `npm run fingering:gen`): major and minor scales in one and two
  octaves (contrary motion included), and triad, dominant 7th and diminished
  7th arpeggios. Disputed entries and pentatonic/blues (no standard) are not
  shown.

## Generator architecture

Pure modules under `src/learn/fundamentals/` (no React):

| File | Responsibility |
| --- | --- |
| `types.ts` | Config, one spec type per generator family, definitions, generated output |
| `theory.ts` | Keys and spelled scales (over `SCALE_INTERVALS` + `music/spelling`), diatonic chords by stacking scale degrees, chord quality lookup in the shared catalog, Roman-numeral parser (figures 6/64/65/43/42, ♭/♯, secondary `V7/x`), interval names |
| `voicing.ts` | Placed inversions, closest voicing (common tones held, minimal motion, optional top-voice direction), split / shell / rootless / no-fifth two-hand voicings within a ninth per hand |
| `meter.ts` | Written meter, quarter-note measure length and main-beat grouping (including compound and asymmetric meters) |
| `rhythm.ts` | Named meter-aware rhythm cells (pulses, swing, dotted, rests, syncopation, compound cells, hemiola and grouped odd-meter pulses) |
| `parts.ts` | Composable parts: progression realization in every texture, melody over a harmony, motif/question-answer phrases, walking bass, chromatic passing and approach notes |
| `generators.ts` | One generator per spec kind (interval, scale, chords, arpeggio, progression, diatonic, melody, dyad, independence, rhythm, tendency, creative) |
| `builders.ts` | `SongBuilder`: beats → `LearnSong`, concept labels on the chord track, held common tones, one key per hand per instant |
| `registry.ts` | The curriculum: every preset is a spec, with stage, defaults, relevant options and validation derived from it |
| `learnContent.ts` | Learn panel: concept, construction, practice advice, an example from the generated exercise, tension notes |
| `fingering.ts` | Fingering lookup over the research table (`fingeringData.ts`, generated) |
| `progress.ts` | History, concept mastery, per-key execution, best consistent tempo, difficult transitions, recent exercises (Resume) |
| `course.ts` | The guided course: units, lessons with suggested keys, unit tests and reviews |

Chord formulas, names and spelling come only from `data/chords.json` via
`renderChord`; scales from `SCALE_INTERVALS`; spelling from
`music/spelling.ts`. Fundamentals adds no formula tables.

The page (`src/learn/FundamentalsPage.tsx`) maps settings to a config,
generates on every change (like Play along: Practice), and opens the result
with `LearnStore.openGenerated`, so the transport, loops, sections, Wait /
Play along, tempo ladder, diagnosis, output and stuck-note handling are the
existing ones. Regenerate changes only the seed; the same config and seed
always produce the same song.

## Curriculum registry

The registry covers these modules and preset families from the product brief:

1. Intervals: semitone through octave; melodic/harmonic, directed, diatonic,
   mixed and root-recall variants.
2. Scales: one/two octaves, directions, separate/parallel/contrary hands,
   thirds/sixths, sequences, comparisons and pentatonic/blues patterns.
3. Triad construction: major, minor, diminished, augmented, suspended,
   quality mutation and symbol-driven construction.
4. Diatonic harmony: key triads, primary/minor families, leading-tone chord,
   order recall and major/minor comparisons.
5. Inversions: triad and seventh positions, cycles, random/consistent
   positions and closest transitions.
6. Arpeggios and broken chords: requested degree patterns, multiple octaves,
   inversions, hands and progression/melody combinations.
7. Chord progressions: all requested major/minor templates, prescribed or
   closest voicings and block/broken/arpeggiated/split-hand textures.
8. Voice leading: common tones, minimum motion, bass/top-line direction,
   leading tones and seventh guide tones.
9. Melodic reading: constrained steps/leaps, motifs, question/answer,
   chromatic approaches and chord-tone targeting.
10. Harmonic intervals and dyads: parallel/mixed dyads, harmonized melody and
    held/moving voice combinations.
11. Two-hand independence: the 14 progressive bass/chord/melody/rhythm
    combinations, with either part available for accompaniment.
12. Rhythm and groove: reusable meter-aware rhythm cells from whole notes through
    ties, syncopation, triplets, swing, compound-meter and asymmetric groupings.
13. Minor tonality: relative/parallel comparisons, natural/harmonic systems,
    raised seventh, dominant-to-tonic and minor applications.
14. Seventh chords: catalog-backed qualities, transformations, diatonic sets,
    inversions, shells, arpeggios and melody combinations.
15. Ninth chords: add9/ninth comparisons, transformations, practical split,
    compact and rootless voicings with a supplied bass.
16. Jazz harmony: major/minor ii–V–I, turnarounds, vamps, guide tones,
    comping, walking bass and extensions.
17. Tension and resolution: tendency tones, tritone/dominant/diminished
    resolution and cadence families with note-level explanations.
18. Secondary dominants: V/V, V/vi, V/ii, V/IV and applied-dominant chains.
19. Creative integration: constrained improvisation, motifs, approaches,
    call/response and accompaniment loops.
20. Meters and time signatures: 2/4, 3/4, compound 6/8, 9/8 and 12/8,
    hemiola, 5/4 grouped 3+2 and 7/8 grouped 2+2+3.

Preset definitions compose shared generators. They must not contain manually
authored MIDI note arrays except when an interval/rhythm formula itself is the
concept being taught.

## Configuration and settings

The page persists its current normalized configuration, seed, favorites and
progress through the global settings registry. Behavior and UI defaults each
have one registry owner and a row in `SETTINGS_INDEX.md`. Supported options
come from the selected definition, so irrelevant controls are absent rather
than disabled.

Advanced options include octave range, direction, chord qualities, degrees,
inversions, subdivision, length, ordering, accompaniment and melody
complexity. Hints are independent (`note names`, `fingerings`, and concept
labels). Fingering stays unavailable until a verified key-specific dataset is
added; no C-major fingering is projected onto every key.

The generated identity includes definition, semantically relevant config and
seed. Visual hints do not reset musical progress. Opening or regenerating an
exercise is explicit so a React render cannot stop playback accidentally.

## Validation and progress

Validation strategies are:

- exact pitch and timing;
- ordered pitch sequence;
- chord pitch classes;
- chord pitch classes plus required bass;
- flexible chord voicing;
- rhythm only;
- free improvisation.

Judging uses the existing `WaitJudge` / `PlayJudge` with two new options
(`judge.ts`): `match` (`exact`, `pitchClass` for chord-tone and
flexible-voicing exercises, `any` for rhythm-only) and `free` (extra keys
are not counted, for improvisation). Exact, ordered and required-bass
strategies use exact matching; the prescribed bass is part of the written
notes. `learn.fundamentals.judging` can force exact keys everywhere. Chord
spread uses the existing Wait-mode behaviour (any order, any spread) and the
Play-along window and chord-change allowance. Held common tones are written
as one held note (`learn.fundamentals.holdCommonTones`), so no fresh attack
is required.

Persistence separates:

- player preferences/passes by generated identity (existing
  `learn.exerciseProgress` convention);
- current configuration and favorites;
- conceptual mastery (`introduced`, `developing`, `fluent`, `integrated`);
- execution by tonic, hand, tempo and variation;
- recent accuracy, best consistent tempo and difficult transitions.

This schema reserves inputs for a future adaptive-session selector but the
first build does not silently choose a curriculum for the user.

## Delivery sequence

1. **Foundation:** types, seeded RNG, builder, rhythm and voicing primitives;
   adapters to chord/theory/knowledge sources; all-tonic tests.
2. **Registry and core curriculum:** all 20 modules registered with functional
   presets; generators compose shared pitch/rhythm/voicing plans.
3. **Page:** card/routing, compact relevant controls, advanced panel, explicit
   Generate/Regenerate, Learn panel and shared `LearnSurface`.
4. **Validation/persistence:** strategy metadata, supported judge extensions,
   stable identities, favorites/history/mastery and transition metrics.
5. **Hardening:** regression tests for Play Along: Practice, representative
   composites, stop/seek/loop output silence, all standard repository checks
   and native launch. Physical MIDI remains a named limitation if unavailable.

## Verification matrix

- Same configuration and seed deep-equal; new seed changes variable material.
- Every preset generates finite, sorted events, valid measures, nonzero
  durations and MIDI pitches inside its declared range.
- Representative exercises from every module produce 4–16 measures by
  default and open through `LearnStore.openGenerated`.
- Chord exercises use catalog IDs and `renderChord`; tests cover every chord
  quality requested by the brief, inversions, slash bass, ninth voicings and
  all 12 tonics.
- Scale/interval spelling checks include sharp, flat and minor keys.
- Voice leading tests common-tone preservation, minimum motion and independent
  bass/top voices.
- Rhythm tests ties, rests, subdivisions, triplets and syncopation at measure
  boundaries.
- Composite tests cover both hands, accompaniment and collision/range rules.
- Navigation/UI tests prove the card opens, irrelevant options stay hidden,
  Learn content changes with the exercise/key, and Regenerate changes only
  the seed.
- Existing Learn Songs and Play Along: Practice suites remain green.

## Reference check

Research on 2026-12-20 compared public product material, support pages and
user discussions. Commercial products were studied for behavior only; no code,
lesson text, exercise data or media was copied.

| Tool | Relevant behavior | Recurring problem | VoiceLoop response |
| --- | --- | --- | --- |
| [Sight Reading Factory](https://www.sightreadingfactory.com/focus/customization) | Procedural exercises with range, rhythm and difficulty controls; retry or generate new material | Players report generated music can sound artificial or unidiomatic | Deterministic Replay/Regenerate; constrained motifs, contours, harmony, cadences and voice leading. Style-specific phrase grammars remain PENDING |
| [Piano Marvel](https://pianomarvel.com/en/feature/practice-mode) | Broad technique curriculum, short sections, hands separately, flexible Practice and fixed-time Play modes | Duration/ties, strict timing, hint fragmentation and abrupt fingering/difficulty gaps | Reuse Wait/Play, loops and hints independently; separate pitch/timing/duration; verified key-specific fingering only (PENDING) |
| [Melodics](https://support.melodics.com/en/articles/6777027-practice-mode) | Falling notes, staged lessons, slow/loop/wait practice and automatic tempo changes | Latency-sensitive timing, unclear thresholds, rigid catalog and score chasing | Reuse calibrated player settings, expose seeded variations, keep metrics separate, and make Integrate/free play non-punitive |
| [musictheory.net exercises](https://www.musictheory.net/exercises) | Identification/construction drills with fine-grained customizers and repeatable configurations | Primarily abstract drills rather than performed musical phrases | Stable config/seed identity plus Learn/Drill/Test/Integrate performance stages; share/export remains PENDING |

Handled in the design: Replay versus Regenerate, relevant-only controls,
musically constrained generation, held common tones, explicit validation
strategies, independent hints, concept/key mastery separation and reuse of one
player. PENDING: verified fingering data, style phrase grammars, favorite
configuration export, adaptive sessions, physical-device latency tuning and
empirical chord-spread thresholds.

## PENDING

- Fingering: no standard exists for pentatonic/blues or for patterns (thirds,
  sequences); inversion and 7th-chord arpeggios rest on one source. See
  FINGERING_RESEARCH.md › PENDING.
- Sheet music shows held notes under moving notes in one hand as a second
  voice; more than two simultaneous lengths in one hand share voice 2.
- Add style-specific phrase grammars after the core generated phrases have
  been assessed musically.
- Define favorite export/share semantics without weakening local-first use.
- Build the adaptive session selector only after enough local progress data
  exists to evaluate its choices.
- **Timing check needed** (see the learn-songs README › Hardware checks).
- Course tests use exact-key judging for every part; a part that would
  normally accept any octave (chord exercises) is stricter inside a test.
- Validate on a physical MIDI keyboard: timing, chord spread, common-tone holds, per-hand accompaniment and
  stuck-note behavior on a physical MIDI keyboard.
