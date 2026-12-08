# One app or two, and keeping the UI cohesive

Status: evaluation 2026-12-07. Recommendation below; Stage 2 work items are
folded into [README.md](README.md).

## What is diverging

The desktop app is turning into two products that share an engine:

| | **Make** (Play, Produce) | **Train** (Practice, Games, Theory, Sheet music) |
| --- | --- | --- |
| Job | Build a song | Get better at singing, playing, reading and hearing |
| Unit of work | A project (saved file, undo, export) | A session or attempt (score, history, progress) |
| Density | Dense, pro, keyboard-heavy, small controls | Big targets, one task per screen, game-like |
| Mic | On while you work, monitoring | Per activity; several activities need none |
| Top bar chrome that matters | Project name, input, MIDI, transport | Profile/progress (planned), input |

Pocket already showed the same pressure. It became its own SwiftUI app
(D-021), and [PRODUCT_APPS.md](../ios/PRODUCT_APPS.md) chose "one universal app
with a home screen of purpose-specific experiences; split only after usage
shows a clear benefit".

## Options

| Option | What it means | Cost | Verdict |
| --- | --- | --- | --- |
| A. Keep as is | Five flat tabs, one chrome | 0 | No: the divergence keeps growing |
| **B. One app, two groups + shared Library** | Tabs grouped `PLAY PRODUCE │ PRACTICE GAMES │ LIBRARY`; the top bar shows chrome for the active group; one design system with two density profiles | S (part of the nav work) | **Recommended** |
| C. Two app bundles from one repo | Two Tauri targets (e.g. VoiceLoop Studio and VoiceLoop Trainer) sharing `src/`, crates and settings | L: two builds, two signings, two macOS mic permission prompts; cross-links become URL-scheme deep links; shared library/projects need a shared app-data location | Not now. Keep it possible. |
| D. Separate repos | — | XL | No |

### Why B, not C

- **Cross-flows are the product's edge, and they work best in one app.**
  Record a reference in Play and practise it; follow a score and send it to the
  looper as accompaniment (lead sheets); fly a reference in Glider; voice
  progress drawing on both. In two apps every one of these becomes a deep link
  and a context switch.
- **One setup.** Microphone permission, device routing, calibration, noise
  settings, MIDI and the settings registry are done once. macOS TCC asks per
  bundle.
- **The things that actually feel wrong are fixable in one app:** chrome that
  doesn't apply (project name in Games), density clashes, and inconsistent
  feedback. Those come from the shell and the design system, not from living
  in one binary.
- The market agrees for desktop: Yousician and Melodics keep practice and
  play together; DAWs keep learning content out. Neither is a looper-plus-trainer,
  so the cross-flows are ours to win.

### Keep it splittable (cheap insurance)

- Each group's pages live behind the nav page table (`src/nav/pages.ts`). A
  second Tauri entry point could mount a shell with a subset of tabs.
- Cross-group links go only through `navigate(tab, pages)`. These are the only
  calls that would become deep links after a split.
- No Make-only state inside Train components, or the reverse, except through
  the Library and engine.

**Revisit C when:** you want to ship the trainer to people who don't want a
DAW, startup or memory cost of the Make side hurts the Train side, or user
testing shows people only ever use one half. Mobile already follows this
pattern: Pocket is the Make app, and training experiences join Pocket's home
screen per PRODUCT_APPS.

Alternative for B, PENDING: a "space switch" (Make / Train toggle that swaps the
tab set, like DaVinci Resolve pages) instead of grouped tabs. It adds a click
and hides half the app, so grouped tabs are the default. If wanted later, put it
behind `ui.tabLayout` (`grouped` | `spaces`).

## Cohesive, not identical

Should every tab look the same? **No. Share the language, vary the density.**
The same words, colours, controls, headers and states everywhere, with Make
compact and Train roomy. That is how a DAW and its lessons can feel like one
product.

| Layer | Shared across all tabs | Varies by group |
| --- | --- | --- |
| Tokens | colours, status colours, type scale, radii, spacing names | `data-density="studio"` (Make) or `"trainer"` (Train) rescales spacing, type and control height |
| Feedback | one status vocabulary and colour: **in tune / close / off** for live pitch; **great / good / fair / work on it** for scores, from one `scoreBand()` | — |
| Components | `PageHeader`, `EmptyState`, `InputGate`, `ScoreBadge`, `Select`/`Field`, one keyboard, `Hub*`, `NavBar` | Produce keeps its own toolbar and grid |
| Mic-off | `InputGate` inline everywhere, MIDI-aware | — |
| Theme | all colours from tokens, light and dark | — |

