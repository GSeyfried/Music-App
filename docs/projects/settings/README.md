# Settings

Status: **registry implemented and actively used.** Many app, project and
internal defaults are typed in `src/settings/registry.ts`, rendered in the
settings UI, and indexed below. Cross-language schema generation, generalized
project/track overrides, and hardware verification remain pending.

## Principle

If behavior can reasonably be configured, it gets a setting. Every setting has an
entry in [SETTINGS_INDEX.md](SETTINGS_INDEX.md) giving its id, a user-facing
description, its default, its scope, where it is stored, and the UI element(s) it
drives. The descriptions are drafts of the in-app help text and will be copied
into the app later. The index is the source of truth, so update it whenever a
setting is added, renamed or removed.

## Visual counterparts

Every metric or sound setting should have a visual counterpart where one makes
sense, for example a metronome tick ring, a latency readout or a pitch tolerance
band. Visuals can be shown or hidden through a **View** menu/tab (on/off per
visual) and configured on a settings page. The index's "Connected element"
column records this link.

## Where settings live (direction, 2026-11-17)

Settings are split into three tiers by how often they are used:

1. **Day-to-day, visible right away:** controls a performer changes during a
   session (record, tempo, click, monitoring and similar).
2. **Advanced quick pop-up:** extra options one click away, without leaving the
   workspace.
3. **Preferences (macOS menu bar › VoiceLoop › Settings…):** app-wide and
   system-default options, mostly set once.
   - Example: `transport.overdubStart` belongs here or in the advanced pop-up,
     not in the transport bar where it sits today.

Most Preferences values act as **defaults**. Per-track loop settings and effect
chains already override their defaults. A generalized precedence model for
tool modes, templates, presets and track/session overrides is proposed in
[track-system](../track-system/README.md). Add a "Tier" column to the index
once the remaining surfaces are settled.

## Where settings appear in the UI (built 2026-12-07)

The user's direction: basic settings first, an Advanced settings window with
tabs behind them, and the frequently used options for the item at hand on each
page. Mapping in `src/settings/settingsTabs.ts`:

| Place | What it shows | How it's chosen |
| --- | --- | --- |
| **Settings sheet** (top-bar gear, `D`, menu bar) | Input and output device, Start/Stop input, monitoring, and a short General list | Registry entries with `basic: true` (today `audio.micMode`, `input.autoStartOnAction`, `theme.mode`, `nav.tabOpensTo`) |
| **Advanced settings** (button at the bottom of the sheet; `?panel=advanced`) | Tabs: Audio & MIDI (full hardware panels), Tuner (A4, pitch analysis, pitch detection), Play & Produce, Practice, Games, General, Diagnostics | Every non-`internal` entry, by `category` → tab (`SETTINGS_TABS`). Unmapped categories land in General |
| **Page Options** (right of the Back bar; the transport bar on Play) | Every non-internal setting applicable to that page, relevant microphone/MIDI setup, plus "All {tab} settings…" | `PAGE_OPTIONS[tab][pageId]` → categories, inputs and tab |

Tier meaning: `daily` = controls that may also be drawn directly in the main
activity flow; `advanced` = less common controls; `preferences` = defaults and
long-lived choices; `internal` = never shown. Page Options intentionally
combines the first three tiers for the categories that apply to that page, so a
performer does not have to hunt through the global window. A new setting needs
a tier and a category that maps to a tab. Mark it `basic` only if most people
change it.

Categories listed in `DESKTOP_HIDDEN_CATEGORIES` (today `Pocket`: settings
only the Pocket iOS app reads) stay in the registry and index but are never
shown on desktop.

## Shared settings with per-tool overrides (built 2026-12-09)

When several tools need the same kind of value, there is one **shared**
setting, and each tool has its own entry that names it with `inherits`:

- A stored `null` means "follow the shared setting". Any other value overrides
  it for that tool only. Read the effective value with `resolveAppSetting(id)` /
  `useResolvedSetting(id)` (src/settings/appSettings.ts); `getAppSetting` returns
  the raw value, which may be null.
- `SettingControl` shows a **Shared (value)** choice for bool and choice
  settings, and a "(shared)" label plus a **Use shared value** button for
  numbers.
