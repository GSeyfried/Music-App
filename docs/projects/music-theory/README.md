# Music Theory: exercises and learning material

Status: **chord translation exercise, spelling model and curriculum settings
implemented (2026-12-08); playback timeline, Learn sections and note-reading
curriculum PENDING.** Update 2026-12-09: four topics (notes, intervals, scales,
chords) with movable panels, the app-wide explanation panel, a glossary and one
lesson per topic are built (sections below; research and roadmap in
[LAB_RESEARCH.md](LAB_RESEARCH.md)). Chords come from the shared [chord catalog](CHORD_CATALOG.md).
Update 2026-12-09 (REQUESTS #14): the **Theory wiki** joins glossary terms, lessons, scale,
interval and chord pages and new connecting articles into one browsable knowledge base with a
starter learning path; see [WIKI.md](WIKI.md).

Built so far:

- `src/music/spelling.ts`: `SpelledPitch` (letter + alteration + octave), degree-based
  spelling (`spellAbove`, `spellScale`), key signatures, context-free spelling that
  matches `lib/tuner` `NOTE_NAMES`. `TheoryStaff` and Library chord views draw
  `SpelledPitch`es, so F♭ stays F♭.
- `src/theory/chordCurriculum.ts`: chord pools from settings over catalog `ChordRef`s,
  register-aware voicing, keys comparison (exact / voicing / inversion / different),
  one-step semantic distractors and enharmonic-aware grading.
- `src/theory/TheoryExercise.tsx` / `TheoryTrainer.tsx` (with `topics/chords.ts`): the
  role-based exercise below (Staff, Name, Piano, optional Sound). It began as
  `ChordTranslation.tsx`, which was folded into the shared topic exercise.

This project owns theory pedagogy and exercise behavior. It should reuse the
shared notation, keyboard, preview playback, Library content and theory model;
it must not grow separate note-name, piano or staff implementations.

## Chord translation exercise

Do not create a separate top-level mode for every direction. Show the same
representation panels around one canonical chord and assign their roles. The
app has exactly one **prompt/output** representation; the other two enabled
representations are simultaneous **learner input** choices. A quick role toggle
changes the prompt and therefore swaps the available answer surfaces without
leaving the exercise or generating a different chord.

The three default representations are:

1. **Staff notes as prompt** → answer on the piano or choose/type the chord name
   (for example `Cmaj7/G` or `C♯dim`).
2. **Chord name/symbol as prompt** → answer on the piano or construct/select the
   written notes.
3. **Piano voicing as prompt** → answer with staff notes or the chord name. This
   follows from the same role model even though Staff/Name prompts are the main
   initial workflows.

All three panels can remain visible: the prompt panel reveals its target, while
answer panels show their controls without revealing the solution. A single
toggle/badge on a panel makes it the prompt. Keyboard/MIDI can satisfy Piano;
the Staff answer can initially be a set of plausible rendered choices before a
full notation editor exists. Checking distinguishes correct chord but wrong
inversion from wrong quality, root or spelling.

**Sound** is a fourth representation in the same role system, disabled by
default. When enabled as the prompt it plays the target for ear-to-piano/name/
staff work. When enabled as learner input it listens through MIDI or microphone
and grades only to the confidence supported by the recognition subset. Do not
make Hear → Play the default Theory workflow, and do not build a separate sound
exercise state machine.

The staff must correctly place simultaneous notes, accidentals and ledger
lines. Keyboard input may be mouse/touch or MIDI. Microphone chord answers stay
informational until polyphonic detection is reliable enough for assessment.

## Playback and keyboard visualization

Whenever the user presses **Play/Hear** for a note, interval, chord, scale,
example or score passage and a piano keyboard is visible, the sounding keys
must highlight for their actual note-on/note-off durations. This applies across
Theory and should be shared by other listening surfaces rather than wired one
preview at a time.

- Use the shared note-color map when note colors are enabled; otherwise use the
  keyboard playback color.
- Chords highlight all sounding keys together; scales and melodies advance key
  by key; overlapping notes remain highlighted independently.
- Playback highlighting is visual state only and must not submit an answer.
- Theme changes and light/dark contrast must work while playback is active.
- The same playback event/timeline should drive audio, staff cursor/highlight
  and keyboard keys so they cannot drift apart.

## Learn section below each topic

Every Theory topic gets a **Learn** section beneath the exercise. It should be
useful as a reference before, during and after practice, not merely a tooltip.

Each topic lesson includes:

- a plain-language definition and why the concept matters;
- construction rules, notation conventions and vocabulary;
- several progressively varied examples, not one token example;
- staff examples paired with piano renderings and synchronized playback;
- examples in multiple roots, clefs, keys and registers;
- common confusions and a short explanation of why each answer is right;
- links that start a focused exercise using that example/topic.

Initial topics: staff notes and accidentals; intervals; scales/modes; triads;
major/minor/diminished/augmented quality; root position and inversions; seventh
chords; chord symbols; enharmonic spelling. Content should be structured data
(lesson blocks plus reusable musical examples), reviewable in source and usable
offline. Scores/examples must be original or clearly redistributable and follow
the repository's preinstalled-music rules.

## Curriculum settings

Theory settings must let the learner narrow or expand what can appear without
editing presets. Required independent pools:

- note spellings/letter names and staff range;
- naturals, sharps and flats (double accidentals can be a later opt-in level);
- clefs;
- chord roots;
- chord qualities: major, minor, diminished, augmented, suspended and later
  seventh/extended qualities;
- allowed inversion positions (root, first, second and, for seventh chords,
  third);
- prompt representation (staff, chord name, piano, optional sound) and enabled
  learner-input representations; exactly one prompt, normally two inputs;
- number and difficulty of multiple-choice distractors.

Empty or musically impossible combinations must be prevented or explained.
Difficulty presets may select sensible groups, but the underlying pools remain
individually editable. Proposed registry rows are in the Theory section of
[SETTINGS_INDEX.md](../settings/SETTINGS_INDEX.md).

## Accidentals and intelligent enharmonic spelling

The data model must represent a written pitch as a letter step plus alteration
and octave, not only a MIDI number or pitch class. `F♭` and `E` sound alike in
equal temperament but are not interchangeable in every theory question.

Default spelling behavior is contextual:

1. Preserve an imported or authored score's spelling.
2. For generated scales, spell each scale degree with the next letter name;
   choose its accidental from the interval pattern (for example an F-based
   scale needs an F of some alteration, not an E substituted for it).
3. For generated chords, spell root, third, fifth and extensions as chord
   degrees relative to the named root.
4. Respect the current key signature and conventional sharp/flat direction;
   avoid theoretically misleading convenience names.
5. Use common names only when there is no harmonic/notation context, while
   still allowing the user to include sharp and flat spellings in drills.

Answer equivalence is exercise-aware. A piano key or sung pitch can prove the
sounding pitch but cannot distinguish `F♭` from `E`; a notation/name exercise
can require the exact spelling. Feedback should say “same piano key, different
spelling” rather than simply “wrong.” Never silently rewrite source notation
to the app's current `NOTE_NAMES` preference.

Before implementation, introduce one shared `SpelledPitch`/`PitchName` domain
type and spelling service used by Theory, notation, score/lead-sheet display
and chord labels. Do not add another local note-name table.

## Topics and the shared exercise (built 2026-12-08)

Theory has four topics — **Notes, Intervals, Scales, Chords** — replacing the six old modes
(Match notes / Construct notes are Notes with a Staff or Name prompt). Each topic is a
`TopicAdapter` (`src/theory/topics/`) that generates, draws, names, grades and **explains**
questions; `TheoryExercise.tsx` provides the Staff / Name / Piano / (Sound) panels.

- **Full control per topic** (all in the registry, `practice.theory.<topic>.*`): Notes — each of
  the 21 spellings on/off, ledger lines, range, piano octave; Intervals — any of 18 intervals,
  up/down/together, starting notes, double accidentals; Scales — 13 types, starting notes, most
  accidentals, direction; Chords — roots, accidentals, qualities, inversions, key/song/Library
  sets. Each topic has its own prompt and answer panels. Beginner / Intermediate / Advanced
  presets write the pools; any hand edit shows “Custom”.
- **Explanations**: every wrong answer carries one (how to read the line/space with mnemonics;
  count letters then half steps; step pattern and the differing degree; chord stacking, the
  differing note, which tone is in the bass). `explainOnMistake` = open automatically / Why?
  button / off. A **Learn** section under each question explains the answer — shown only after
  an attempt or on “Show the answer and explanation”.
- **Keyboard**: 1–9 pick a choice, Enter (or N) goes to the next question after a solve, Enter
  checks a full chord on the piano. Optional auto-advance (`autoNextMs`).
- **Small screens**: one header row (title, topic tabs, score); options in a drawer that
  collapses to a one-line summary (remembered); panel and staff heights reserved, and the
  staff holds its height while redrawing, so a new question never moves the page.
- **Sound panel** (`soundPanel`) for every topic: prompt (hear it, then answer) or answer
  (sing/play to the mic — pitch class in order; chords by live chord recognition).

## Panels, layout and the three levels of settings (built 2026-12-08)

- **Panels** (Staff, Name, Piano, Sound) are movable: drag the ⠿ handle onto another panel;
  right-click (or ⋯) for Hide / Full–Half width / Move earlier–later / Show all / Reset layout;
  double-click an empty part for that panel's settings (or width, `panelDoubleClick`). The
  **Panels** button opens the page dashboard (show/hide, go to, settings, keys). The layout is the
  shared page layout (`widgets.layouts.theory`, [frontend](../frontend/README.md#widget-pages-shared-page-layout-2026-12-09));
  the ⠿ handle also moves with the arrow keys.
  The prompt panel can't be hidden; choosing a hidden panel as the prompt shows it again.
  Hidden panels are not answer panels.
- **Per-panel features**: Staff — size, contrast, note colours, note names (after answering),
  clef. Name — size, full name line. Piano — key names (default **off**), size, contrast, note
  colours.
- **Page options** — the ⚙ Options button in the Theory corner: topic pools, level, answer
  panels, **Answer in** (any panel, default / every panel), explanations, auto-advance. Every
  control has a hover description. The nav-bar “Theory options” button was removed so there is
  one Options entry point.
- **All Practice settings…** at the bottom of Options opens the app-wide Advanced settings tab.
- Fixed: switching topics crashed (“Theory hit a problem”) because the old topic's question was
  rendered by the new topic for one frame; questions are now tied to the adapter that made them.

### Reference check (panel layout)

Compared from memory of their documented behaviour: Grafana / Home Assistant dashboards
(drag, hide, per-panel menu, saved layout), musictheory.net exercises (fixed layout, per-exercise
options), DAW mixers (Logic/Ableton show-hide views). Recurring problems and status:
accidental drags while clicking controls — *handled* (drag only from the ⠿ handle); a hidden
element you can't find again — *handled* (Panels menu + Show all + Reset layout); saved layouts
breaking after an update — *handled* (`normalizeLayout` repairs unknown/missing ids); resizing
by dragging edges — **PENDING** (sizes are Small/Medium/Large and Half/Full width for now);
several named layouts — not applicable (user asked for the current layout only); touch drag —
**PENDING** (HTML drag-and-drop is mouse-only; the menu's Move earlier/later works everywhere).

## Explanation panel (built 2026-12-08, app-wide)

`src/explain/` is a reusable explanation system for the whole app, not only Theory:
`ExplainDoc` = typed blocks (`text`, `steps`, `rule`, `mnemonic`, `compare`, `keyboard`, `staff`,
`strip`), each tagged with a mode (Quick, Step by step, Visual, Compare, Why it works).
`useExplain().open(doc, { focus })` from any page shows it in `ExplainPanel`: docked on the right
(the page moves over instead of being covered), scrolls, resizes (drag the edge or ← →), full
screen (⤢), mode tabs (remembered), Esc closes (and never also goes Back) and returns focus.
`explain.display` = side panel (default) or inline.

Theory builds a document for every wrong answer: You chose / Answer, the topic's explanation,
the rule, a memory aid, a diagram (Notes: line/space letter ladder; Intervals: letter strip with
half steps; Scales: W/H step strip with the differing degree highlighted; Chords: stacked tones
with intervals, bass highlighted), plus staffs and a keyboard with your keys vs the answer.

### Explanation review (agent audit, 2026-12-08)

Fixed: B vs C♭5 / C vs B♯3 graded wrong (octave-number bug); sus/6th chords called “stacked
thirds”; inversion bass named by position (Dsus2/E “3rd”) instead of its degree; melodic minor
descending disagreed with Scales (now `practice.scale.melodicDescent`, classical default, jazz
option); a/an and plural grammar; descending interval/scale wording; W+H → 1½ with the reason;
blues/pentatonic “one letter per degree”; E♯/B♯/C♭/F♭ white-key caution; wrong chord keys name
the chord you played and the extra notes; Cmaj7 vs C7 hint; enharmonic chord spelling shown.

PENDING (agent proposals): a `MistakeKind` diagnosis per topic with “how to avoid this next
time” tips; diagram blocks `tower` (rotating inversion), `ladder` (quality scale d < m < M < A),
`circle` (circle of fifths / relative keys), `keySig`, `rhythm` (for GROOVE games) and `listen`
(play yours vs the answer); interval reference songs; landmark notes (C3/C4/C5) on staffs;
related-explanation links.

## Relationship to current code

- The former hard-coded `CHORD_INVERSIONS` MIDI arrays now derive from the
  shared catalog. Expanding them from settings-selected roots, qualities and
  inversions remains PENDING.
- `TheoryStaff` should converge with the shared notation renderer, including
  simultaneous chords and playback highlights.
- `DigitalKeyboard` remains the shared keyboard; add a reusable playback-state
  adapter rather than Theory-only highlighting.
- Extend `voiceloop-analysis/src/theory.rs` (pure theory) and mirror only the
  domain types needed by the frontend. Keep Tauri as an adapter.
- Lesson content and example metadata belong outside React component code.

## Reference check

The pre-build comparison of musictheory.net/Tenuto, teoria, ToneSavvy and
Hookpad is recorded in [REFERENCE_CHECK.md](REFERENCE_CHECK.md), including
licensing boundaries and recurring enharmonic/search problems. Revisit it
briefly after implementation per
[REFERENCE_AUDIT.md](../quality/REFERENCE_AUDIT.md), marking each requirement
handled, PENDING or not applicable.

## Delivery slices

1. Written-pitch model and contextual spelling tests, including `F♭` versus
   `E`, `E♯` versus `F`, sharp/flat keys, scales and chord degrees.
2. Generated chord/inversion curriculum and the role-based Staff/Name/Piano
   translation exercise; Sound is present but off by default.
3. Shared synchronized preview highlighting for keyboard and staff.
4. Partly done — settings-backed chord curriculum filters; difficulty presets and
   note-reading pools PENDING.
5. Structured Learn sections with multiple original examples per topic.
6. Native keyboard/MIDI, screen-reader, light/dark and real-audio verification.

## Glossary and lessons (2026-12-08)
- `src/explain/glossary.ts`: 28 terms (enharmonic, inversion, tonic, key signature …). In any
  explanation the first mention of each term is a link (`explain.termLinks`): hover = one-line
  definition, click/Enter = the term's own explanation. `Term` component for use elsewhere.
- `src/theory/lessons.ts`: one lesson per topic (steps, mnemonic, strips, staff, listen clips).
  **Lesson** button in the Theory topbar, shortcut `L`.
- PENDING: progressive hints, lessons per sub-skill ("Drill this"), figured bass. (Cadence,
  modes and 30 more terms were added with the [Theory wiki](WIKI.md); every term opens its wiki
  article.)
