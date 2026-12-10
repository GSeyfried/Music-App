# Navigation: hubs, per-tab stacks, shared library

Status: **Built and merged to local `main` 2026-12-07** (447 automated tests,
271 engine tests). Native launch check: see "After-build check" at the end.

## Built

- Tabs `PLAY PRODUCE │ PRACTICE GAMES │ LIBRARY` (Games merged into Practice 2026-12-09, see
  [below](#practice-sing--play--read-requests-20-2026-12-09)), a Back/breadcrumb sub-bar,
  ⌘[ and Esc (`nav.escGoesBack`), tab resume (`nav.tabOpensTo`), re-click
  goes to the hub, last activity saved for Continue cards.
- Practice hub + pages `sing` (› reference › attempt), `scales`, `sheet`,
  `theory`, `voice` (Range Finder moved from Games), `tuner`.
- Games hub by skill (Pitch / Ear / Rhythm) with bests; Glider "Pick from
  Library".
- Library tab: search, Recent, Sheet music / Songs / Scales / Your references,
  item pages with "Use it in…".
- Library rhythm pages play/stop the shared Beat Lab drum sounds at the entry
  tempo (or `library.rhythmPreviewBpm`) for `library.rhythmPreviewBars`; one-bar
  patterns default to two passes and authored two-bar patterns play once.
- A featured card appears above Library search with Open and the item's existing
  Practice action. `library.highlight` chooses deterministic per-local-day
  (default), per app launch, or off; the picker balances content kinds and skips
  the five most recent ids when that kind has alternatives.
- Page needs table (`src/nav/pages.ts`) drives mic and analysis. No page is gated
  on input: Record/Start/Follow start input (`input.autoStartOnAction`).
- Cohesion: undefined CSS vars defined + `lint:css-vars` in `typecheck`;
  `scoreBand()`/`ScoreBadge` with `scores.band*`; `PageHeader`, `EmptyState`,
  `Field`/`Select`; one keyboard (`DigitalKeyboard`, theme-following); one
  note-name module; shared VexFlow loader; `usePreviewToggle`, `useBestScore`;
  density tokens per tab group (`ui.density.*`).
- `npm run app:install` and a Build row in Settings › Diagnostics.
- **Page layouts and the Esc dashboard (2026-12-09, REQUESTS #6, #12).** Every practice page
  (Sing it back library / reference / result, Scales, Play along, Theory, Tuner, Range, Steady)
  is a widget page on the shared model in `src/widgets/` (see the
  [frontend README](../frontend/README.md#widget-pages-shared-page-layout-2026-12-09)). Esc with
  nothing open shows the page dashboard (`nav.escAction` = dashboard, default); with
  `nav.escAction` = back, or on a page without widgets, Esc goes back as before
  (`nav.escGoesBack`). The dashboard has a Back button; ⌘[ always goes back. Each page registers
  its keys with `usePageShortcuts`, so the ? sheet and the dashboard list them first.

## Practice: Sing / Play / Read (REQUESTS #20, 2026-12-09)

User: *"Practice categories: Sing it, Play it, Read it … Practice and Games can probably be merged
into one header, then we get views for sing, play, read. Then … a widget gallery / game gallery /
tool gallery that we can click into."*

Tabs are now `PLAY PRODUCE │ PRACTICE │ LIBRARY`. The Games tab is gone; its pages live on the
Practice stack with the same page ids.

| Piece | Where |
| --- | --- |
| Catalog: one row per tool, game or widget (id, views, kind, title, blurb, page, needs, keywords). Hub, search and nav read it; a new tool is one entry | `src/nav/catalog.ts` |
| Practice home: Sing / Play / Read / All switch, Tools / Games / Widgets filters, search, one Continue per view, kind sections | `src/workspaces/PracticeHub.tsx` |
| Game pages (no hub of their own) | `src/games/GamePages.tsx`, rendered by `src/workspaces/PracticeLab.tsx` |
| Widget gallery pages: Tuner, Live chord, Live pitch curve alone (page `widget`, params `{ widget }`, layout `widget-<id>`) | `src/widgets/WidgetGalleryPage.tsx` |
| Tab label (rename in one place) | `PRACTICE_TAB_LABEL` in `src/nav/catalog.ts` |

| View | Cards |
| --- | --- |
| Sing | Sing it back, Scales & arpeggios, Tuner & range, Steady (opens Tuner & range › Steady), Voice check, Pitch Glider, Pitch Catcher; widgets Tuner, Live pitch curve |
| Play | Play along, GROOVE · Beat Practice, Beat Lab, Pulse Gap, Rhythm assessment, Tuner & range; widgets Tuner, Live chord |
| Read | Theory, Play along, Rapid Fire, Wave, Note Defence, Library (switches to the Library tab) |
| All | Everything, in table order |

Settings: `practice.hub.view` (remembered view, default All), `practice.hub.kinds` (the filter
buttons; none or all = everything), `practice.hub.searchAllViews` (search ignores the view,
default on), `practice.hub.groupByKind` (Tools / Games / Widgets sections, default on). Keys on
the home: `/` search, `[` `]` previous / next view; in search, Enter opens the first card and Esc
clears.

**Migration (nothing breaks).**

- `NavTab` no longer has `games`, but every `NavStore` method, `useNavPage`,
  `pageNeeds` and `pageOptions` still accept `"games"` (`LegacyNavTab`) and treat it as Practice.
  An old `push(game); selectTab("games")` keeps the pushed page.
- `migrateNavSnapshot` folds an old Games stack into Practice: the stack of the tab you were on
  wins, else Practice's, else Games'. `NavStore` runs it on `initialTab` / `initialStacks`.
- Old `nav.lastActivity.practice` / `.games` entries fold into `practice.sing`, `.play` or
  `.read` from the page's catalog entry (`src/nav/navMigration.ts`, called from
  `migrateStored`). New activity is saved in the selected view when the tool belongs there,
  otherwise its first catalog view. The home shows one Continue card per populated view.
- Page ids are unchanged, so deep links (Library "Use it in", setting "where used" links,
  Play along's Reading games link, Rhythm assessment → Beat Lab) keep working; the last two now
  push, so Back returns to the page you came from.
- `PAGE_NEEDS.practice` holds the game pages too (and gains `beats`, `pulse`,
  `rhythm-assessment`, `widget`, which were missing and fell back to the hub). Game pages report
  the `game` mic reason (`micReason`) and still do not stop Studio playback.

**Games on the page layout.** Each game page declares a `game` widget (the play field, full width;
its popover holds the gameplay settings), an `options` widget (the setup row between rounds) and
page settings (input setup) in `src/widgets/pageWidgets.ts`. Page Options and Page (dashboard)
buttons sit above; Esc opens the dashboard. Page keys are registered (Glider Space, Catcher 1–4
and R, reading letters, Note Defence, drum keys).

## Still PENDING

Resolved 2026-12-09: **page keys win.** A key a page registers with `usePageShortcuts`
(`pageClaimsKey` in `src/lib/pageShortcuts.ts`) is skipped by the app-wide handler, so the
reading games' D answers D and Pitch Catcher's R and 1–4 no longer drive the looper. Esc, ? and
⌘ chords stay app-wide. Tabs unmount when switched, so a page's keys never leak into Studio.

Resolved 2026-12-09: **navigation follow-ups.** Practice has separate Sing / Play / Read
Continue cards with catalog-driven migration of the old single entry. ⌘K opens the shared
Popover over catalog tools and registry settings; exact/title matches rank first, Enter opens
the first result, tools navigate through `NavStore`, and settings open their existing details
popover. It is registered in the app shortcut table and therefore appears in the ? sheet.
Library content search remains on the Library tab rather than duplicating its item loader here.

- "Use it in › Play" (reference → looper) needs engine support.
- Sing it back for songs and scales (melody → reference conversion).
- Favorites.
- Theory question state does not resume (Continue reopens the page).
- Back pressed while a Sing nav change is loading may restore the old page
  (rare, untested).
- Fold `TheoryStaff` into `notation/Staff`; merge the three hold detectors;
  unify Practice/Glider difficulty types.
- Remaining raw `<select>`s outside Practice/Games (Project, Input controls,
  Transport, Noise, Effects, Produce toolbar).
- Esc-back is off in Produce (no pages there).
- Rhythm previews do not yet highlight the current notation step. Add that only
  through a shared playback-cursor clock; do not introduce another page timer.

## Reference check (2026-12-09, Library previews and featured item)

Compared with: MuseScore Studio (open source, behaviour and handbook) and Spotify
daylist (commercial, product documentation and community reports).

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Users expect notation playback to have an immediate play/stop control, loop length and a visible position | [MuseScore playback controls](https://handbook.musescore.org/sound-and-playback) | Play/stop, authored tempo, configurable bar target and shared drum sounds are handled. A cursor would require another clock today. | Cursor PENDING as noted above |
| Recommendations that refresh unexpectedly feel unstable | [Spotify community report](https://community.spotify.com/forum/en/discussion/6333613/daylist-change-times-are-no-longer-accurate) | Per-day mode is seeded from the local date and changes at local midnight; per-launch and off are explicit alternatives. | Handled by pure seeded-picker tests and settings |
| Discovery surfaces become repetitive | Spotify daylist/product behaviour; recurring recommendation feedback | The chosen content kind is balanced before selecting an entry, and up to five recent ids are avoided when possible. | Handled; timestamped recency is unnecessary for this first pass |

Deliberately different: the featured card recommends one item instead of an
auto-refreshing playlist because the Library's job is to start a focused practice
activity, not continuous listening.

## Problem

The app grew to four flat tabs. Each tab shows one long page, sub-activities
are switched with a segmented control or tile strip, nothing says where you
are, and there is no Back. The same material (scales, songs, references)
exists under different names in Games and Assess, Range Finder is a "game"
but is really a voice check, and planned work (voice progress, lead sheets,
imported music) has nowhere to go.

## Target

```
 PLAY  PRODUCE │ PRACTICE  GAMES │ LIBRARY   (top tabs, grouped Make │ Train │ shared; see COHESION.md)
 ‹ Back   Practice › Sing it back › Verse 2 › Attempt 4  (sub-bar, hidden at a hub)
```

| Tab | Opens on | Pages under it |
| --- | --- | --- |
| **PLAY** (`studio`) | The looper (no hub) | — |
| **PRODUCE** (`produce`) | The timeline (no hub) | — |
| **PRACTICE** (`practice`, was Assess) | Hub | Sing it back › reference › attempt · Scales · Sheet music › piece · Theory · Voice check · Tuner & pitch |
| **GAMES** (`games`) | Hub grouped by skill | Pitch: Pitch Glider · Ear: Pitch Catcher · Rhythm: GROOVE Echo |
| **LIBRARY** (`library`, new) | Library browser | Item › "Use it in…" |

Play and Produce keep no hub: they are single tools, and roughly 50 tests
assume Play opens straight onto the looper.

**Rule shown on the hubs:** *Practice is real music and skills, scored against a
target, with history. Games are short, replayable challenges grouped by skill.*
Each activity lives in one tab; other tabs may link to it, never duplicate it.

### Practice hub (6 cards + Continue)

```
┌ Continue: "Verse 2" · attempt 4 ──────────────┐
│ Sing it back   │ Scales        │ Sheet music  │
│ Theory         │ Voice check   │ Tuner & pitch│
```

- **Sing it back**: today's `PracticePanel` minus the scale card. Its views
  (`library | reference | result`) become nav pages; the hand-written
  "‹ All references" / "‹ {name}" buttons are removed.
- **Scales**: the scale exercise card, extracted from `PracticePanel`.
- **Sheet music**: `ScorePractice` only. Browsing scores moves to LIBRARY;
  "← Library" is removed (Back does it).
- **Theory**: Codex's `TheoryTrainer`, unchanged except shared keyboard/notes.
- **Voice check**: Range Finder moved from Games. Later home of
  [voice-progress](../voice-progress/README.md) (profiles, range history).
- **Tuner & pitch**: tuner, live chord and pitch curve, today shown under every
  Practice activity as widgets. They become their own page. Whether they also
  stay as widgets on other pages is `nav.practiceLiveWidgets` (default off).

### Games hub

Three cards in skill sections, each with best score and "Continue". The Glider
course `<select>` becomes "Pick from Library" (with the current list as its
quick options).

### Library tab

`LibraryPanel` ("Your music": search, import, edit) promoted to a tab and
extended with sections from one catalog (`src/library/`):

| Section | Source today |
| --- | --- |
| Sheet music | score library (engine) |
| Songs | Glider's 4 bundled melodies (`games/courses.ts`), moved into the catalog |
| Scales | `practice/scales.ts` + one merged preset list (Glider 6 ⊂ Theory 14) |
| Your references | practice store (engine) |
| Recent | last-opened items (nav history) |

Each item has **Use it in…**: Sing it back / Scales (practice it) · Sheet
music (follow it) · Pitch Glider (fly it) · Play (send to looper, references
only, PENDING engine support). Each activity's setup also has **Pick from
Library**, so content is never stuck in one mode. Favorites are PENDING. The
first global search stage (⌘K) covers catalog destinations/tools and registry
settings. Library content, recent projects and the local bug/feature inbox remain in the broader
[cross-cutting search contract](../product-backlog/README.md#search).

## Mechanics

- **Nav store** (`src/nav/`): active tab + per-tab stack of
  `{id, title, params}`. `selectTab`, `push`, `back`, `reset`, and
  `navigate(tab, pages)` for cross-tab links. Built in Stage 1 as unwired
  components (see "Stage 1 components").
- **Resume.** Tabs unmount when you switch today, losing Practice and Score
  state. Fix: hold `PracticeStore` and `ScoreStore` in a module `WeakMap`
  keyed by the engine client, as `produce/ProduceContext.tsx` already does,
  and keep stacks in the nav store. Games in progress end when you leave (an
  accepted loss). Rejected: keeping every tab mounted but hidden. Glider and
  Produce install global key listeners and animation loops that would keep
  running.
- **Page needs.** Each page declares `{mic, analysis}` in one table
  (`src/nav/pages.ts`). `useMicWhenNeeded`/`useAnalysisWhenNeeded` read the
  active page instead of the workspace, so the Theory trainer, Pitch Catcher,
  hubs and Library stop opening the mic. One `<NeedsMic purpose>` wrapper
  replaces the three hand-written `StartCard` conditions.
- **Back.** Sub-bar button; ⌘[ always; Esc only when no overlay, menu,
  inline editor, Produce selection or fullscreen is active
  (`nav.escGoesBack`). `resolveShortcut` ignores ⌘ chords, so ⌘[ needs a
  check ahead of it. Re-clicking the active tab returns to its hub
  (`nav.retapTabGoesToHub`). The Back button stays visible on touch.
- **Depth.** At most hub › activity › item › detail.
- **Cross-links become `navigate()`:** Produce "Change tempo in PLAY",
  stop-Studio-on-entering-Practice (moves to the Practice page needs),
  "Fly this in Glider" from a reference, and Library "Use it in…".

## Settings (new, `nav.*`)

| id | Kind | Default | Notes |
| --- | --- | --- | --- |
| `nav.tabOpensTo` | choice `resume`/`hub` | `resume` | What a tab shows when you switch back to it |
| `nav.retapTabGoesToHub` | bool | true | Clicking the active tab returns to its hub |
| `nav.escGoesBack` | bool | true | Esc pops the stack when nothing else claims it |
| `nav.escAction` | choice `dashboard`/`back` | `dashboard` | On a page with widgets, Esc with nothing open shows the page dashboard first |
| `nav.showContinueCard` | bool | true | Continue card on hubs |
| `nav.practiceLiveWidgets` | bool | false | Also show tuner/chord/pitch widgets on Practice pages |
| `ui.density.make` / `ui.density.train` | choice `compact`/`comfortable`/`large` | `compact` / `comfortable` | Density profile per tab group (COHESION.md) |
| `practice.scoreBands` | thresholds | one set, replacing 85/65/40, 90/60, 90/70 | Shared by `scoreBand()` everywhere |

The coordinator adds these to `src/settings/registry.ts` and
`SETTINGS_INDEX.md` (one owner, to avoid merge conflicts).

## Duplication to trim (Stage 2)

From the Stage 1 audit. Pick one, delete the other.

| Cluster | Keep | Trim | Size |
| --- | --- | --- | --- |
| Launcher tiles | `games-tile` → shared `HubCard` | Practice `Segmented` activity switch | S |
| Back buttons | nav sub-bar | "‹ All references", "‹ {name}", "← Library" | S |
| Mic gating | `<NeedsMic>` | 3 `capturing &&` StartCard conditions | S |
| Note-name tables (×6) | `lib/tuner.ts` (`noteLabel`), exported | copies in `score/keyboard.ts`, `practice/scales.ts`, `PracticePanel.tsx`, `theory/trainerLogic.ts` | S |
| Keyboards | `components/DigitalKeyboard` (Codex's shared interactive keyboard), colours from theme tokens | rebuild `score/PianoKeyboard` on it; `theory/TheoryKeyboard` stays a thin wrapper or goes | S–M |
| Undefined CSS vars, score bands, titles, selects, mic-off | see [COHESION.md](COHESION.md) | aliases + lint, `scoreBand()`/`ScoreBadge`, `PageHeader`, `Select`/`Field`, `InputGate` (= `NeedsMic`, MIDI-aware) | S each |
| VexFlow font loader + redraw hook | `notation/vexflow.ts` | copies in `notation/Staff.tsx`, `score/ScoreView.tsx` | S |
| Preview playback (×4) | `usePreviewToggle(notes)` | PracticePanel ×2, PitchGlider, TheoryTrainer | S |
| Game bests | `useBestScore(key)` | ad-hoc settings writes; adds bests to Catcher/Theory | S |
| Scale presets (×2) and bundled melodies | `src/library/` catalog (`GliderCourse` shape) | `games/courses.ts` presets/melodies, `theory` preset list | M |
| Range helpers | `practice/voiceRange.ts` | `useVoiceRange`/`saveVoiceRange` in RangeFinder, `logic.ts` range helpers, `fitCourseToRange` (rebuilt on `octavesToFit`) | M |

Keep `games.courseId` ids stable (`scale:…`, `melody:…`, `reference:…`).

**PENDING (not Stage 2):** fold `TheoryStaff` into `notation/Staff` (grand
staff and chords); merge the three hold-a-note detectors (`stepHold`,
`stepVoiceStart`, `stepStartNote`); unify Practice and Glider difficulty
types. Each is medium risk with tests pinning current behaviour.

## Stage 2 delegation

The coordinator owns `registry.ts`, `SETTINGS_INDEX.md`, `src/lib/shortcuts.ts`
and the merges. Each agent works in its own worktree on the files listed and
runs `npm run typecheck` plus vitest for its folders.

**Wave 0 (coordinator, once Codex has committed):** merge the Stage 1 nav
worktree; add the `nav.*` settings and the `back` shortcut; add `chevron-left`
to `Icon.tsx`.

**Wave 1 (parallel, little file overlap):**

| Agent | Owns | Delivers |
| --- | --- | --- |
| **Shell** | `App.tsx`, `src/nav/*`, `engine/micNeeds.ts`, `settings/useMic*/useAnalysis*`, `PracticeContext.tsx`, `ScoreContext.tsx`, `components/Shortcuts.tsx` | Tabs renamed and Library added; sub-bar; nav store wired; page-needs table; stores lifted to WeakMaps; Back/Esc/⌘[; `NeedsMic`; tab-name tests updated |
| **Shared trims + design system** | `styles.css` tokens, `components/ui/*` (new `PageHeader`, `EmptyState`, `ScoreBadge`, `Select`/`Field`), `lib/scoreBand.ts`, `lib/tuner.ts`, `score/PianoKeyboard.tsx` → `DigitalKeyboard`, `notation/*`, `score/ScoreView.tsx`, `audio/` preview hook, `useBestScore`, a CSS undefined-var check script | The S-tier trims and the COHESION.md primitives, the undefined-var aliases and `data-density` tokens. Adoption in each page happens in Wave 2 |
| **Catalog** | new `src/library/` (data + types + tests), `practice/voiceRange.ts` | Catalog (scales, melodies, adapters for references and scores), merged presets, range module; no UI |

**Wave 2 (after Wave 1 merges):**

| Agent | Owns | Delivers |
| --- | --- | --- |
| **Practice** | `workspaces/PracticeLab.tsx`, `practice/PracticePanel.tsx` (split), `score/SheetMusic.tsx`, `ScorePractice.tsx`, `games/RangeFinder.tsx` (move), `theory/TheoryTrainer.tsx` (imports only) | Practice hub; Sing it back / Scales / Sheet music / Theory / Voice check / Tuner pages; old back buttons removed; Practice tests updated |
| **Library & Games** | `score/LibraryPanel.tsx` → `src/library/LibraryTab.tsx`, `games/GamesWorkspace.tsx`, `games/PitchGlider.tsx` (picker), `courses.ts` (trim) | Library tab with sections, Recent, "Use it in…"; Games hub; Glider "Pick from Library"; Games tests updated |

**Wave 3 (coordinator):** merge, then run `npm run engine:test`,
`npm run typecheck`, `cargo build -p voiceloop`, `npm run refs:verify`.
Launch natively, check every hub, Back path and tab resume, then quit the app
(no mic apps left running). Update `docs/projects/README.md`, the
[games](../games/README.md) and [practice-lab](../practice-lab/README.md) docs, and
the reference check below.

Why this split: Wave 1 agents touch separate files, and Wave 2 builds on the
shell, catalog and trims instead of re-deriving them. Two agents per wave keeps
merges small. Shell is the critical path.

## Stage 1 components

Built unwired in the worktree `.claude/worktrees/agent-a1d9d499529da013b`
(branch `worktree-agent-a1d9d499529da013b`, uncommitted). `npx vitest run
src/nav` passes (6 tests) and `npm run typecheck` is clean. 544 lines.

| File | Provides |
| --- | --- |
| `src/nav/navStore.ts` | `NavStore`: `selectTab`, `push`, `back`, `popTo(tab, depth)`, `reset`, `navigate(tab, pages)`, `current(tab)`; `tabOpensTo` accepts a value or a getter (reads the live setting). Notifies only on change. `NavTab` includes `library`. |
| `src/nav/NavContext.tsx` | `NavProvider`, `useNavStore`, `useNav`, `useNavPage(tab)` → `{stack, page, atHub}` |
| `src/nav/NavBar.tsx` | Back (ghost `Button`, hidden at the hub, "Back to {page}") and a breadcrumb (`<nav aria-label="Breadcrumb">`, clickable earlier crumbs, `aria-current`); `NAV_TAB_LABELS` |
| `src/nav/Hub.tsx` + `nav.css` | `Hub`, `HubContinue`, `HubSection`, `HubCard` (generalised `games-tile` look, responsive grid, taller on touch) |

Not built (shared files Wave 0 owns): the `back` shortcut and a `chevron-left`
icon. The builder suggested Backspace or Alt+← instead of Esc for Back,
because Esc is already "Close panel". The plan keeps ⌘[ always and Esc behind
`nav.escGoesBack`, firing only when no overlay or editor claims it.

## Reference check

Compared Yousician, Melodics, Simply Piano/Sing, Tenuto/musictheory.net and
Functional Ear Trainer (2026-12-07, before building).

| App | Structure | Lesson |
| --- | --- | --- |
| Yousician | Moved to a Home of shortcuts in 2024; Path / Songs / Workouts | Hub-first is the current norm; reviewers found the home overwhelming |
| Melodics | Home + Guided path + Explore list | A lesson is reachable from several places |
| Simply Piano/Sing | Courses / Songs; songs unlocked after basics | Content locked inside one mode frustrates users |
| Tenuto / musictheory.net | Lessons and exercises in separate apps | Silos split the user's material |
| Functional Ear Trainer | One linear list; options behind "advanced mode" | Simple wins; hidden options get missed |

| Known problem | Status |
| --- | --- |
| Overwhelming home | Handled: ≤6 cards per hub, Continue on top |
| Confusing overlap between similar modes (Missions/Workouts) | PENDING: entry-point duplication was reduced, but the growing Practice area still needs the [consolidation audit](../product-backlog/README.md#practice-tool-consolidation-audit) |
| Songs locked to one mode | Handled: "Use it in…" + "Pick from Library" |
| Separate silos for lessons and exercises | Handled: one catalog |
| Search harder to reach after redesigns | Handled for tools and settings by global ⌘K; Library has its own search and Recent; Favorites and the broader cross-cutting sources remain PENDING |
| Navigation becoming a maze as features grow | Handled: depth cap of 3 below the hub, breadcrumb |
| Losing your place | Handled: resume + Continue card |

Sources: support.yousician.com (main tabs), yousician.com/blog (update 4.14),
americansongwriter.com (Yousician and Simply Sing reviews), melodics.com
(lessons, progress), musicradar.com (Simply Piano review), App Store pages for
Sing Sharp, Tenuto and Ultimate Guitar, musictheory.net/faq.

After-build check (2026-12-07, native dev launch, then installed release
`3d22f5c`):

- **Checked with the native engine:** the grouped tabs; the Practice hub
  (6 cards, with reference count, scale count, piece count and saved range);
  Practice › Theory with Back and breadcrumb; the Games hub; the Library hub
  (Recent, Sheet music, Songs, Scales); Library › item › "Use it in" › Pitch
  Glider loading the course (Ode to Joy, 30 notes); Produce.
- **Fixed after the launch:** Produce's input-off panel carried a second
  Start input button, and the strip had its own Start button too, so the top
  bar is now the only place. Disabled uses no longer show "PENDING" text.
  Games skill sections now share a row.
- **Not exercised:** microphone capture, MIDI follow, real-voice scoring,
  VoiceOver and the light theme. The app was quit after the check.
- **Still to confirm:** restoring a project shows the toast "Start input to
  load its loops". It is informational, not a gate.