- One level only: a shared setting does not itself inherit (tested).
- A tool whose old default differed from the shared value keeps that value as
  its default override, so behaviour does not change. A tool whose old default
  matched now defaults to null and follows.
- Keep two settings separate (no `inherits`) when they mean different things;
  say why in the index row.

## Ordered settings

`ORDERED_SETTINGS` in appSettings.ts lists number settings that must stay in
increasing order (score bands, Groove progression thresholds, Beat Lab grades,
low/high note ranges). `setAppSetting` clamps an edit against its neighbours;
use `setAppSettings({...})` to change both ends of a range at once.

## Storage (schema 2, 2026-12-09)

App settings live in local storage under `voiceloop.appSettings.v1`. Since
schema 2 only values that differ from their default are written (plus
`$schema: 2`), so changing a default reaches everyone who never changed it.
On load, `migrateStored` applies `SETTING_RENAMES` (old id → new id; a value
already under the new id wins) and, for schema-1 data, one-time value
migrations. Schema-1 data stored every value, so defaults chosen before
2026-12-09 stay frozen for existing users except where a migration resets them.

## Settings consolidation (2026-12-09)

What merged, from the audit in
[SETTING_EXPLAINERS.md §4](SETTING_EXPLAINERS.md#4-spotted-while-auditing) and
the [drift audit](../quality/DRIFT_AUDIT.md#settings-drift):

| Family | Result |
| --- | --- |
| A4 reference | One setting, `tuning.referenceA4` (Settings › Tuner). The tuner (`tracker.tuning`) and chord reader (`chords.detector.tuningA4Hz`) get it from `useReferenceA4Sync`; previews read it directly. The tuner's A4 used to be engine-only and was lost on restart. |
| Pitch-matching difficulty | One table, `PITCH_MATCH_DIFFICULTY` in registry.ts (index `pitch.difficultyTable`), with Practice, live target-hold and Glider columns. `pitch.matchToleranceCents` defaults to the Medium live-hold value (25¢); Scales Wait and Tuner Steady follow it through per-tool overrides. `practice.difficulty` and `games.difficulty` stay separate choices. The three Practice tolerances are editable under Difficulty › Tolerances; only tolerance values decide the level. |
| Clarity gates | Shared `pitch.minClarity` (0.8). Glider follows; Range Finder and the Scales start note override at 0.85; Theory microphone answers keep their former 0.7 through `practice.theory.micMinClarity`; the tuner's "probably" label (`tuner.minClarity`) overrides at 0.9. `practice.minClarity` stays separate (engine scoring config). |
| Hold a note | The old `session.hold.steadyCents` mixed two measurements and is split into `session.hold.centerToleranceCents` (35¢, distance from a semitone centre; Scales start note) and `session.hold.wobbleLimitCents` (35¢, tracker standard deviation; Range Finder overrides at 30¢). Hold time remains `session.hold.holdMs` (600 ms); Range Finder overrides at 800 ms and the games' hands-free start at 250 ms. `games.voiceStartToleranceCents` stays separate (distance from a prompted note). All use `src/session/hold.ts`. |
| Key names | Shared `keyboard.keyLabels` (off / C / white / all, default C). Sheet music follows; Theory overrides at Off. Sheet music's old "all" drew only white keys, so it migrates to "white". `keyboard.noteLabels` stays separate (Pocket iOS only). |
| Note colours on keys | Shared `keyboard.noteColors` (off). Sheet music follows; Theory overrides at On. |
| Note colours on staff | `notation.colorNotes` is the shared one; Theory's `practice.theory.staff.noteColors` follows it. |
| Staff size | Kept separate: `notation.scale` (engraving size), `practice.theory.staff.size` (panel preset), `score.zoom` (live page zoom). |
| Scale direction | Kept separate: `practice.scale.direction` is what you sing, `practice.theory.scales.direction` how a question is shown. |
| Score thresholds | Kept separate (`scores.band*` label a score; Groove thresholds drive progression; Beat Lab letters are PENDING as a display style over the bands, drift audit step 4). All are now ordered and clamped. |

Migration map (`SETTING_RENAMES` and schema-1 value migrations):

| Stored | Becomes |
| --- | --- |
| `audio.previewTuningA4` | `tuning.referenceA4` |
| `groove.midiLowNote` | `groove.midiKickNote` |
| `groove.midiHighNote` | `groove.midiSnareNote` |
| `games.minClarity` = 0.8 | null (follows `pitch.minClarity`) |
| `practice.startNote.holdMs` = 600 | null (follows `session.hold.holdMs`) |
| `session.hold.steadyCents` | copied to `session.hold.centerToleranceCents` and `session.hold.wobbleLimitCents` (old default 35 follows both new defaults) |
| `practice.startNote.maxDriftCents` | `practice.startNote.centerToleranceCents` (old default 35 becomes null / shared) |
| `voice.rangeFinder.maxStabilityCents` | `voice.rangeFinder.wobbleLimitCents` |
| `practice.scale.waitToleranceCents` = 25, `tuner.steady.toleranceCents` = 25 | null (follow `pitch.matchToleranceCents`) |
| `score.keyboardLabels` = "c" / "all" | null (follows `keyboard.keyLabels`) / "white" |
| `score.keyboardNoteColors` = false | null (follows `keyboard.noteColors`) |
| `practice.theory.staff.noteColors` = false | null (follows `notation.colorNotes`) |

Other fixes in the same pass: Pocket-only settings are hidden on desktop;
numbers show the precision of their step (0.707 no longer shows as 0.71);
`transport.overdubStart` stays visible, disabled with a reason, while audio is
stopped; tuner, pitch-freshness and level-meter display constants are
registered (`tuner.*`, `pitch.staleMs`, `meter.*`, internal).

## Setting details, popovers and widgets (2026-12-09)

- **One popover**: `src/components/ui/Popover.tsx` (portal, top z-index, stacked, focus trap and
  return, Escape / outside press closes the topmost only, owns the keyboard). Context menus, page
  Options, View / Panels menus, widget and Theory panel settings, and setting details all use it.
  `PopoverButton` is the toggle-button form. Capture-phase page key handlers must check
  `isInPopover(e.target)`.
- **Setting details** (backlog #22): every `SettingControl` row opens a details popover on
  right-click, long-press, Shift+F10 or "More…" in its help. Spec, build status and the explainer
  catalogue: [SETTING_EXPLAINERS.md](SETTING_EXPLAINERS.md). Per-setting explainer/unit metadata:
  `src/settings/details/detailsMeta.ts`; "where used" is read from this folder's SETTINGS_INDEX.md.
- **Widgets** (backlog #6, #7, #9): `Widget` and Theory's `TheoryPanel` share `WidgetFrame.tsx`: ⋯ menu,
  right-click → settings popover at the pointer (`widgets.rightClick`), corner resize saved in
  `widgets.sizes`. A page declares its widgets, each widget's settings and the page's settings in
  `src/widgets/pageWidgets.ts`; layouts are saved in `widgets.layouts`; the page dashboard
  (`nav.escAction`, `widgets.dashboard.*`) offers all three levels.
- New settings: `widgets.*`, `settings.details.*`, `explainers.voice.*` (SETTINGS_INDEX.md,
  "Shared UI" section).

## Proposed structure

- One central registry: each setting is a typed entry with `id`, `label`,
  `description`, `category`, `scope`, `default`, value constraints, and optional
  `visualId`. The settings page, the View menu and help text are generated from
  it, so settings don't end up scattered across components.
- Scopes: **app** (all projects on this machine), **project** (saved in the
  project file), **track**, **session** (not persisted).
- Today's storage is split: audio/MIDI/latency are in `audio-settings.json`
  (`crates/voiceloop-engine/src/settings.rs`). Analysis config lives in the
  engine state, practice scoring in the practice config, and
  transport/metronome in the project. The registry describes these locations; it
  does not have to merge them.

## PENDING

- Registry location: a TS-only registry (frontend owns labels/descriptions,
  the engine owns values), or a shared schema generated for both Rust and TS?
- Where app-scope frontend-only settings (theme, note colors, View toggles)
  persist: a new app settings file next to `audio-settings.json`, or the
  webview's local storage?
- Settings search is required: match label, description, category, synonyms and
  stable id; open and highlight the exact control. Reuse the same provider in
  global search. The basic `theme.mode` control remains searchable as
  System/Dark/Light. Detailed contract: [product backlog](../product-backlog/README.md#search).
- Whether settings get per-category reset and import/export.
- Settings-page layout once the count grows: the current `SettingsSheet`
  drawer versus a full page with categories.
