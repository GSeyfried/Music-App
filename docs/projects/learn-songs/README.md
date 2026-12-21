# Learn songs: Play along: Falling notes

Learn a song on a MIDI keyboard. Notes fall onto the app's keyboard, aligned
key for key. You select measures or a section, listen, then practise one
hand or both, either in **Wait for me** or **Play along**. The tempo rises as
you improve, and progress is kept per section and per choice of hands. It is
built for a Casio CT-S1 over USB MIDI (61 keys, C2–C7) and works with any
class-compliant MIDI keyboard.

Practice catalog card: **Play along: Falling notes** (`learn`). The older
score page is now **Play along: Sheet music** (`sheet`). Library › Use it in
offers both.

The companion card **Play along: Practice** (`learn-practice`) uses this same
stage, transport, judging, sections, loops, tempo ladder, diagnosis and MIDI
output for generated keyboard exercises.

Scales and arpeggios on Play along: Practice can run through **every key**
(circle of fifths) and **every scale / chord type**, one section per key or
type (`learn.exercise.everyKey`, `learn.exercise.everyType`). Songs and
exercises open with the whole piece selected (`learn.openSelection`).

The broader generated curriculum is designed and tracked in
[Play Along: Fundamentals](FUNDAMENTALS.md). It promotes the existing exercise
seam into a seeded registry while reusing the chord catalog, theory knowledge
and this same player rather than creating another playback engine.