Settings: `ui.density.make` and `ui.density.train` (`compact` | `comfortable`
| `large`; defaults `compact` and `comfortable`), plus the
`practice.scoreBands` thresholds (one place, currently 85/65/40 vs 90/60 vs 90/70).

## Audit findings (2026-12-07)

Cohesion per area (1–5): Play 4, Melody practice 4, Produce 3, Games 3, Sheet
music 3, Theory 2 (Theory is mid-build).

Ranked by what the user sees:

1. **Undefined CSS variables remove feedback colour.** `--danger`
   (theory.css, games.css, noise.css), `--warn` (Groove "near"), `--panel`,
   `--surface-1` (library rows), `--fs-xxl` (chord name), `--r-xs`,
   `--shadow-sm`, `--text-muted`, `--line` (falls back to a white border in
   light mode). Wrong answers in Theory and Catcher show no red. Fix: define
   them as aliases of existing tokens (`--danger`→`--bad`, `--warn`→`--caution`,
   …) and add a check to `npm run typecheck` or a small lint script that fails
   on an undefined `var(--x)`.
2. **Scores mean different things per area.** Practice uses 85/65/40 and
   colours "good" with the accent; score measures use 90/60; Groove uses 90/70.
   Fix: `lib/scoreBand.ts` + `ScoreBadge`.
3. **Three keyboards.** `score/PianoKeyboard`, Codex's new
   `components/DigitalKeyboard` (interactive, settings-driven `--dk-*`) and
   `theory/TheoryKeyboard` (a wrapper over it). Keep **DigitalKeyboard**; rebuild
   the score piano on it; take its colours from theme tokens (today the defaults
   are dark-only). This replaces the earlier "keep PianoKeyboard" trim.
4. **Page titles differ on every tab** (`pl-title`, `score-title`, Theory's lone
   `<h1>`, `fx-chain-title` copying `card-title`). Fix: `PageHeader`.
5. **Mic-off differs on every tab.** The whole page is replaced in Play, shown
   inline and duplicated in Melody practice, shown despite MIDI in Sheet music,
   missing in Theory "Listen to me", and hides the game in Games. Fix:
   `InputGate` (this is the plan's `NeedsMic`, made MIDI-aware).
6. **19 raw `<select>`s styled five ways.** Fix: `Select` + `Field` in
   `controls.tsx`; retire `pl-input`/`pl-field` borrowing.
7. **Light-mode leaks.** Produce `LANE_PALETTE` hex copies, both keyboards, the
   `--line` fallback, `practice.css:103`. Fix: lanes use `var(--track-n)`.
8. **Touch sizes below 44 px** in the Produce toolbar, effects and games
   headers. Fix: extend the coarse-pointer rule to them.

Missing icons: back, minus, check (text glyphs stand in today).

## PENDING: practice-tool consolidation

Navigation cleanup put each activity in one place, but it did not establish
that Sing it back, Scales, Theory exercises, Sheet music, Pitch Glider, Voice
Check and Tuner all need separate top-level experiences. Run the
[practice-tool consolidation audit](../product-backlog/README.md#practice-tool-consolidation-audit)
before adding more Practice cards or declaring overlap handled. Preserve each
distinct user job while sharing content, pacing, session and feedback systems.

## Input rule (user feedback 2026-12-07)

"Having to click record to even access a page is annoying … duplicative
record/listen buttons … jumbled and confusing."

- A page never waits for input to start. Play no longer swaps itself for a
  StartCard, and Games no longer hides Glider or Range Finder.
- An action that needs the mic (Record, Start, Listen, Follow) starts input
  itself (`input.autoStartOnAction`, default on, via `useEnsureInput()`). With
  the setting off, a one-line inline prompt appears instead.
- There is at most one compact input prompt per page. The top-bar input cluster is
  the only persistent input control, so second Start/Listen-input buttons are
  removed in Wave 2.
- **Keep every audio in/out option** (the user: "very powerful and i love it").
  That covers devices, routing, monitoring, channels, MIDI, and per-page
  source choices: Theory mic/MIDI, GROOVE pads/mic, Score follow mic/MIDI. The
  inline prompt may offer "Choose input ▾" to reach them. Only redundant
  start/listen buttons and page gating are removed.
