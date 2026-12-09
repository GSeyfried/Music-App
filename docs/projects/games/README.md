# Games (Pitch, rhythm, and reading games)

Navigation (2026-12-09, REQUESTS #20): there is no Games tab any more. Games are cards in the
Practice tab's Sing / Play / Read galleries (`src/nav/catalog.ts`), with the same page ids, and
each game page is on the shared page layout (`game` and `options` widgets, page Options, Esc
dashboard; [navigation](../navigation/README.md#practice-sing--play--read-requests-20-2026-12-09)).
Before that (2026-12-07): the Games tab opened on a hub grouped by skill
(Pitch: Pitch Glider · Ear: Pitch Catcher · Read: Rapid Fire, Wave, and Note Defence · Rhythm:
GROOVE Beat Practice/Echo, Beat Lab, Pulse Gap, and Rhythm Assessment). Range Finder
moved to Practice › Voice check (`src/practice/VoiceCheck.tsx`). Glider courses
come from the shared Library catalog (`src/library/`). See
[navigation](../navigation/README.md).

Rhythm-game direction, Echo, and the shared mnemonic/layered Beat Practice
engine live in [GROOVE](groove.md).
The larger percussion score/editor/calibration seams and their ownership are
tracked in [percussion follow-ups](PERCUSSION_FOLLOWUPS.md).

Pitch Catcher is an implemented no-microphone ear-training game: hear one
pitch, then catch its matching colored note while two, three, or four choices
fall from the sky. The notes wait at the catch line instead of failing a slow
answer. It supports 1–4 keyboard choices and replay, reveals both the caught
and correct pitch colors, and can add a choice after three correct catches.
The colored note picker controls which pitch classes can appear. Octave mode
either keeps every choice in one octave for that round or allows different
octaves across the saved voice range.

## Reading games (13g, implemented 2026-12-09)

Rapid Fire shows one note on the shared VexFlow stave. Wait mode ends after a
configurable number of notes and ranks accuracy before average response time;
Hardcore starts with the configured answer window, ramps toward a minimum, and
ends when its 0–3 lives are spent. Wave keeps several notes moving right to
left on one clef, always grades the leftmost note, replenishes the line, and
uses the same speed-ramp and lives rules. A wrong answer or timeout briefly
reveals the written answer.

Note Defence is the original launcher game from request 13g. Notes cross the
same shared VexFlow staff in discrete waves, with a short break before each
larger, faster wave. The launcher defaults to the nearest target; Up/Down or a
note click changes aim, Space or the loaded-answer button fires, and Tab/X or
Swap rotates the preset colored answer queue. Three answers can be previewed.
A correct shot removes its target; a wrong shot rotates the answer to the back
and costs a life; a target reaching the launcher also costs a life. Its own
0–3-lives setting uses 0 as endless practice, not sudden death.

Direct mode uses the shared A–G, MIDI, or microphone answer path and removes
the nearest matching target. The game keeps its state transitions in
`noteDefenceLogic.ts`, draws notes through `ReadingNotation.tsx` and
`notation/stave.ts`, and limits its canvas to the theme-token launcher, aim,
and shot overlay on the shared `useFrame` loop. Reduced-motion preference
removes projectile travel and lowers movement repaint cadence. Best scores use
the shared `scores.best` map.

Rapid Fire and Wave accept A–G keys and on-screen letter buttons, MIDI note-on events,
or the microphone's nearest clear pitch. MIDI and microphone answers can match
by pitch class or exact octave. They share `notation/stave.ts`,
`instruments-ui/heldNotes.ts`, `components/ui/ToolOptions.tsx`,
`lib/pageShortcuts.ts`, and `lib/useBestScore.ts`; only summaries and existing
engine events cross the frontend boundary. Play along links back to Rapid Fire
beside its view switcher.

PENDING: Alto/tenor clefs, key signatures, progressive curricula, and
transposing-instrument display are also future extensions rather than hidden
behaviour in these games. The starting speeds and wave sizes need real-player
tuning, and MIDI/microphone input still needs native hardware verification.

## Reading games reference check (2026-12-09)

Compared with: [musictheory.net / Tenuto](https://www.musictheory.net/exercises)
(commercial/free web exercises),
[Complete Music Reading Trainer](https://completemusicreadingtrainer.com/)
(commercial), and
[StaffWars](https://apps.apple.com/us/app/staffwars/id810405576) (commercial).

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Learners need control over clef, written range, accidentals, and whether octave counts. | Tenuto exercise customizer and FAQ | Handled with registry-backed clef/range/accidental/exact-octave controls. | — |
| Fast drills need keys and real-instrument input, not pointer-only answers. | Tenuto A–G shortcuts; Complete Music Reading Trainer's button, virtual-keyboard, MIDI, and microphone inputs | Handled with A–G, touch buttons, shared MIDI events, and optional microphone pitch. | Native MIDI/microphone verification PENDING. |
| Moving-note games need an adjustable ramp and readable beginner range. | StaffWars range progression and speed/difficulty updates | Handled with start/minimum/ramp settings, Wait mode, range limits, and 0–3 lives. | Real-player speed tuning PENDING. |
| Acoustic detection can mishear pitches or mishandle repeated notes; octave/transposing-instrument expectations vary. | StaffWars Live update history and store feedback across reading trainers | Partly handled: microphone is opt-in, stale pitch is rejected, MIDI is available, and exact-octave matching is a setting. | Confidence UI, transposing instruments, and hardware validation PENDING. |
| Broad mixed-clef curricula and key-signature drills help progression beyond isolated notes. | Complete Music Reading Trainer and StaffWars feature sets | Missing by design in this slice. | PENDING: curricula, key signatures, and additional clefs. |

Deliberately different: Wait scores accuracy before speed so a beginner is not
rewarded for guessing quickly; Wave uses the same legible shared notation and
answer model instead of a themed projectile interface.

### Note Defence mechanics check (2026-12-09)

Checked before and after implementation, for behaviour only:

- [ZType](https://ztype.com/how-to-play) automatically locks onto the nearest
  enemy matching the first typed letter, uses waves that add speed and density,
  and spends lives when enemies reach the base. We retain nearest-matching
  direct answers and wave escalation, but make launcher target choice and its
  answer queue explicit so reading and planning remain visible.
- [Note Rush](https://www.noterush.app/) accepts real acoustic or MIDI
  instruments and offers landmark hints. We reuse the app's opt-in MIDI/mic
  path but keep the written staff unobscured; landmark hints remain part of the
  broader PENDING reading curriculum rather than a hidden assist.
- [StaffWars](https://apps.apple.com/us/app/staffwars/id810405576) established
  the advancing staff-note pressure mechanic and configurable range. We reuse
  only that general learning behaviour; Note Defence has original naming,
  launcher/queue rules, theme-token art, and no borrowed characters, levels,
  or assets.

Handled: nearest threat priority, visible target switching, configurable
speed/range/wave density, practice without game-over, real-instrument input,
and avoiding a wrong answer that permanently makes the preset queue
unsolvable (wrong shots rotate to the back). PENDING: adaptive help after
repeated misses, per-note error statistics, and native input/speed tuning.

Status: Games tab built (merged 1d34530). Pitch Glider and the Range Finder
were tested with the simulated engine only; the user is now playing them on
real hardware.

Pitch Glider now supports finite courses as well as free flight. Bundled
courses include six scales and four complete public-domain melodies (Twinkle,
Mary Had a Little Lamb, Ode to Joy, and Frère Jacques). Saved Practice
references also become courses through their summarized note/timing data; raw
audio never crosses the bridge. Courses move by whole octaves toward the saved
voice range, retain their relative durations, can be previewed with the piano,
and end with a distinct completion state.

Free flight now defaults to a shuffled queue of short interval phrases instead
of repeatedly enforcing one exact jump or choosing every target independently.
Each phrase is transposed into the current range and constrained by the maximum
jump and included pitch classes, so it stays musical while remaining dynamic.
The player can retain fixed jumps and include or exclude pitch classes
entirely. These filters apply only to generated free flight; authored scales
and melodies are not rewritten.

Pitch Glider inserts a visible quarter-rest breath after four sung targets by
default. Rests never collide or score, and both their frequency (including
Off) and beat length are settings. Note gates keep their exact opening geometry
but use paired notehead silhouettes at the opening edges so the stream reads
more like music than generic pipes.

Authored courses default to difficulty pacing: Super Easy spaces notes to 1/16
written speed, Easy to 1/8, Medium to 1/2, and Hard follows written tempo. The
existing editable speed factor is applied afterward. A Written tempo option
keeps difficulty limited to pitch/hold accuracy.

Pitch Glider currently scores one target note at a time. Full sing-through
melody matching—such as singing all of Twinkle and receiving per-note
matches/misses—fits the Practice Lab's reference-performance workflow and
remains PENDING there rather than being duplicated inside the arcade game.

Pitch Glider now uses exact semitone targets and has no hidden pitch or
stability verdict. Every pipe opening is drawn from that target's cents
tolerance plus the visible craft radius. Live `stabilityCents` expands a
clearly drawn wobble envelope, and the game only ends when that exact rendered
envelope touches a solid pipe. Pipe width provides the required steady-hold
time. The Super Easy/Easy/Medium values are PENDING real-voice tuning; Hard's
craft-centre clearance is fixed at ±25¢.

## Difficulty and note colors (implemented 2026-11-17)

1. **Difficulty and stability.** Super Easy / Easy / Medium / Hard use
   descending visible pitch-clearance targets. Hard gives the craft centre
   exactly ±25¢ around the exact target semitone. Wider pipes at harder levels
   require the player to stay in that visible opening longer. Live stability
   expands the visible wobble envelope used for collision, so it can never
   cause a hidden death.
2. **Wall colors.** Each wall and opening takes the color of its exact target note
   (note color map `notes.colorMap`).
3. **Glider color.** The glider (and its trail) takes the color of the note
   currently being sung. A continuous nonlinear pitch mapping magnifies small
   cents changes near each semitone without changing note order or range ends.
4. **Target cues.** Every approaching pipe shows its exact colored target note
   and an up/down cue relative to the glider. Cues clamp to the visible band
   and keep their direction arrow when their target lies beyond it.
5. **Adaptive view.** The complete selected range remains eligible for pipe
   targets, while a smooth, zoomed pitch viewport follows the next pipe. The
   same pure transform maps craft and pipe collision geometry for drawing, so
   zooming cannot create a visual/collision mismatch. A stage fullscreen button
   uses the available monitor; the regular stage grows responsively as well.
6. **Adjustable pipe distance.** `games.pipeDistanceSemitones` sets the desired
   interval between consecutive exact-note targets. The nearest achievable
   interval is used at range edges, so raising it creates larger pitch jumps
   without changing the time available between pipes.
7. **Hands-free start.** Each round randomizes a prompted note name. Holding
   that pitch class in any octave for 250 ms starts the game; Play and Space
   remain available. Octave-specific prompts are PENDING.

## Shared pieces (consolidated 2026-12-09)

- The hands-free start uses the shared steady-note detector `src/session/hold.ts`
  with a pitch-class target. The Range Finder moved to Practice › Tuner & range
  and uses the same detector.
- Option rows use `components/ui/ToolOptions.tsx` (`SettingRow`, `ToolOptions`)
  instead of a `Setting` helper per game.
- Best scores live in `scores.best` (`lib/useBestScore.ts`, keys in
  `lib/scoreKeys.ts`). The older per-game maps are migrated when settings load.
- Beat Lab and Pulse Gap share the round shell `games/useBeatRound.ts`. Pulse
  Gap grades on the shared score bands, not on Beat Lab's letters. Whether all
  three rhythm games should share `groove.inputMode` is still PENDING.
- Pitch Catcher's note length is `preview.noteSeconds`.

## Reference check

Checked 2026-12-08 before and after this extension:

- [Yousician Singing](https://support.yousician.com/hc/en-us/articles/360000555665-The-best-way-to-practice-singing)
  separates Practice and Play, supports manual/automatic tempo reduction, and
  recommends slowing songs and working in small parts.
- [Singing Carrots](https://singingcarrots.com/docs/pitch-training-practice-virtual-piano-interface/)
  exposes BPM, pauses, comfortable-note limits, looping and a standard-notation
  view for the same pitch practice engine.
- [MyVocal](https://play.google.com/store/apps/details?id=com.ymc.myvocal)
  combines range-fit patterns with adjustable tempo and dedicated breathing
  work; Singpop teaches short melody lines before full sing-through.
- Community reports around beginner music trainers repeatedly call out being
  pushed to performance tempo too early. Vocal pitch-monitor discussions also
  report octave/harmonic jumps, reinforcing the existing rule that the game
  draws its measured pitch state and never invents a hidden verdict.

Handled here: much slower beginner song pacing, explicit breath windows,
notation-like targets, range/pitch-class control, and preserving a manual
written-tempo path. PENDING: adaptive tempo after misses, section looping, and
real-voice tuning of the new pacing/rest defaults.

## Reusable performance-to-start pattern (future/PENDING)

Games and practice tools should retain an explicit Play control while allowing
an optional musical prompt to start hands-free. Pitch Glider currently proves
the simplest form: sing a randomized note name. Future prompt recognizers may
ask the player to perform a piano chord, a scale, an interval such as a perfect
fifth, or copy a short bongo rhythm. The recognizer and latency rules must be
specific to voice, acoustic audio, MIDI, or touch input, but successful prompts
should feed one shared start action. Exact prompts, scoring, accessibility, and
whether octave matters remain PENDING.
4. **Play scales and Practice references in the game (implemented).** One
   opening is generated per note and spacing follows note duration. Course
   speed is a directly editable 0.05×–12× factor, with 1× derived from the
   course's written BPM rather than the old arbitrary scroll spacing.
5. **Public-domain song library (first set implemented).** Four melodies are
   bundled. Difficulty grouping and a larger catalog remain PENDING.
6. **Bring your own songs (research).** Import a melody from a MIDI or
   MusicXML file (MIDI import already exists). Getting a playable vocal line
   from a full mix (MP3, Spotify/Apple Music/YouTube) needs source separation
   plus pitch tracking, which is a heavy-model task (see
   polyphonic-analysis). Streaming services do not allow downloading or
   analysing their audio, so local files the user owns are the only route.
   PENDING.
