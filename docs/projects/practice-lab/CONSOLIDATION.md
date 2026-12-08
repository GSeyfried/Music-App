# Practice-tool consolidation audit (2026-12-08)

Deliverable for the [practice-tool consolidation audit](../product-backlog/README.md#practice-tool-consolidation-audit).
User direction: “I really want these practice widgets pinned down.” This document fixes
each activity's job and the shared systems underneath. Merges and renames that remove a
page are **recommended, awaiting the user's yes** (they change where people find things);
everything marked *built* is additive and already in the app.

## Inventory

| Activity | Job (what it promises) | Material | Input · pacing | Feedback · history |
| --- | --- | --- | --- | --- |
| Sing it back | Sing a phrase back and learn exactly which notes/timing to fix | Recorded references; generated scales and arpeggios | Mic · free or with click | Per-note analysis, score, attempt history |
| Scales | Generate a scale in your range to sing | Any tonic × 13 kinds | — (hands off to Sing it back) | Via Sing it back |
| Sheet music | Follow a written score in real time | Imported/bundled scores | Mic or MIDI · Follow/Wait | Live marks, session history |
| Theory | Read, name and build notes, intervals, scales, chords | Generated; keys; songs; Library chords | Onscreen piano, MIDI, letters, optional mic | Per-question feedback, session score |
| Voice check | Measure comfortable range | Sung sweep | Mic | Saved range (used everywhere) |
| Tuner & pitch | See pitch/chord live | Live input | Mic | None (monitor) |
| Pitch Glider (game) | Hold pitch steadily, musically | Library scales/melodies/references | Mic · continuous | Course completion, best score |
| Pitch Catcher (game) | Recognise a heard pitch | Generated pitches | Keys · waits for answer | Streak/choices |
| GROOVE Echo (game) | Repeat a heard rhythm from memory | Generated phrases | Pads, F/J, mic, MIDI · player-paced | Graded timing, adaptive difficulty |
| GROOVE Beat Lab (game, new) | Learn named beat types and get graded on playing them | Beat curriculum | Pads, F/J, mic, MIDI · play along with a count-in | Letter grade + breakdown, best per beat |

## Verdicts

| Activity | Verdict | Reason |
| --- | --- | --- |
| Sing it back | **Keep — the one listen-and-repeat session engine for the voice.** | Every sung exercise (scale, arpeggio, melody, reference) should end here rather than grow its own scoring. |
| Scales | **Recommend: rename “Scales & arpeggios”, keep as a generator page.** | It is a content picker for Sing it back, not a separate tool. Chords already hand off arpeggios to Sing it back (*built*); a chord picker on this page is the natural next step. |
| Sheet music | **Keep.** | Score following is unique. It now links to Theory via “Practise its chords” (*built*). |
| Theory | **Keep; unify every topic on the chord exercise's role model.** | Chords now use Staff/Name/Piano(/Sound) panels with one prompt. Recommended next: Notes, Intervals and Scales use the same panels, replacing today's six separate modes (Match notes and Construct notes are the Staff-prompt and Name-prompt directions of one Notes topic). |
| Voice check | **Recommend: fold into “Tuner & pitch” as a Range tab.** | Both are mic-only pitch tools; the range is a setup value, not an exercise. Keep the saved-range setting and the Glider/Scales links unchanged. |
| Tuner & pitch | **Keep (with Range tab above).** | Live monitor; no scoring. |
| Pitch Glider | **Keep (game).** | Distinct pitch-control job; content already shared through the Library. |
| Pitch Catcher | **Keep (game); later share content with Theory's Sound role.** | Same “hear → name” job as Theory with Sound as prompt, but as a game with falling choices. Share the pitch pools, not the UI. |
| GROOVE Echo | **Keep (game).** | Memory of a phrase. |
| GROOVE Beat Lab | **Build (new).** | Named beat types with a grade; shares Echo's input adapters and scoring. |

## Shared systems (pinned)

1. **Content:** every practisable thing is a Library item (scale, melody, chord, reference,
   score) and reaches activities through “Use it in…”. Activities never keep private lists.
2. **Voice sessions:** sung material becomes a `Reference` and runs in Sing it back
   (`notesTake` builds exact references for scales and arpeggios).
3. **Notation/naming/keys:** Theory's role model (one prompt, other panels answer) with the
   shared spelling model (`src/music/spelling.ts`) and chord catalog.
4. **Rhythm:** GROOVE input adapters (pads, F/J, mic attacks, MIDI) and `scoreRhythm`
   tempo-fitted timing scoring, shared by Echo and Beat Lab.
5. **Grades:** one vocabulary everywhere — `lib/scoreBand` bands and `ScoreBadge`;
   Beat Lab's letter grade maps onto the same bands.
6. **Never fail out:** a mistake never ends a session. Questions stay open until solved or
   skipped; timed games always finish the attempt and grade it.

## Built in this pass

- Library chord → Theory (every inversion); Library song / Sheet music → Theory (its chords,
  from chord symbols or read from the notes).
- Theory chord → Sing it back (arpeggio fitted to the saved voice range).
- Theory scale presets drawn with correct spelling (B major shows A♯).

## Built 2026-12-08 (user approved all three)

- **Scales & arpeggios** (`ScalesPage.tsx`): the scale card plus an Arpeggio card (root +
  chord quality → arpeggio fitted to the saved voice range → Sing it back). Page id stays `scales`.
- **Tuner & range** (`LivePage.tsx`): Tuner and Range tabs; the range finder (formerly Voice
  check) is the Range tab. The old `voice` page id still opens the Range tab, so saved Continue
  cards, the Games hub link and deep links keep working.
- **Theory: four topics** (Notes, Intervals, Scales, Chords) on one shared exercise
  (`TheoryExercise.tsx` + `src/theory/topics/*`). See the music-theory README.

## PENDING

- Real-user walkthrough of all three on the small Mac screen (native launch done only for build).
- Hub card for Voice check removed; if the range deserves a hub shortcut again, add it as a
  Tuner & range blurb link rather than a separate page.
