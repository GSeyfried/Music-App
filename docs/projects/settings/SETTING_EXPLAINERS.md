# Setting details and explainer visuals

Status: **BUILT**: shell, details popover and E1, E2, E3, E4, E5, E6, E8, E9, E10, E11, E12 (product backlog #22,
[REQUESTS_2026-12-09](../product-backlog/REQUESTS_2026-12-09.md)). See [Build status](#build-status-2026-12-09)
for what is built and what is still PENDING. This doc covers the interaction, a small set of reusable
explainer visuals, which settings get which visual, and problems found while going
through the whole registry (340 entries in `src/settings/registry.ts` on 2026-12-09) and
[SETTINGS_INDEX.md](SETTINGS_INDEX.md).

## Build status (2026-12-09)

Code: `src/components/ui/Popover.tsx` (the one popover), `src/settings/details/` (store,
`useDetailsTrigger`, `SettingDetails`, `detailsMeta`, `indexRows`), `src/settings/explainers/`
(`shell.tsx`, `demoSignals.ts`, `explainerLogic.ts`, one file per visual). Tests:
`details.test.tsx`, `explainers.test.ts`, `src/components/ui/popover.test.tsx`.

| Piece | Status | Notes |
| --- | --- | --- |
| Opening (1.1): right-click / Ctrl+click, long-press with slop and click swallow, Shift+F10 / ContextMenu, "More…" in `HelpTip`, excluded text inputs, `settings.details.openOn` | BUILT | Every `SettingControl` row (so every Settings / Advanced / Options / widget / Theory panel / `ToolOptions` row). The 150 ms "fill" is a ring around the control. |
| Container (1.2): popover at the pointer, clamped, dialog with focus trap/return, owns the keyboard, drag by header, CSS resize remembered (`settings.details.width/height`), one at a time, top z-index, stacks above widget popovers | BUILT | Capture-phase page handlers (Theory letters, Glider Space, Explain Esc) now ignore keys from inside a popover. |
| Contents (1.3): label + id, description, now / default / range / options with units, control + slider, explainer bound to live / draft / typed value, where used, Reset, Advanced settings ›, enclosing widget/panel menu | BUILT | "Where used" is read lazily from SETTINGS_INDEX.md's Connected element column (no registry `usedIn` yet). Links (2026-12-09, `details/whereUsed.ts`): an entry that names a practice tool, game or the library is a link; it closes the popover, opens that page (or stays when already on it) and scrolls to and flashes the setting's own control there (`.setting-flash`, a still ring under reduced motion). Entries that name no page (engine fields, plumbing) stay text; flashing an element other than the setting's own row (e.g. "Pitch curve table") is **PENDING**. Reset is not an undo step: **PENDING** (no settings undo exists). Slider is linear: log scale for wide ranges **PENDING**. |
| Apply mode (1.3.5): live and preview with Apply/Cancel | BUILT | Engine-owned descriptors (`externalDetails.ts`) and their 150 ms debounce: **PENDING** (most were registered by the settings consolidation; transport / metronome remain engine-only). |
| Signal (1.4): synthetic demo voice (deterministic, `explainers.voice.*`), "Demo voice / My input" switch, reduced motion = still frame + Step | BUILT | Live input uses `useEnsureInput` + live pitch frames; a dedicated `settingsExplainer` mic reason needs an engine `InputReason` change: **PENDING**. The mock engine does not share `voiceAt` yet: **PENDING**. Stability matches the tracker's rules (median of 3, 25 frames, reset > 0.8 st, ≥ 5 frames); a fixture checked against the Rust tracker's own numbers: **PENDING**. `settings.details.autoPlaySound` not added (no explainer plays sound yet). |
| E1 `centsMeter` | BUILT | `TunerDial` split out of `Tuner.tsx`; mode compare for `games.difficulty` and `practice.difficulty` from `PITCH_MATCH_DIFFICULTY`; single band for `games.voiceStartToleranceCents`, `practice.startNote.centerToleranceCents`; wobble limit for `voice.rangeFinder.wobbleLimitCents`; `tuning.referenceA4` (440 tone read against the reference). Zoom ±50 / ±150 / ±300. |
| E2 `pitchTrace` | BUILT | Own small canvas (raw, followed via `smoothToward`, wobble envelope, target band at the Glider difficulty) for `games.pitchSmoothingMs` and the demo-voice settings. Refactoring `PitchCurve` onto a `PitchSource`: **PENDING**. Gravity / clarity-gap variants: **PENDING**. |
| E3 `holdRing` | BUILT | Drives `src/session/hold.ts` with each tool's own config: `games.voiceStartHoldMs`, `voice.rangeFinder.holdMs`, `practice.startNote.holdMs`. |
| E5 `beatGrid` | BUILT | One bar at `groove.bpm`, ±`groove.timingToleranceMs` windows, demo hits (`explainers.hits.*`) graded by Beat Lab's `gradeBeat` / `hitTone`; latency variant for `groove.latencyOffsetMs` (input delay → offset pulls hits back). Extracting Beat Lab's `HitTimeline` markup to share: **PENDING**; snap / overdub-start variants: **PENDING**. |
| E4 `metronome` | BUILT (2026-12-09) | `MetronomeExplainer.tsx` + `metronomePlan` (explainerLogic): count-in bars shaded, played bars, silent bars, downbeat accent, subdivision ticks, playhead and beat pulse; ▶ plays the plan on the games' click (`audio/drums.ts` `playClickTrack`, the same `click()` as `scheduleBeatAttempt`) plus notes on the preview instrument; never autoplays. Wired: `groove.beatLab.metronome` (on / count-in only / off compare), `groove.beatLab.bars`, `groove.beatLab.bpm`, `groove.bpm`, `groove.pulse.bpm`, `groove.pulse.silentBars`, `looper.trackDefaults.countInBars`, `score.metronome`, `score.tempoPercent`, `practice.scale.noteBeats` / `defaultBpm` / `noteGate` (note bars), `practice.theory.melodicStepMs` / `keyPreviewMs`. Transport `metronome.*` / `transport.bpm` are engine-only (no registry entry), so their descriptors are still **PENDING**; the plan already draws subdivisions for them. |
| E6 `levelGate` | BUILT | Level mode on `grooveLogic.acceptsAcousticHit` for `groove.micMinLevelDb` / `groove.micMinRiseDb` (rise bracket); bar mode for `scores.bandGreat/Good/Fair` with unreachable-band warning. Dragging the threshold line on the picture: **PENDING** (use the slider). Reusing `LevelMeter` with `source`/`markers`: **PENDING**. |
| E7 | **PENDING** | |
| E9 `colorPreview` | BUILT (2026-12-09) | `ColorPreviewExplainer.tsx` on `settings/noteColors.ts`: `notes.accuracyEncoding` (one note 0 → 100% in all three encodings on dark and light, current marked), `notes.colorMap` (swatches + keyboard), `theme.pitchReactive` / `Strength` (demo voice; the accent tint follows at the strength), the 11 `keyboard.colors.*` (one keyboard in every state; draft colour applied), `practice.theory.keyboardNoteColors`, `score.keyboardNoteColors`. |
| E10 `staffPreview` | BUILT (2026-12-09) | `StaffPreviewExplainer.tsx`: a fixed sung phrase (early/late starts, a 100 ms blip, a 90 ms breath) through the shared `notation/Staff.tsx` (over `notation/stave.ts`), which gained `overrides` so the draft value draws. `notation.minNote` / `minRest` / `gridSubdivision` also show the sung trace above the staff; `notation.clef` / `keySignature` / `meter` / `scale` / `colorNotes` engrave the phrase. Theory's own staff settings (`practice.theory.staff.*`, `notes.maxLedger`) use `TheoryStaff`: **PENDING**. |
| E11 `paceStrip` | BUILT (2026-12-09) | `PaceStripExplainer.tsx`: targets scroll to the line spaced by the Glider's own rules (`speedFor`, `courseSpeedFactorFor`, rests every N notes), a free-flight row and a song at 90 BPM, with seconds between notes. Wired: `games.speed`, `games.courseSpeedFactor`, `games.coursePacing`, `games.restEveryNotes`, `games.restBeats`; `pitchCatcher.fallSeconds` crosses the strip in the fall time. |
| E8 `keyboardRange` | BUILT | `DigitalKeyboard` with the range, endpoints and Glider viewport: `games.rangeLow/HighMidi`, `games.viewportSemitones`, `practice.theory.rangeLow/HighMidi`, `practice.theory.keyboard.low/highMidi`, `voice.rangeLow/HighMidi`. ▶ to play the ends: **PENDING**. |
| E12 `glideContour` | BUILT (2026-12-09) | `GlideContourExplainer.tsx`: the target for the current `practice.scale.glide*` settings over a four-note phrase, a demo voice that slides its own way (with the demo voice's vibrato, drift and jitter), the residual shaded by band on the averaged residual (`practice.scoring.residualSmoothMs`), the transition window marked (`transitionWindowMs` / `transitionWeight`, `glideWeight`) and the phrase's score from the shared evaluator (`session/contour.ts`). My input loops the curve and draws your voice over it. Opens from the scale glide settings and the contour weighting settings. Built standalone rather than on E2's component (its own fixed phrase). |
| Registry `details` field | **PENDING** | `src/settings/details/detailsMeta.ts` holds explainer / variant / unit per id, with a test that every id is registered. |

The user's request: right-click or long-press a setting to open a small modal with its
details and, where it helps, a live visual that shows what the setting does to pitch or
music. First example: on a games or pitch-matching tolerance/stability setting, show the
cents meter in each difficulty mode, with how steady the reading gets and the accepted
cents band around the note. Also mentioned: a metronome (visual and sound), an
oscilloscope, and other tools.

Effort scale used below: **S** ≤ ½ day, **M** 1–2 days, **L** 3+ days (one agent,
including tests).

---

## 1. Interaction spec

### 1.1 Opening

| Input | Behaviour |
| --- | --- |
| Right-click (and macOS Ctrl+click, which fires `contextmenu`) | Opens **Setting details** at the pointer. Calls `preventDefault()` (this also hides the Tauri/webview menu) and `stopPropagation()` so menus on enclosing elements don't open as well (see 1.5). |
| Long-press (touch, pen and mouse) | Opens after `settings.details.longPressMs` (default **500 ms**; a setting can override it with `details.longPressMs`). It is cancelled if the pointer moves more than `settings.details.longPressSlopPx` (default 8 px) or is released early. When it fires, the `click` that follows is swallowed (one-shot capture listener) so a Segmented option or ± button isn't also pressed. A short haptic or visual "fill" ring under the finger starts at 150 ms so the user knows something is coming. |
| Keyboard | **Shift+F10** or the **ContextMenu** key while focus is anywhere inside the row. The popover is anchored at the row's bottom-left (same as `TheoryPanel.tsx:98`). The existing `HelpTip` "?" bubble (`src/components/ui/controls.tsx:33`) gets a "More…" link that opens the same popover, so it can be reached with Tab + Enter as well. |
| Excluded targets | Editable text inputs (`Stepper` with `editable`, `controls.tsx:216`) and `<input type=color>` keep their native behaviour (copy/paste menu, system colour picker). This is the rule `Widgets.tsx:139` and `TheoryPanel.tsx:92` already follow. Long-press on the label or the rest of the row still works. |
| Setting off | `settings.details.openOn` = `both` (default), `rightClick`, `longPress` or `off`. The keyboard route and "More…" always work. |

### 1.2 Container

- A **small modal popover**, not a side sheet (the user prefers small modals; backlog #10).
  It opens at the pointer and is clamped to the viewport with the same logic as
  `ContextMenu.tsx:40-47`. Default width is 340 px, and the visual area is about 300×140.
- `role="dialog"` with `aria-labelledby` set to the label. Focus moves to the first control,
  Tab is trapped inside, and Escape, a click outside or the ✕ button closes it. Focus then
  returns to the row. While the popover is open it owns the keyboard (`stopPropagation`,
  like `ContextMenu.tsx:67`), so page shortcuts don't fire underneath.
- It can be dragged by its header and resized from the corner, in line with the
  customizable-UI direction. The size is remembered in `settings.details.width` / `height`.
  Only one popover is open at a time; opening another replaces it.
- Top z-index, above Theory's panel settings popover (`TheoryPanel.tsx:161`), widget
  popovers and sheets.

### 1.3 Contents (top to bottom)

1. **Label**, with the stable id in small muted monospace (copyable; also helps search).
2. **Full description**: `def.description`, never truncated. For engine-owned settings it
   comes from the descriptor in 1.6.
3. **Value block**: current value, default and range or options, with units (new optional
   `details.unit`: `¢`, `ms`, `dB`, `BPM`, `semitones`, `×`). Choices list every option, with
   the current one marked and the default tagged.
4. **The control itself**: the same `SettingControl`, plus a **slider** for `number` kinds.
   The row's `Stepper` only has ±, and stepping through 0..500 in 10s is tedious; dragging is
   what makes the visual worth having.
5. **Explainer visual** (optional, from 2.), bound to the **live draft value**:
   - Default `settings.details.applyMode = live`: changes apply immediately, as every
     control in the app already does. The visual reads the value through `useAppSetting`, so
     the row behind the popover updates too.
   - `applyMode = preview`: the popover keeps a local draft, the visual follows it, and
     **Apply** / **Cancel** commit or discard it. This mode exists because engine-owned values
     (`ScoringConfig`, `analysisConfig`, transport) cost a round trip and re-score on every
     change (`practiceStore.ts:336-346`). Engine-owned settings always use `preview`
     internally with a 150 ms debounce when the mode is `live`.
   - `Stepper` keeps a private text draft (`controls.tsx:187`). Add an optional `onDraft`
     callback so typing `45` updates the visual before blur.
   - A choice setting whose options are modes (difficulty, metronome mode) can also show
     **all options side by side** as small multiples, with the current one highlighted.
     That is the "show me the different modes" part of the request.
6. **Where it is used**: the linked elements from SETTINGS_INDEX's "Connected element" column,
   as links that navigate there and flash the element (reuses the planned
   settings-search highlight, README "PENDING"). Today that data lives only in Markdown. Add
   `details.usedIn: string[]` to the registry entry, and a unit test that fails when the
   registry and the index disagree (this also catches the index drift in section 4).
7. **Footer**: **Reset to default** (disabled when already default; one undo step),
   "Open in Advanced settings ›" (`?panel=advanced` + tab + highlight), and, when the
   row sits inside a widget, panel or card that has its own context menu, an item that opens
   **that** menu, so the enclosing menu is still reachable (see 1.5).

### 1.4 Explainer signal source

- Default **synthetic** (`settings.details.demoSource = synthetic`). Every explainer runs
  on a generated demo signal, so the user sees what a tolerance or smoothing setting does
  without singing, without opening the mic and without triggering the mic indicator (see
  the no-input-gating memory).
- A **"Try with my voice / mic / MIDI"** toggle inside the popover switches that explainer
  to live input through the existing `useMicWhenNeeded` / `useEnsureInput` path, with reason
  `settingsExplainer`. The setting `demoSource = live` makes that the default. Both behaviours
  are built, per the AGENTS.md rule.
- Sound (metronome clicks, preview notes) **never autoplays**. A ▶ button starts it, and the
  visual animates silently until then. `settings.details.autoPlaySound` (default off) lets
  the user change this.
- With `prefers-reduced-motion`, the visual draws one static frame plus a "step" button.
- Wobble controls for the synthetic voice sit in a collapsed "Demo signal" row: vibrato
  ±cents, vibrato rate, drift, jitter. Their defaults are registry entries (1.7).

### 1.5 Existing right-click / context-menu handlers (inventory)

Rule: **the innermost target wins.** A setting row handles `contextmenu` and Shift+F10
itself and stops propagation. Each enclosing menu stays reachable through the footer item in
1.3.7 and through its own visible ⋯ button.

| Handler | What it opens | Contains setting rows? | Conflict handling |
| --- | --- | --- | --- |
| `src/components/ui/Widgets.tsx:138` | Widget menu (Enlarge / Hide / Show all) | Yes, any setting rendered inside a widget card | Row stops propagation; footer offers "Widget menu…" |
| `src/theory/TheoryPanel.tsx:91` (+ Shift+F10 at `:98`) | Theory panel menu | Yes: panel settings popover `TheoryPanel.tsx:161-167` renders `SettingControl` | Same; the details popover stacks above the panel popover, and closing it returns focus there |
| `src/components/TrackCard.tsx:213` (+ `:221`) | Track quick actions | Loop controls are bespoke `Segmented`, not `SettingControl` | Only relevant if they adopt `useSettingDetails` later |
| `src/effects/EffectChainEditor.tsx:755` (+ `:686`), menus at `:535`, `:843` | Effect box menu | `ParamControl` knobs (phase 3 explainers) | Knob handles it first; box menu via footer |
| `src/score/LibraryPanel.tsx:197` (+ `:173`) | Library item actions | No | None |
| `src/produce/Ruler.tsx:206`, `Region.tsx:226`, `Timeline.tsx:257/260` | Produce menus | No | None |
| `src/components/ui/ContextMenu.tsx:108` | Swallows `contextmenu` on an open menu | n/a | Popover does the same |
| `src/components/Shortcuts.tsx:82` | Comment: Shift+F10 is left to the focused card | n/a | Row handler runs first because focus is inside the row |

### 1.6 Where it hooks in (code shape, for the build)

- `useSettingDetails(target)` returns `{ onContextMenu, onPointerDown, onKeyDown, open }`
  handlers to spread on a row wrapper. `SettingControl` (`src/settings/SettingControl.tsx:151`)
  wraps its output in a `<div className="setting-row" data-setting-id>` using it. That covers
  every registry row at once: Settings sheet, Advanced options, Page Options, Theory panels,
  and the games' `Setting` wrappers (`PitchGlider.tsx:62`, `BeatLab.tsx:26`,
  `GrooveEcho.tsx:42`, `PulseGap.tsx:28`, `PitchCatcher.tsx:14`, `PracticePanel.tsx:637`,
  `NoiseControls.tsx:133`).
- Bespoke controls opt in with a **descriptor**: `{ id, label, description, unit, default,
  range|options, get, set, explainer, usedIn }`. Needed for the engine-owned controls that
  matter most: Practice difficulty (`PracticePanel.tsx:188`, its own `Segmented`), tuner
  (`SettingsSheet.tsx:129-170`), transport metronome/tempo (`TransportBar.tsx`) and effect knobs
  (`src/effects/ParamControl.tsx`). Descriptors live in `src/settings/externalDetails.ts` until
  those values move into the registry.
- Registry `Base` (`registry.ts:810`) gains an optional
  `details?: { explainer?: ExplainerId; usedIn?: string[]; unit?: string; longPressMs?: number }`.
- Explainers are lazy-loaded (`React.lazy`) from `src/settings/explainers/`, so settings
  pages don't pay for VexFlow or canvas code until a popover opens. They only animate while
  the popover is open, through the existing `useFrame` (`src/lib/useFrame.ts`).
- No Tauri imports. Explainers use pure TS plus the existing hooks, keeping
  `bridge.ts` the only importer.

### 1.7 New settings this feature adds (registry + SETTINGS_INDEX rows when built)

| ID | Default | Tier | Purpose |
| --- | --- | --- | --- |
| `settings.details.openOn` | `both` | preferences | Right-click, long-press, both, or off |
| `settings.details.longPressMs` | 500 | advanced | Hold time; a setting can override it |
| `settings.details.longPressSlopPx` | 8 | internal | Movement that cancels a long-press |
| `settings.details.applyMode` | `live` | preferences | Live apply vs preview + Apply/Cancel |
| `settings.details.demoSource` | `synthetic` | preferences | Synthetic demo signal vs live input |
| `settings.details.autoPlaySound` | off | preferences | Whether explainer sound starts by itself |
| `settings.details.showVisual` | on | preferences | Hide all explainer visuals (text only) |
| `settings.details.width` / `height` | 340 / auto | internal | Remembered popover size |
| `explainers.voice.vibratoCents` | 25 | internal | Synthetic voice vibrato depth (±¢) |
| `explainers.voice.vibratoHz` | 5.5 | internal | Vibrato rate (matches `mock.ts:1855`) |
| `explainers.voice.driftCents` | 12 | internal | Slow drift off the target |
| `explainers.voice.jitterCents` | 4 | internal | Frame-to-frame noise |
| `explainers.voice.settleMs` | 120 | internal | Attack scoop into the note |
| `explainers.hits.jitterMs` / `biasMs` | 25 / 0 | internal | Synthetic drum-hit timing spread and constant lateness |

### 1.8 Reference check (2026-12-09, pre-build, from general knowledge)

Compared with: Ableton Live Info View (commercial; hover shows a description in a fixed
panel), Logic Pro Quick Help (commercial; same idea, as a floating box), the iOS/Android
long-press context-menu conventions (platform documentation; Android's default long-press
timeout is about 400–500 ms), and VS Code hover cards (MIT).

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Hover-only help is unreachable on touch and by keyboard | Common accessibility complaint about tooltip help | Long-press + Shift+F10 + "More…" link | Handled by design |
| Long-press also fires the tap or click under the finger | Recurring mobile web bug | Swallow the next click after a long-press fires | Handled by design |
| Help text describes the control but not what it does to the sound | Info View is text only | The explainer visual is the point of this feature | — |
| Right-click competes with app context menus | DAWs that use right-click for automation or MIDI-learn | Innermost wins + footer link to the enclosing menu | Handled by design |
| Forum and issue-tracker skim not done yet | — | — | **PENDING** before build (30–45 min per REFERENCE_AUDIT) |

---

## 2. Reusable explainer visuals

Each visual is built once and configured through props by the settings that use it. All
take `{ value, get(id), source: "synthetic" | "live", playing }`. The shared synthetic
generators go in `src/settings/explainers/demoSignals.ts`:

- `syntheticVoice(opts)` yields a `PitchFrame` every 10 ms. Lift the singer model from the
  mock engine (`src/engine/mock.ts:1815-1872`: attack detune, settle, 5.5 Hz vibrato,
  jitter) so the mock and the explainers share it. Add `stabilityCents` with a TS version of
  our own tracker's measure: the standard deviation × 100 of the last 25 median-of-3 frames,
  reset on a jump of more than 0.8 semitones
  (`crates/voiceloop-analysis/src/tracker.rs:36-38, 215-236`). It should stay a few lines and
  be tested against the Rust numbers.
- `syntheticHits({ bpm, pattern, jitterMs, biasMs })`, `syntheticLevel({ floorDb, burstDb,
  attackMs, decayMs, noiseDb })` and `syntheticWave({ kind, hz })`.

| # | Visual (`ExplainerId`) | What it shows | Reuse (file paths) | Signal | Effort |
| --- | --- | --- | --- | --- | --- |
| E1 | **`centsMeter`**: cents tolerance band meter | The tuner needle on an arc with coloured bands around 0: in tune (good), close, wrong-note limit; in Glider mode, the pipe opening ±N¢ plus the wobble-envelope radius. The needle follows the synthetic voice, so the user sees when the reading counts as on target. In **mode compare**, 4 small dials (Super Easy…Hard) run on the same voice at once, so a wobble that passes Easy and fails Hard is visible. | Split `Tuner.tsx` into a pure `TunerDial` (SVG geometry `polar`/`arcPath` `Tuner.tsx:16-25`, ticks `:43-53`, needle easing `:70`) + its live binding; `centsToAngle`, `accuracy` (`src/lib/tuner.ts`); bands from `pitchBands` (`src/practice/text.ts:255`), `openingToleranceCentsFor` / `stabilityToleranceCentsFor` / `envelopeRadiusFor` (`src/games/logic.ts:160-167, 340-357`), `DIFFICULTY_PRESETS` (`src/practice/difficulty.ts:16`). The dial's ±50¢ sweep needs a ±150¢ zoom option for Super Easy (125¢). | Synthetic voice; optional live | **M** |
| E2 | **`pitchTrace`**: smoothing / stability trace | A scrolling 3 s pitch curve: the raw synthetic frames (thin, faint), the smoothed/followed path (thick) and the ±stability envelope (shaded), over target lanes and the tolerance band. It shows the lag that smoothing adds (`games.pitchSmoothingMs`), how sinking works when the voice drops (`games.gravity`), how the clarity gate opens gaps, and how legato glides merge. | `PitchCurve.tsx` `draw()` (`:25-199`): refactor to read a `PitchSource` interface implemented by `LiveData` (`src/engine/store.ts:197`) and by a synthetic ring buffer; `smoothToward` (`logic.ts:116`), `steeringPitch` (`logic.ts:560`), `isSteadyPitch` (`logic.ts:45`), `noteQuality` colours (`src/settings/noteColors.ts:64`) | Synthetic voice; optional live | **M** |
| E3 | **`holdRing`**: hold / dwell timer | A progress ring that fills while the demo voice stays inside the cents window and is steady enough, and resets when it leaves. It shows hold time × steadiness × clarity together (Range Finder, Start from my note, hands-free start, chord hold frames, auto-advance countdown). | `stepHold` / `holdProgress` (`logic.ts:61-75`), `stepVoiceStart` (`logic.ts:135`), the Range Finder progress ring in `src/practice/VoiceCheck.tsx`, `src/practice/startNote.ts` | Synthetic voice; optional live | **S** (after E1's signal) |
| E4 | **`metronome`**: pulse + click | A beat ring or bar of N beats with a pulse on each beat, accent on the downbeat, subdivision ticks, count-in bars shaded, and "silent" bars for Pulse Gap. ▶ plays the same Web Audio click the games use. It also covers note length and gate in scales (a note bar per beat) and note-spacing timings in Theory. | `click()` in `src/audio/drums.ts:28` (export it), `scheduleBeatAttempt` (`drums.ts:124`) for on / count-in / off, `audioContext()` (`src/audio/context.ts:80`), `loopTicks` (`src/lib/loopTicks.ts:20`), `evenNotes` (`src/audio/instruments.ts:155`) for note-length preview | Synthetic (own clock); sound on ▶ | **M** |
| E5 | **`beatGrid`**: timing window on a beat grid | A one-bar grid with the expected hits; around each one, an early/late window of ±`ms` (scaled to the BPM); synthetic hits with jitter and bias land as dots coloured great / near / missed. Variants: **latency** (every dot shifted by bias, then pulled back by the offset), **snap/quantize** (dots pulled toward the grid by strength, Pocket/Produce/notation grid), **overdub start** (press marker → start marker). | Beat Lab timeline markup + CSS (`src/games/BeatLab.tsx:293-305`, `games.css` `groove-timeline*`), extract it as `HitTimeline`; `gradeBeat` / `hitTone` (`src/games/beatLabLogic.ts`), `src/games/grooveLogic.ts` matching; `scheduleEchoRound` for audio | Synthetic hits; optional live pads/mic | **S–M** |
| E6 | **`levelGate`**: level meter with threshold (and generic threshold bar) | A level meter with a synthetic signal (room noise + bursts) and a draggable threshold line; bursts that pass light up "counted". Contrast mode adds a "rise" bracket (attack must jump N dB over recent background). The same component in **bar mode** draws any 0..1 or 0..100 scale with the threshold zones: score bands, clarity gates, Groove easier/harder thresholds, grade letters. | `LevelMeter.tsx` (accept a `source` + `markers` prop; `dbToFraction` `:13`), `ChannelMeters.tsx`, `useDrumInput.ts` gating, `scoreBand` / `SCORE_BAND_TOKEN` (`src/lib/scoreBand.ts:28-58`) | Synthetic level; optional live mic | **S** |
| E7 | **`signalScope`**: oscilloscope + curves | (a) An **oscilloscope** of a synthetic tone or drum burst before and after a modelled effect (gate opening and closing, tremolo, saturation clipping, bitcrusher steps, ring mod); (b) **analytic curves** of the same component: gate/compressor transfer and attack-hold-release envelope, filter/EQ magnitude response, delay taps, reverb decay, LFO shape. It also covers noise reduction (spectrum floor + amount + sensitivity). Curves come from the published formulas, not from engine DSP, and are labelled "illustration". | `src/produce/Waveform.tsx` (`waveformPath` `:12`) for drawing; `EFFECT_DEFS` ranges (`src/effects/types.ts`); `ParamControl.tsx` hook point | Synthetic only (no audio through the engine) | **M** for scope + envelope + transfer; **+M** for filter/EQ response and noise spectrum |
| E8 | **`keyboardRange`**: range on a keyboard | A `DigitalKeyboard` strip with the selected range shaded, endpoints labelled (MIDI number → name), and optional overlays: the user's voice range, the Glider viewport window, a max-jump arc, scale degrees going up vs down (melodic minor), transposed targets, the tuner's detection band in Hz, octave-tolerance ghosts. | `DigitalKeyboard` + `keyStatesFrom` (`src/components/DigitalKeyboard.tsx:44, 92`), `noteLabel` (`src/lib/tuner.ts`), `pitchViewport` (`logic.ts:108`), `src/practice/voiceRange.ts`, `src/practice/scales.ts`, `src/score/keyboard.ts` (size presets) | Static; ▶ plays the endpoints or a scale | **S** |
| E9 | **`colorPreview`**: note colour palette and encoding | The 12 note swatches; a strip of one note at accuracy 0→1 in the chosen encoding (saturation / opacity / brightness) in light and dark; a mini keyboard in every key state (pressed / target / correct / wrong / playback) with the current keyboard colours; a pitch-reactive tint demo driven by the synthetic voice gliding across notes. | `noteColor`, `noteQuality`, `DEFAULT_NOTE_COLORS` (`src/settings/noteColors.ts:30-68`), `DigitalKeyboard` states, `src/settings/useThemeEffects.ts` (reactive tint) | Synthetic | **S** |
| E10 | **`staffPreview`**: notation preview | A fixed 2-bar phrase engraved at the current staff size / contrast / clef / key signature / note colours / names / ledger-line limit; for `notation.minNote`/`minRest`/`gridSubdivision`, the same sung take shown as a pitch trace above and the engraved result below, so the user sees short wobbles merge and gaps become rests. | `src/theory/TheoryStaff.tsx`, `src/notation/Staff.tsx` (`:219`), `src/notation/quantize.ts`, `fromTake.ts`, `engrave.ts`; synthetic take from `syntheticVoice` | Synthetic | **M** (VexFlow lazy-load) |
| E11 | **`paceStrip`**: tempo and spacing strip | A side-scrolling strip of upcoming targets (pipes, falling notes, rests) whose spacing follows speed, speed factor, pacing, rest-every and fall time, with "seconds between notes" labels. It answers questions like "what does 0.5× with Super Easy pacing feel like?". | `courseBeatSpacing`, `courseSpeedFactorFor`, `speedFor` (`logic.ts:168, 304-319`), `src/games/courses.ts`, `pitchCatcherLogic.ts` | Synthetic | **S** |
| E12 | **`glideContour`**: steps vs glides | A target contour drawn as steps vs glides with a radius; the synthetic voice sliding between notes; the residual band and the ignored transition window. **BUILT** 2026-12-09 on the target-contour model. | `src/session/contour.ts` (`targetFromSteps`, `evaluateContour`), `instruments-ui/pitchLanes.ts`, `demoSignals.ts` wobble | Synthetic; live loop | **M** (done) |

Shell (popover, `useSettingDetails`, descriptor table, registry `details`, index/registry
consistency test, `demoSignals.ts`): **M**.

Refactors the visuals depend on (do these with the first explainer that needs each one):
`TunerDial` split (E1), `PitchSource` for `PitchCurve` (E2), `LevelMeter` source/markers (E6),
exported `click()` (E4), `HitTimeline` extraction (E5), shared `syntheticVoice` out of `mock.ts`
(E1–E3).

---

## 3. Catalogue: which settings get which visual

Priority = impact ÷ effort. **P1**: build in the first pass, high value and the visual is
shared. **P2**: next, or nearly free once the visual exists. **P3**: nice to have.
`internal` tier settings are only reachable if exposed, so they are P2/P3 unless they share
a P1 visual. Settings not listed (navigation behaviour, panel choices, content filters like
chord qualities, undo depth, sync intervals and the like) get the text popover only, with
no visual.

### Pitch matching: Games

| Setting | Visual | What the visual shows for this setting | Pri |
| --- | --- | --- | --- |
| `games.difficulty` | E1 compare + E2 | 4 dials: opening ±100/60/40/25¢ and wobble threshold per mode (`registry.ts:106-118`), and the craft envelope growing with `stabilityCents`. **The user's first example.** | **P1** |
| `games.pitchSmoothingMs` | E2 | Raw vs followed path; lag grows with ms; the jitter that leaks through at 0 | **P1** |
| `games.minClarity` (internal) | E2 + E6 bar | Frames below the clarity gate become gaps; sink starts | P2 |
| `games.gravity` | E2 | Followed path sinking at N heights/s during a dropout | P2 |
| `games.viewportSemitones` | E8 | Viewport window over the selected range | P2 |
| `games.range`, `games.rangeLowMidi`, `games.rangeHighMidi` | E8 | Play-field range vs voice range | P2 |
| `games.pipeDistanceSemitones`, `games.freeTargetMode` | E8 | Max-jump arc; varied vs fixed example phrase | P2 |
| `games.speed`, `games.courseSpeedFactor`, `games.coursePacing` | E11 | Pipe spacing and seconds per note | P2 |
| `games.restEveryNotes`, `games.restBeats` | E11 | Rest gaps in the stream | P3 |
| `games.voiceStartHoldMs`, `games.voiceStartToleranceCents` (internal) | E3 + E1 | Hold ring inside ±45¢ | P3 |
| `pitchCatcher.fallSeconds` | E11 | Fall time and the wait at the catch line | P3 |
| `pitchCatcher.octaves` | E8 | One octave vs choices across the voice range | P3 |

### Pitch matching: Practice, Voice, Tuner

| Setting | Visual | What the visual shows | Pri |
| --- | --- | --- | --- |
| `practice.difficulty` | E1 compare + E5 | In-tune / close / wrong bands (125/50, 50/35, 50/25, 35/12¢) and timing window (150/100/60/35 ms) per mode | **P1** |
| `practice.wrongNoteCents`, `practice.notePitchThresholdCents` (engine, descriptor) | E1 | Close and in-tune band edges on the dial | **P1** |
| `practice.noteTimingThresholdMs`, `practice.matchWindowMs` (engine) | E5 | On-time window and pairing window around a note start | P2 |
| `practice.referencePitch`, `practice.octaveInvariant`, `practice.transposition` (engine) | E1 / E8 | Snapped vs as-sung reference; octave ghosts; shifted key | P2 |
| `practice.legatoGlideMs` / `legatoGapMs` (engine) | E2 (→ E12) | Slides shorter than N ms folded into the next note | P2 |
| `tuner.referenceA4` (engine, `SettingsSheet.tsx:139`) | E1 | The same synthetic 440 Hz tone reads 0¢ at 440 and +32¢ at 432 | **P1** (cheap once E1 exists) |
| `tuner.range` (engine) | E8 | Detection band in Hz shaded on the keyboard; note on latency | P2 |
| `voice.rangeFinder.wobbleLimitCents` (internal) | E2 + E3 | Steadiness envelope vs limit; hold ring resets when wobble is too big | P2 |
| `voice.rangeFinder.holdMs`, `voice.rangeFinder.minClarity` (internal) | E3 / E6 bar | Hold ring; clarity gate | P3 |
| `voice.rangeLowMidi`, `voice.rangeHighMidi` (internal) | E8 | Saved range | P3 |
| `practice.startNote.centerToleranceCents`, `.holdMs`, `.minClarity` (internal) | E3 + E1 | Semitone-centred hold for Scales “Start from my note” | P3 |
| `audio.previewTuningA4` (internal) | E1 | Preview pitch vs tuner reference (shows the mismatch, see 4.1) | P3 |

### Rhythm: Groove, Beat Lab, metronome, transport

| Setting | Visual | What the visual shows | Pri |
| --- | --- | --- | --- |
| `groove.timingToleranceMs` | E5 | ±140 ms window around each hit at the current BPM; jittered hits in or out | **P1** |
| `groove.latencyOffsetMs` | E5 latency | Every hit late by bias; offset pulls them back onto the grid | **P1** |
| `groove.micMinLevelDb` | E6 | Gate line over synthetic room noise + taps | **P1** |
| `groove.micMinRiseDb` | E6 contrast | Rise bracket: soft swells rejected, sharp taps counted | **P1** |
| `groove.beatLab.metronome` | E4 compare | On / count-in only / off across demo, count-in and attempt bars | **P1** |
| `groove.bpm`, `groove.beatLab.bpm`, `groove.pulse.bpm` | E4 | Pulse + click at BPM | P2 |
| `groove.pulse.silentBars` | E4 | Guide bar then N silent bars | P2 |
| `groove.practicePattern`, `groove.practiceLayer` | E5 + E4 | Phrase on the grid, layers stacked, ▶ to hear | P2 |
| `groove.practiceTiming` | E5 | Pulse-locked vs proportional (own tempo) grading | P3 |
| `groove.beatLab.bars` | E4 | Bars per attempt | P3 |
| `groove.beatLab.gradeStyle`, `groove.failureThreshold`, `groove.successThreshold` (internal) | E6 bar | Letters vs bands; easier/harder zones on 0–100 | P3 |
| `metronome.subdivision`, `metronome.accentDownbeat`, `metronome.gainDb`, `metronome.countInBars`, `transport.bpm`, `transport.timeSignature` (engine) | E4 | Subdivision ticks, accent, count-in shading, level | **P1** (one descriptor set; the most-used sound controls) |
| `transport.overdubStart`, `looper.trackDefaults.overdubStart` | E5 overdub | Press marker → when recording starts (loop start / next bar / now) | P2 |
| `looper.trackDefaults.mode`, `.bars`, `.beats`, `.ratio` | E5 | Loop length vs song loop on a bar grid | P2 |
| `looper.trackDefaults.loopFit` | E5 snap | A free take's length rounded exact/nearest/down/up | P2 |
| `looper.trackDefaults.countInBars` | E4 | Count-in bars | P3 |
| `score.metronome`, `score.tempoPercent` | E4 | Click at score tempo × % | P2 |
| `practice.scale.noteBeats`, `practice.scale.defaultBpm`, `practice.scale.noteGate` (internal) | E4 | Note bars per beat with breath gap; ▶ plays the scale | P2 |
| `practice.theory.melodicStepMs`, `practice.theory.keyPreviewMs` | E4 | Note spacing and key length timeline; ▶ plays an interval | P2 |
| `practice.theory.autoNextMs` | E3 | Countdown ring before next question | P3 |
| `pocket.songBpm`, `pocket.quantizeSubdivision`, `pocket.quantizeStrength` | E5 snap | Notes pulled toward the grid by tightness | P3 (iOS-only consumer, see 4.3) |
| `produce.snap` | E5 snap | Edit points landing on bar/beat/1/8/1/16 | P3 |

### Audio input, noise, effects

| Setting | Visual | What the visual shows | Pri |
| --- | --- | --- | --- |
| `noise.defaultSensitivity`, `noise.defaultAmountDb`, `noise.defaultSmoothing` | E7 spectrum | Learned floor, sensitivity line above it, how far noise is turned down; smoothing softens the edges | P2 |
| `noise.fftSize` (internal) | E7 | Time vs frequency resolution trade-off | P3 |
| `noise.clickBleed`, `noise.transientRejectDb` (internal) | E6 | Click spikes over the median skipped | P3 |
| `noise.minAutoMs`, `noise.onsetMarginMs`, `noise.autoMaxSeconds` (internal) | E5 timeline | Which slice before the first note is used | P3 |
| `effects.gate.*` (thresholdDb, rangeDb, attackMs, holdMs, releaseMs) | E7 scope + envelope | Gate opening and closing on a burst; ARH envelope | P2 (via `ParamControl`) |
| `effects.compressor.*` (threshold, ratio, knee, attack, release, makeup) | E7 transfer + envelope | Transfer curve with knee; gain-reduction envelope | P2 |
| `effects.filter.*`, `effects.eq3.*` | E7 response | Magnitude response curve | P2 |
| `effects.delay.*` (timeMs, sync, feedback, toneHz) | E7 taps (+E4 for sync) | Echo taps decaying; synced to beat divisions | P3 |
| `effects.reverb.*` | E7 decay | Pre-delay + decay tail, damping | P3 |
| `effects.saturation.*`, `effects.bitcrusher.*`, `effects.ringMod.*` | E7 scope | Clipped / stepped / modulated waveform | P3 |
| `effects.tremolo.*`, `effects.autoFilter.*`, `effects.chorus.*`, `effects.flanger.*`, `effects.phaser.*` | E7 LFO | LFO shape and rate; depth band | P3 |
| `effects.*.mix` | E7 | Dry/wet blend of the same scope trace | P3 |
| `audio.micIdleCloseSeconds` | none (text only) | — | — |

### Display: colours, keyboard, staff, theory

| Setting | Visual | What the visual shows | Pri |
| --- | --- | --- | --- |
| `notes.accuracyEncoding` | E9 | One note at accuracy 0→1 in each encoding, light and dark | **P1** |
| `scores.bandGreat`, `scores.bandGood`, `scores.bandFair` | E6 bar | Great/Good/Fair/Work zones on 0–100, with example scores | **P1** |
| `notes.colorMap` | E9 | Palette on keyboard + pitch-curve stripe | P2 |
| `theme.pitchReactive`, `theme.pitchReactiveStrength` | E9 | Synthetic voice glides; accent tint follows at strength | P2 |
| `keyboard.colors.*` (11 entries) | E9 | Mini keyboard in every state with the current colours | P2 (one preview for all 11) |
| `practice.theory.keyboardNoteColors`, `score.keyboardNoteColors`, `practice.theory.staff.noteColors`, `notation.colorNotes` | E9 / E10 | Coloured vs neutral keys/notes | P3 |
| `practice.theory.rangeLowMidi`, `practice.theory.rangeHighMidi` | E8 + E10 | Range on keyboard and staff (ledger lines) | P2 |
| `practice.theory.keyboard.lowMidi`, `.highMidi` | E8 | Always-shown keys | P2 |
| `practice.scale.melodicDescent` | E8 | Up vs down notes of melodic minor | P2 |
| `practice.scale.octave`, `practice.scale.followRange` | E8 | Start octave vs voice range | P2 |
| `practice.theory.notes.maxLedger` | E10 | Notes with 0..N ledger lines | P2 |
| `notation.minNote`, `notation.minRest`, `notation.gridSubdivision` | E10 (trace → staff) | Wobbles merged, gaps held, rounding to 1/16 vs 1/8 | P2 |
| `notation.clef`, `notation.keySignature`, `notation.meter`, `notation.scale`, `notation.view` | E10 | Same phrase engraved each way | P3 |
| `practice.theory.staff.size`, `.contrast`, `.noteNames`, `practice.theory.keyboard.size`, `.contrast`, `.labels`, `practice.theory.name.size` | E10 / E8 | Size and contrast previews | P3 |
| `practice.theory.clef`, `practice.theory.scales.direction`, `practice.theory.intervals.directions`, `practice.theory.scales.maxAccidentals`, `practice.theory.inversions`, `practice.theory.doubleAccidentals`, `practice.theory.minorKeyChords`, `practice.theory.chordVoicingMatch` | E10 / E8 | Example question rendered each way | P3 |
| `score.transpose`, `score.octaveTolerant` | E8 | Written vs expected keys; octave ghosts | P2 |
| `score.keyboard`, `score.keyboardLabels`, `score.keyboardShowNext`, `score.keyboardScroll`, `score.cursorStyle`, `score.zoom` | E8 / E10 | Keyboard size and labels; cursor styles | P3 |
| `keyboard.octave`, `keyboard.noteLabels` | E8 | Octave on the one-octave piano | P3 (iOS-only consumer) |
| `produce.waveformStyle`, `produce.regionColorMode` | E7 (Waveform thumbnail) | Filled vs line; colour source | P3 |

### Top 10 to build first

1. `games.difficulty`: E1 compare + E2. The user's example; uses the shell, `TunerDial` and the synthetic voice.
2. `practice.difficulty` + `practice.wrongNoteCents` / `notePitchThresholdCents` (descriptor): E1 on the same dial.
3. `games.pitchSmoothingMs`: E2.
4. `tuner.referenceA4`: E1 (nearly free after 1).
5. `groove.timingToleranceMs`: E5.
6. `groove.latencyOffsetMs`: E5 latency variant (same component).
7. `groove.micMinLevelDb` + `groove.micMinRiseDb`: E6.
8. Metronome: `groove.beatLab.metronome` + transport `metronome.*` / `transport.bpm` descriptors: E4.
9. `notes.accuracyEncoding`: E9.
10. `scores.bandGreat` / `bandGood` / `bandFair`: E6 bar mode.

Suggested phases: **(a)** shell + E1 + E2 (items 1–4); **(b)** E5 + E6 + E4 (items 5–8);
**(c)** E9 + E6 bar (items 9–10), then E8, E11, E3; **(d)** E10, E7 via `ParamControl`;
**(e)** E12 after the contour model.

### Descriptions that are unclear or missing

- `effects.*` (generated, 79 entries, `src/effects/types.ts` → `registry.ts`): text like
  "Gain gain", "Filter q", "Feedback … (0..0.95 %)" (a 0..1 fraction labelled %), "(1..32 x)",
  "(1..20 ratio)". None says what the parameter does, and `phaser.stages`/`mix` aren't
  explained. Generate a per-parameter sentence from `EFFECT_DEFS`.
- `games.difficulty` (`registry.ts:2052`): "Matches Practice" is wrong. Glider uses
  100/60/40/25¢ openings with no timing; Practice uses 125/50/25/12¢ bands and timing windows
  (`difficulty.ts:16-26`).
- `games.pitchSmoothingMs`: label "Glider smoothing" but the description says "how quickly …
  in ms" without saying higher = slower. It is an exponential time constant.
- `games.minClarity`, `voice.rangeFinder.minClarity`, `practice.startNote.minClarity`:
  "clarity (periodic)" and the 0–1 scale aren't explained in user terms.
- `noise.defaultSmoothing`: "over time and pitch" should say "time and frequency" (the index
  says frequency).
- `groove.micMinRiseDb`: no unit in the description, and no relation to the level gate.
- `transport.overdubStart`: "(in Metronome mode, at the next bar)": "Metronome mode" is not
  defined anywhere a user would see.
- `looper.trackDefaults.ratio`: "how many times the base loop it lasts" is hard to parse.
- `audio.previewTuningA4`: the user-facing description contains "PENDING: …".
- `score.chordRule`: "every detected pitch class from a fresh microphone attack" is
  engine wording.
- Engine-owned index rows with `PENDING: confirm` defaults: `transport.bpm`,
  `transport.timeSignature`, `metronome.*`, `tuner.referenceA4`, `analysis.enabled`
  (SETTINGS_INDEX.md:179-187, 215-217; `metronome.enabled` too). The details popover needs real defaults.
- Missing description in the UI (not the registry): `pitchClasses`, `multi`, `colors` and
  `color` kinds only put the description in a `title` attribute
  (`SettingControl.tsx:52, 77, 105, 128`). It can't be reached on touch or by keyboard. The
  details popover fixes this; until then they should pass `help`.

---

## 4. Spotted while auditing

Status after the [settings consolidation](README.md#settings-consolidation-2026-12-09)
(2026-12-09): items marked **FIXED** were resolved there; **KEPT** means deliberately left
separate (with the reason in the README); the rest are still open.

### 4.1 Settings that duplicate or overlap each other

- **FIXED** (one `tuning.referenceA4`). **Three A4 references**: `tuner.referenceA4` (engine `analysisConfig.tracker.tuning`,
  `SettingsSheet.tsx:139`), `audio.previewTuningA4` (`registry.ts:2744`) and
  `analysis.chord.tuningA4Hz` (index :229). If the tuner is set to 442, previews still play
  at 440 and chords are read at 440. One source with derived values.
- **FIXED** (shared `pitch.minClarity` with per-tool overrides, including Theory at its old 0.7; `practice.minClarity` kept). **Five clarity gates** with different defaults: `games.minClarity` 0.8,
  `voice.rangeFinder.minClarity` 0.85, `practice.startNote.minClarity` 0.85,
  `practice.minClarity` 0.8 (engine), and the tuner's hard-coded `CONFIDENT_CLARITY` 0.9
  (`src/lib/tuner.ts:32`).
- **FIXED** (shared `session.hold.*` + `src/session/hold.ts`; E3 now shows each tool's rules).
  The former `session.hold.steadyCents` is split into `centerToleranceCents` for Scales and
  `wobbleLimitCents` for the Range Finder, with old stored values migrated to both meanings.
  **Four "hold steady" triples** (clarity + steadiness ¢ + hold ms):
  `voice.rangeFinder.*` (30¢ / 800 ms), `practice.startNote.*` (35¢ / 600 ms),
  `games.voiceStart*` (45¢ / 250 ms), and the planned Scales Wait mode. E3 would make the
  differences visible; consider one shared "steady note" preset with per-tool overrides.
- **FIXED** (one `PITCH_MATCH_DIFFICULTY` table; E1 reads it). **Two difficulty ladders with the same names**: `games.difficulty` and
  `practice.difficulty` (see 3, unclear descriptions). Glider's per-mode tolerance and
  stability values exist only as constants (`registry.ts:106-118`); the index lists them as
  `games.pitchToleranceCents` / `games.stabilityToleranceCents` (index :276-279). Register them
  (internal) so the explainer and future Custom mode read one source.
- **FIXED** (shared `keyboard.keyLabels`, `keyboard.noteColors`, `notation.colorNotes`; Pocket's bool kept). **Key-label settings ×3 with different option sets**: `keyboard.noteLabels` (bool),
  `practice.theory.keyboard.labels` (off/c/white/all, `registry.ts:1390`),
  `score.keyboardLabels` (c/all/off). The same goes for note colours on keys ×2
  (`practice.theory.keyboardNoteColors` `:1203`, `score.keyboardNoteColors` `:3782`) and on
  staff notes ×2 (`practice.theory.staff.noteColors`, `notation.colorNotes`).
- **KEPT**. **Staff size ×3**: `notation.scale` (number, `:1968`), `practice.theory.staff.size`
  (small/medium/large, `:1423`), `score.zoom` (number, `:3629`).
- **KEPT**. **Scale direction ×2 with different options**: `practice.scale.direction` {upDown, up}
  (`:1782`) vs `practice.theory.scales.direction` {up, down, upDown} (`:1640`).
- **Theory range ×2**: `practice.theory.rangeLowMidi/HighMidi` (questions, `:1177`) vs
  `practice.theory.keyboard.lowMidi/highMidi` (keys shown, `:1502`). These are different
  concepts with near-identical labels ("Theory low note" / "Piano lowest key"); the
  description should say which is which.
- **Timing windows**: `groove.timingToleranceMs` 140, `groove.beatLab.greatMs` 45 (index
  only), and `practice.noteTimingThresholdMs` 60, all with different meanings of "on time".
- **KEPT** (now ordered and clamped). **Score thresholds**: `scores.band*` (85/65/40), Beat Lab `gradeA..D` (90/80/70/60), Groove
  `failure/successThreshold` (55/80).

### 4.2 SETTINGS_INDEX.md vs registry

- **FIXED** (the index test now enforces one row per id). Duplicate row: `view.livePitchPanel` at SETTINGS_INDEX.md:400 **and** :409, with different
  descriptions (only :409 mentions Games, which matches the registry).
- Stored values in `AppSettings` with no index row: `library.recent` (`registry.ts:206`),
  `nav.lastActivity` (`:208`), `scores.best` (`:210`).
- **FIXED** (and the test rejects "proposed" on built ids). Stale status: `view.timingReadout` is "proposed" (index :381) but wired
  (`TrackInspector.tsx:25`). The section heading "Visuals and theme (proposed)" (:368) sits
  over rows that all exist.
- `practice.theory.noteLetters` has an index row (:533, proposed) but no registry or
  `AppSettings` key; fine while it is proposed, but the "Theory settings" connected element is
  misleading.
- Labels that differ from the registry (the index is the source of truth, so one side is
  stale): `keyboard.octave` "Keyboard octave" vs "Pocket piano octave" (:32);
  `games.pitchSmoothingMs` "Glider response" vs "Glider smoothing" (:300); `score.mode`
  "Practice mode" vs "Following mode" (:629); `score.transpose`, `score.showFeedbackColors`,
  `score.colorCorrect`, `score.autoScroll`, `score.showLyrics`, `score.showDynamics`
  (:635-642, shorter labels in the index).
- Effect parameter defaults (79 ids) are covered only by the compact table at index :500-521,
  so a per-id check finds no rows. That works today, but the planned `usedIn` consistency test
  must accept the table form.
- **Partly FIXED** (Practice tolerances are editable under Difficulty › Tolerances; tuner display
  constants registered; transport / metronome still engine-only). Engine-owned practice tolerances (`practice.wrongNoteCents` etc., index :245-260) and the
  tuner/metronome rows have no registry entries, so no settings UI can render them
  generically. That is why section 1.6 needs descriptors.

### 4.3 Controls that seem broken or confusingly named

- **FIXED** (only tolerance values decide the level; tolerances are editable). **Toggling a tolerance switch flips Difficulty to Custom.** `ToleranceToggles`
  (`PracticePanel.tsx:459, 557, 732`) call `setScoring`/`rescore`, which call
  `markHandEdit` → `difficultyAfterEdit` (`practiceStore.ts:336-346, 392-396`;
  `difficulty.ts:46`). That marks *any* changed key as Custom, but `difficultyOf` only compares
  the three tolerance keys. Turning on "Ignore octave" changes Medium to Custom with the same
  tolerances. Also, `practice.difficulty`'s description promises "editing a tolerance by
  hand", but no UI edits the cents or ms values directly. The details popover's E1 slider
  could be that editor.
- **FIXED** (`groove.midiKickNote` / `midiSnareNote`, migrated). **Groove MIDI note ids don't match the drums**: `groove.midiLowNote` is the *kick*
  (`registry.ts:2612`) and `groove.midiHighNote` is the *snare* (`:2625`), next to
  `groove.midiHatNote`. Rename to `midiKickNote` / `midiSnareNote` with a migration.
- **FIXED** (hidden on desktop). **Pocket (iOS) settings show on desktop but do nothing there**: `keyboard.octave`,
  `keyboard.noteLabels`, `pocket.songBpm`, `pocket.quantizeSubdivision`,
  `pocket.quantizeStrength` (`registry.ts:888-913`, category "Pocket", mapped into Play &
  Produce in `settingsTabs.ts:26`). No desktop code reads them; only
  `apps/pocket-ios/.../PocketSettings.swift:48, 69` does, from its own UserDefaults. Hide them
  on desktop or mark them "Pocket app".
- **`audio.preview*` ids in the "Practice scales" category**: `audio.previewVolume`
  (`:2731`), `audio.previewTuningA4` (`:2744`) and `audio.previewThroughEngine` are app-wide
  preview settings filed under scales.
- **FIXED** (`formatStepped`; the details slider is still linear, log scale PENDING). **Number formatting drops precision**: `SettingControl.tsx:44` formats any `step < 1` with
  `toFixed(2)`. Effect defaults with `step 0.001` (e.g. `effects.filter.q` 0.707 shows as
  0.71) and 20..20000 Hz ranges at step 0.001 are unusable in a `Stepper`. They are internal
  today, but any explainer slider must use log scales and unit-aware formatting.
- **FIXED** (ordered and clamped; E6 bar mode still warns if a band is unreachable). **Unordered thresholds**: `scores.bandGreat` 50..100, `bandGood` 30..99, `bandFair` 0..98
  (`registry.ts:1133-1150`) can be set so Good > Great; `scoreBand` (`scoreBand.ts:52`) then
  silently skips a band. The same applies to `groove.failureThreshold` / `successThreshold`
  (`:2671`) and to `games.rangeLowMidi` / `HighMidi`. Clamp against the neighbour, and show the
  zones in E6 bar mode.
- **FIXED** (shown disabled with a reason). **`TransportControl` renders nothing without a looper** (`SettingControl.tsx:137`), so
  `transport.overdubStart` silently disappears from Advanced settings when audio isn't running.
  It should show disabled with a reason, per the no-input-gating direction.
- **FIXED** (`tuner.*`, `pitch.staleMs`, `meter.*` registered; the tuner draws its band from `tuner.inTuneCents`). **Hard-coded display constants outside the registry** (Settings principle): tuner
  `IN_TUNE_CENTS` 5, `CLOSE_CENTS` 15, `CONFIDENT_CLARITY` 0.9, `STALE_MS` 250
  (`src/lib/tuner.ts:30-34`), stability labels 4/10/25¢ (`:70-73`), needle easing 0.45
  (`Tuner.tsx:70`); level meter `FLOOR_DB` −60, `PEAK_HOLD_MS` 1200, release 0.25, hot/clip
  −12/−3 dB (`LevelMeter.tsx:9-34`). E1 and E6 read these, so register them (internal) when
  those explainers are built. The tuner's in-tune band (±5¢) is also unrelated to Practice's
  (±25¢ at Medium), which an E1 popover on the Tuner page will make obvious.
- **Inconsistent id style**: `practice.theory.keyboardNoteColors` vs
  `practice.theory.keyboard.labels` / `.size` / `.contrast` (dot vs camel for the same
  object).
- **Swing**: the user listed swing for the metronome explainer, but no swing setting exists
  (engine `metronome.*` has subdivision, accent, gain and count-in). It is recorded here as
  **PENDING**, not invented.

## PENDING

- Forum and issue-tracker part of the reference check (1.8). It was not done before this
  first build pass (time); still owed, with a short post-build check.
- E7; the smaller gaps listed in [Build status](#build-status-2026-12-09) (transport metronome descriptors, Theory staff settings on E10, flashing non-setting elements).
- Whether `details.usedIn` moves into the registry (generated into the index) or the index stays
  hand-written with a consistency test. This is tied to the README's registry-location question.
- Whether the effect explainers (E7) should eventually render through the real engine DSP
  offline, instead of the analytic illustrations.