**Status (2026-12-20):** built and tested automatically (Rust and vitest).
The native app was relaunched with the two acquired songs in the library.
Some checks need the physical keyboard and are listed under
[Hardware checks](#hardware-checks-need-the-keyboard).

## Audit: what existed, what was reused

| Need | Existed | Used / changed |
| --- | --- | --- |
| MIDI input, timestamps, hot-plug | `midi_in.rs` (midir, rtrb rings, host-time mapping), `heldNotes.ts` | Reused. **Fixed**: CoreMIDI only reports hot-plugged ports on the run loop of the thread that created the first client, so a keyboard plugged in after launch never appeared. Fix: `midi_in::prime_hotplug_notifications()` runs on the Tauri main thread. **Added** auto-open (`hardware.midiAutoOpen`) |
| MIDI output | none | **New** `midi_out.rs` (own thread, pure `Planner`, Tauri `midi_out_*`) |
| MIDI files | `voiceloop-project/smf.rs` reader (notes, tempo, meter) | **Extended**: key signatures, markers, sustain, program. **New** `voiceloop-score/midi_import.rs` registered as a library `ScoreImporter`, so MIDI becomes the canonical `Score` |
| MusicXML, library, repeats | `voiceloop-score` (D-022), `score_expected` occurrences | Reused unchanged. Song timeline built from `Score` + occurrences |
| Keyboard | `DigitalKeyboard`, `keyboardGeometry` | Reused. **Extended** with `keyColors` (hand colours on keys) |
| Falling notes | `FallingNotes.tsx` (Play along) | Reused. **Extended**: fill, culling for long songs, barlines and beats, per-bar judging style, pressed-key glow, wrong-key marks, strike-line width. Play along: Sheet music is unchanged |
| Playback | preview piano (`preview.rs`), Web Audio fallback | Reused. **Added** `keep` (segmented playback without cutting held notes) |
| Score following | `follow.rs` (tempo-free, player-paced) | Not used here: this page is clock-driven (tempo-locked), which `follow.rs` lists as PENDING. See D-026 |
| Sections, progress | A–B loop, loop slow-down (Play along) | **New** `sections.ts` (named sections, chunks, chaining, tempo ladder), saved in `Work.practice.learn` |
| Theory | spelling (`music/spelling`), chord library | **New** small `harmony.ts` (chord at the playhead, inversion, Roman numeral) |
| Feedback | evaluation (`evaluate.rs`) after follow sessions | **New** `diagnosis.ts` (Codex). Research: [FEEDBACK_RESEARCH.md](FEEDBACK_RESEARCH.md) |
| Preinstalled scores | `seed_from_catalog` | **Fixed**: the bundle flattens `scores/` next to `catalog.json`, so every seed import failed silently. Both layouts are now accepted (test). Example `seed_library` seeds a library dir by hand |

## Architecture

```text
 .mid ─ smf.rs ─ midi_import.rs ─┐                      library (works/…/arrangements/*.score.json)
 .musicxml/.mxl ─ musicxml.rs ───┴─▶ Score ─▶ library ─▶ library_score + score_expected(occurrences)
                                                              │
 src/learn:  song.ts buildSong ─ fitToKeyboard ─▶ LearnSong (notes with hand, start/end s, measure)
             learnStore.ts ── transport.ts (one clock; wait hold) ──▶ FallingNotes + DigitalKeyboard
                 │  ├─ judge.ts  WaitJudge / PlayJudge  ◀── MIDI keys (useMidiEvents; echo guard)
                 │  ├─ output.ts  segments ─▶ preview_play{keep} | midi_out_schedule{keep}
                 │  ├─ sections.ts  sections, selection, recordPass (tempo ladder)
                 │  ├─ diagnosis.ts  findings + suggestion after each pass
                 │  └─ harmony.ts  chord at the playhead (optional)
                 └─ saves Work.practice.learn via library_update (debounced)
```

- **Hands:** staff 1 is the right hand and staff 2+ the left. The MIDI importer
  writes hands as staves: from track names ("RH", "Left"…), else from the
  tracks' mean pitch, else voice separation (`split_hands`). Voice separation
  keeps each hand near where it just was, within a 14-semitone span. It
  splits a wide one-hand group, and never uses a fixed middle-C line.
- **Timing:** song seconds at 100 % tempo. Every judging window is in real
  milliseconds (`window × rate`), so 50 % tempo is not twice as forgiving.
- **Segments:** playback is sent from the clock to the next point where it may
  stop (a wait step or the selection end) with `keep = true`. It is re-sent
  after seek, tempo change and hold release. Stop, loop wrap, seek and unplug
  silence every note and the pedal (`Planner::silence`: note-offs, CC 64 = 0,
  CC 123).
- **Never your playing:** accompaniment is never judged. Notes sent to the
  keyboard are logged, and a matching key within `learn.echoWindowMs` is
  ignored (echo guard).

## Practice modes

| Mode | Clock | Judging |
| --- | --- | --- |
| Listen | Runs | None; everything plays (on the keyboard and/or computer) |
| Wait for me | Holds at each step until it is played | Steps of the practised hands. Notes may be played `learn.wait.earlyMs` early. Chord notes can come in any order (rolled is fine) but must be down together (`learn.wait.requireHeld`). With `learn.wait.strict`, a held wrong key blocks until released. A repeated note needs a fresh attack. Starts on the first note (`learn.wait.autoStart`) |
| Play along | Runs (tempo-locked) | Nearest unmatched note of the pitch within `learn.play.windowMs` (real ms), graded on time / early / late (`perfectMs`). Wrong vs extra keys. Missed when the window passes. **Held too long is counted separately, never as wrong** |

Hands: Left / Both / Right. With `learn.accompany` on, the app plays the other
hand. `learn.guideVelocity` optionally plays your own hand quietly as a guide.

- **On a mistake** (Wait for me, `learn.wait.onMistake`):
  - *Wait for the right key* (default).
  - *Go back*: N beats (`learn.wait.backBeats`, default 1), or reset to the
    start of the measure or selection (`learn.wait.backTo`; a reset stays put
    when you are already on its first note). One jump per mistake: until you
    play a step right again, wrong keys neither jump nor count.
  - *Keep going*: a wrong key counts as your attempt and the music moves on
    once you have played as many keys as the step has notes (counted as
    mistakes). For a running clock regardless of you, use Play along.

**Chord change allowance (Play along).** Notes right after the hand moves
(a chord to a different chord, or a single-note leap of a 5th or more;
`changeNotes` in judge.ts) get `learn.play.changeGraceMs` (150 ms) extra late
time: on time up to perfect + allowance, a hit up to window + allowance, so
the key turns green instead of the note being missed and the press counted
wrong. How late the last finger landed is reported per pass as chord-change
speed (average, slowest, measure). **Change drill** (`learn.play.changeDrill`)
shrinks the allowance by a step (25 ms, floor 0) after each pass at the target
accuracy. Count-in plays only when you start (`learn.countInEveryLoop`).
Space plays / pauses on the Play along pages (`learn.spaceKey`).

## Sections and progress

**Motif sections (default, `src/learn/phrases.ts`).** Instead of equal
chunks, the song is split where the music repeats or breathes: a
measure-by-measure similarity map (exact, transposed shape, rhythm alone at
half credit, bass) finds repeated passages, and each barline scores rests,
long closing notes, big leaps and the bass landing on the tonic. Dynamic
programming picks the boundaries (2–8 measures, leaning to 4; settings
`learn.motif.*`). Sections that sound alike share a letter: A, A′ (varied),
B… With markers, each marked part is split on its own ("Verse · A"). Flying
comes out as 28 phrases (A A A′ B C A′ D D …); Interstellar's middle reads
F′ G F′ H, its repeating eight bars. "Split by: Motifs / Measures" on the
section bar switches (and rebuilds); sections you edited are kept, untouched
auto sections follow the setting. Sub-measure motifs (a phrase starting on a
pickup beat) are PENDING.

**Selecting.** Click or drag measures; Add next chains the next section;
Remove last undoes it (then trims a measure at a time); shift-click outside
extends, shift-click a selected measure unselects it and everything after.
While Loop is on, a bold "Loop end" line falls with the notes
(`learn.loopLine`, `learn.color.loopEnd`).

- Sections come from the file's markers (`learn.useMarkers`), else chunks of
  `learn.chunkMeasures`. You can rename (double-click), split, merge, make the
  selection a section, and reset.
- Measures strip: click or drag to select, shift-click to extend (or, on a selected measure, to unselect it and the rest). Section
  starts and trouble measures (most misses and wrong keys) are marked.
- Add next: extends the selection through the next section (chaining).
- Loop (`learn.loop`, `learn.loopRepeats`, `learn.restSeconds`), metronome.
- Count-in (Listen and Play along): one full bar (the next measure's when the
  selection starts on a pickup), with the beat number big on the stage. The
  clicks sound on the computer and/or the keyboard (`learn.clickOutput`; GM
  woodblocks on channel 10, in the same schedule as the notes). Wait for me
  has no count-in yet (it starts on your first note; PENDING: count in on
  Start, and an every-pass / first-pass-only setting for loops).
- Tempo ladder: after `learn.ladder.reps` passes in a row at or above
  `learn.ladder.target` %, the tempo rises by `learn.ladder.step` % (to 100).
  A good pass at 100 % is mastery. `learn.autoAdvance` then moves to the next
  section.
- Saved per song in `Work.practice.learn`: sections, selection, mode, hands,
  tempo, progress per (selection, hands) and recent passes. The last song
  reopens (`learn.lastWorkId`).

## Full-screen steps

Full screen has no section bar, so the controls gain **+1 measure** (adds the
next measure; right-click: add 2, 4 or 8) and **Next** (next section, or
forward by the selection's length, `learn.nextAction`; right-click for
either). The full-screen layer sits at z-index 150, under popovers (200), so
right-click menus open on top.

## Skipping and the full-screen menu

- **Scroll** on the falling notes (any mode, `learn.scrollSkip`) skips through
  the selection, down = ahead. It pauses and stays paused; Play, or your first
  note in Wait for me, starts a pass from there (count-in included). Such a
  partial pass is not recorded as progress or on the tempo ladder.
- **Up / Down** in full screen skip a measure ahead / back
  (`learn.fullscreenArrows`).
- **Double-click near the loop end line** (within `learn.loopLineGrabPx`)
  adds the next measure; elsewhere double-click toggles full screen.
- **Right-click** the notes in full screen: mode, hands, tempo, selection
  steps, Loop / Count-in / Click / Other hand, On a mistake, Exit.

## Full-screen help

Full screen hides the side panel, so after a pass with mistakes (findings,
or accuracy below the ladder target) a small **Help** pill appears at the
top right of the stage (`learn.fullscreenHelp`). It opens a box with the
summary, up to five findings and the suggestion with **Do that**; opening it
pauses (`learn.helpPauses`); closing or Do that dismisses it until the next
pass.

## Key and scale panel

With the theory overlay on, the side panel shows **Key: G♭ major** (from the
measure's key signature and mode at the playhead), the tonic in plain words,
and the relative key. Expanded (`learn.keyDetails`): the spelled scale with
degrees, the whole/half-step pattern, the key signature, why a note is named
as it is (each letter once, so C♭ = B in G♭ major), and each sounding note
with its degree and role (tonic, dominant…, or outside the key). Flying is in
G♭ major (six flats), so B is correctly written C♭.

## Keyboard range

The default is the CT-S1's 61 keys (`learn.keyboard`). When a song reaches
outside, a banner says how many notes are outside and what was done
(`learn.outOfRange`):
- **Shift** (default, per hand): a hand moves by octaves only when most of
  its notes are outside; otherwise only its outside notes fold by an octave.
  The hands keep their written places. (The first version moved the whole
  song, which put Interstellar's right hand an octave high and folded it onto
  the left hand; fixed 2026-12-20.)
- **Fold:** only the outside notes are folded.
- **Show:** the drawn keyboard is widened instead.

Folded bars have a dashed outline. The importer also reports `quantized`,
`handsGuessed`, `meterChangeMoved` and `overlapsShortened`.

## Songs acquired (2026-12-20)

Both are free downloads from Free Piano Tutorials (freepianotutorials.net),
with right and left hands on separate tracks. No licence is stated, so they
are for personal use only. They are git-ignored in `music/learn-songs/`
(each folder has a `SOURCE.md`) and imported into the app library.

| Song | Notes | Range | Fits 61 keys |
| --- | --- | --- | --- |
| Tom Odell, "Flying" | 1,457, 100 measures, 134 BPM | C♯3–D♯6 | Yes |
| Hans Zimmer, "First Step" (Interstellar) | 1,205, 88 measures, 100 BPM | E1–E6 | No: 89 left-hand notes below C2 fold up an octave; the right hand stays as written |

The Patreon arrangements the user linked are paid (the pages return 403), so
they were not fetched. Paid options are listed in each folder's `SOURCE.md`.

## Tests

- Rust: `midi_import` (8: hands from names / voice separation, ties over
  barlines, quantize, key spelling incl. E♯/C♭, key estimate, pedal, drums,
  meter change, format 0 channels, library import), `smf` (key, markers,
  pedal, program), `midi_out` (planner: timing, re-attack, keep, silence,
  validation; CoreMIDI end-to-end via a virtual destination), `preview`
  (keep), seeding (both catalog layouts).
- TS: `src/learn/learn.test.ts` (timeline, repeats, range fit, transport,
  wait and play judging, sections, ladder, harmony, bar/key alignment) and
  `diagnosis.test.ts`; `exercises.test.ts` covers pitches, spelling, hands,
  chord-chart sections, timing and the 61-key range.

## Exercises

**Play along: Practice** generates `LearnSong` timelines directly, then opens
them through `LearnStore.openGenerated`. It never creates a second keyboard,
falling-notes canvas, session loop or judging path.

- Scales cover every tonic and existing scale kind, one or two octaves,
  ascending/descending, right, left or parallel hands, and quarter/eighth/
  sixteenth notes. The scale spelling comes from `music/spelling`.
- Arpeggios use the chord catalog's voicings in root position or every
  inversion, one or two octaves, with the same hand and rhythm choices.
- Chord charts provide I–V–vi–IV, ii–V–I, I–vi–IV–V, 12-bar blues and
  i–VI–III–VII in every key. Each chord is one measure and its symbol is the
  section chip; the left hand can hold the root or play a broken pattern.
- A song's chords reads the open Library score through `songChords`, preferring
  MusicXML harmony symbols and using its written-note fallback when needed.

Generated exercise preferences and progress are stored in the app setting
`learn.exerciseProgress`, keyed by a stable exercise specification; the
Library remains unchanged. The generators fit C2–C7 by default.

PENDING: standard fingering hints and thumb-crossing diagnostics from the
research exercise model are not part of this generated `LearnSong` format yet.

Chord charts carry `LearnSong.chords` (time, name, number). Each chord's
label ("Am · vi") falls with it, just right of its top note
(`learn.chordLabels`: name and number, name, number, off). The number is the
progression's own Roman numeral, else worked out in the key (`harmonyOf`).
Library songs do not get these labels yet (PENDING: from MusicXML chord
symbols, or inferred).

**Header.** Play along: Practice opens with a header: a one-line summary
("Chord progression · C major · I–V–vi–IV · Both hands · 60 bpm") and the
controls for each part: Exercise, Key, Progression / Scale / Chord, Hands,
Tempo (bpm, times the tempo slider), then Octaves, Notes, Left hand.
Progressions have **Custom…**: Roman numerals in the key (`I vi ii V7`,
`vii°`, `i ♭VI ♭III ♭VII`; a written ♭/♯ is relative to the major scale) or
chord names (`C Am Fmaj7 G7`; suffixes from the chord catalog), one chord per
measure; unreadable tokens are listed (`parseProgression`). Hands for chord
charts: both, right (chords) or left (bass) (`learn.exercise.progressionHands`).

## Hardware checks (need the keyboard)

- [ ] Hot-plug: unplug and replug the CT-S1 while the app runs. It should
  reappear in Settings › MIDI input within ~2 s and reopen.
- [ ] Test note plays on the CT-S1; Listen plays the song on its sounds; Stop
  leaves no stuck note and lifts the pedal.
- [ ] Echo: with output to the keyboard, playback never shows as your keys.
- [ ] Timing: Play along grades feel fair at 50 % and 100 %.
- [ ] **Timing check (Fundamentals, needed):** on the real keyboard, confirm
  that the Play-along window (`learn.play.windowMs`), perfect window and
  chord-change allowance feel fair for generated exercises, including
  chords (spread between fingers), swing / triplet / syncopated rhythms,
  held common tones (no re-attack needed), pitch-class matching for chord
  exercises, and free play in Creative Integration. Tune the defaults from
  what you find, and check that Stop / loop / changing exercise leaves no
  stuck notes.

## PENDING

- **Local options pages (requested 2026-12-20).** The new pages (Play along:
  Fundamentals, Play along: Practice presets, the full-screen header) have no
  options page of their own. Options are settings, but localized: each page
  should have an options panel listing exactly the settings that affect it
  (view, chord names, fingering, judging, display, at-the-end…), so they
  don't have to be hunted down in global Settings. PENDING.
- **UI consistency (requested 2026-12-20).** The UI on the new pages is
  inconsistent (tab switches, header controls, card spacing, Options panel vs
  inline checkboxes, full-screen header vs Learn pill) and needs significant
  design work against `frontend/INTERACTION_DESIGN.md`. PENDING.

- Port `song.ts`/`judge.ts` to Rust for Pocket (D-026).
- A soft "follow my tempo" mode (research P0 #4) on top of the clock.
- Hand colours and sections in Play along: Sheet music; MusicXML rehearsal
  marks as markers.
- Video/audio transcription utilities (optional; kept out of the app).
- Visual grades on bars (early/late arrows, held-too-long tails; research P1 #7).

## Reference check

From general knowledge plus the research in
[FEEDBACK_RESEARCH.md](FEEDBACK_RESEARCH.md); "(unverified)" where it was not
checked hands-on.

| Tool | Relevant behaviour | Known complaints | Gap here |
| --- | --- | --- | --- |
| Synthesia | Falling notes, wait mode, hands, loops, MIDI out to the keyboard | Wait mode can accept held keys; MIDI-out echo doubles notes (unverified) | Fresh attack required: handled. Echo guard: handled |
| flowkey | Loop a section, hands separately, slow mode | Microphone detection unreliable; MIDI more precise | MIDI-first: handled |
| Simply Piano | Graded timing, step-by-step sections | Strict timing frustrates beginners; held notes marked wrong (unverified) | Real-ms windows (settings); held too long is not wrong: handled |
| Piano Marvel | Tempo ladders, assessment and scale drills | — | Tempo ladder and generated scales/arpeggios/chord charts: handled; fingering hints: PENDING |

Recurring problems checked: stuck notes on stop/seek/loop (handled:
`silence`), doubled repeated notes (handled: re-attack), keys drifting from
bars on resize (handled: measured alignment, test), out-of-range notes
(handled: warn + shift/fold), a held key satisfying the next step (handled).
