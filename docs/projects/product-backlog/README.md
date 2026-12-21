# Cross-cutting product backlog

Status: **mostly PENDING** — documented from user feedback 2026-12-08. The practice-tool consolidation audit is delivered as [practice-lab/CONSOLIDATION.md](../practice-lab/CONSOLIDATION.md); the inbox has quick capture only (below); search, theme coverage and saved-work deletion are not built. This project
owns product capabilities that span several workspaces and would otherwise be
lost between feature-specific project documents. Nothing below is implemented
unless its owning project says otherwise.

## Request lists

- [2026-12-09 feature requests](REQUESTS_2026-12-09.md): gliding scoring, Scales wait mode, Play along, reading games, widget popovers, Sing/Play/Read merge.

## In-app bug and feature inbox

**Quick capture BUILT (2026-12-09).** ⌘B or the top-bar bug button opens a
note box (`src/feedback/ReportBox.tsx`). Enter sends; the report carries the
tab, page stack and nav params, the open panel, visible headings, the focused
control, the last few pressed control labels, engine mode, input on/off,
project name, selected track (Play), window size and build commit. No audio,
project content or file paths. The desktop app appends one JSON line per
report to `feedback/reports.jsonl` in the repo (git-ignored: the repo is
public) when built from this checkout, else `<app data>/feedback/`
(`voiceloop_engine::feedback`, Tauri `feedback_save`). The browser preview keeps
them in localStorage. Agents read and close them with `npm run reports`
(`--all`, `--json`, `--resolve <id> --note "…"`, `--reopen <id>`). Settings:
`feedback.*` in [SETTINGS_INDEX](../settings/SETTINGS_INDEX.md#bugnote-reports-exists-srcfeedback-see-product-backlog).

Still PENDING from the full inbox below: kind/title/tags, in-app list with
edit/search/delete, screenshots (needs macOS screen-recording permission),
GitHub issue conversion, and the reference check.

Build a local-first place inside VoiceLoop where the user can quickly record a
bug, rough edge, or feature idea without leaving the app. This is an inbox for
the project's owner, not an automatic public issue reporter.

Every entry should keep:

- kind (`bug`, `idea`, or `note`), title, free-form description, status and tags;
- when it was created and the app version/build commit;
- where it was created: workspace, page/tool, and relevant open item (project,
  score, reference, practice mode or game), when available;
- a small, reviewable diagnostic snapshot such as input type and active mode.

The user must be able to edit, search, resolve, reopen, export and delete
entries. Screenshots, logs, settings snapshots and GitHub issue creation are
later opt-in extensions: show exactly what will be attached before anything
leaves the machine, and never capture audio, project content, file paths or
credentials by default.

PENDING decisions:

- whether the quickest capture surface is a top-bar button, command-palette
  action, keyboard shortcut, or all three;
- storage format and whether resolved entries remain searchable;
- optional conversion to a GitHub issue after an explicit preview/confirmation;
- reference check before implementation: compare local feedback/issue inboxes
  in 2–4 creative tools and recurring complaints about privacy and lost context.

## Search

These are related but distinct surfaces.

### Settings search

Search visible settings by label, description, category, common synonym and
stable setting id. A result opens the correct Settings or Advanced tab, scrolls
to the control, and briefly highlights it. Internal settings never appear.
Page Options may link to the full result rather than duplicate it.

The existing `theme.mode` setting remains a basic setting with **System**,
**Dark** and **Light** choices. Searches for “theme”, “appearance”, “dark
mode”, “light mode” and “system theme” should all find it.

### General search / command palette

Provide global search (proposed shortcut: Command-K) across navigation
destinations, tools, Library music/references/scores, recent projects, settings,
and the bug/feature inbox. Results must identify their kind and destination;
choosing one navigates through the existing nav store instead of bypassing page
state. Commands and searchable content may share the palette, but destructive
commands require confirmation and must not rank ahead of ordinary results.

Settings search should be implemented as a reusable provider consumed by the
general palette, not as a second independent index. Search needs keyboard and
screen-reader navigation, useful empty states, and deterministic ranking.

Owners: [Settings](../settings/README.md) and
[Navigation](../navigation/README.md).

## Theme and contrast

Dark/Light/System selection already exists in basic Settings. All workspaces,
dialogs, notation, visualizations and transient states must use theme tokens
and remain readable in both forced themes as well as System. A feature is not
visually verified by checking dark mode alone: its relevant page should be
exercised in Dark and Light, with contrast checked for normal text, disabled
controls, focus, warnings, selected states and music notation. Theme changes
must update already-open views without requiring navigation or restart.

## Delete saved work everywhere

Every workspace that persists user-created state needs an obvious way to
delete it. Before implementation, inventory all persisted entities and expose
consistent terminology, confirmation and recovery behavior.

| Saved entity | Current/future owner | Required deletion behavior |
| --- | --- | --- |
| VoiceLoop project package and recent-project entry | Persistence / Play / Produce | Distinguish “remove from Recents” from deleting the package on disk; prefer Trash for the package and never silently delete an external file |
| Practice reference, attempts and history | Practice Lab | Delete one attempt, one reference with its dependent attempts, or selected/all history; state the cascade before confirmation |
| Imported score and score-practice sessions | Score Library | Delete a session independently; deleting a score must state whether its sessions and locally copied source are also removed |
| Game progress, best scores and course state | Games | Reset one activity/course or all game progress without touching Library content |
| Locally saved issue/feature entries | Product backlog | Delete or bulk-delete resolved entries; export remains separate |
| Recovery/autosave data | Persistence | Keep explicit discard controls and never confuse recovery cleanup with deleting the last good project save |

Deletion must be available from the place the item is managed and, where
appropriate, from a shared Saved Work management view. Use stable entity IDs,
show the exact scope, block deletion while an item is actively recording or
saving, update Recents/search immediately, and prefer undo/Trash when feasible.
“Clear everything” must be separated by category and must never include app
settings, external files, or bundled content unless named explicitly.

Owner: [Persistence](../persistence/README.md), with each feature store owning
its own domain operation.

## Practice-tool consolidation audit

The growing practice area now contains overlapping jobs: Sing it back, Scales,
Theory scale/note exercises, Sheet music following, Pitch Glider, Voice Check,
and Tuner & pitch. The current navigation work reduced duplicate entry points,
but it did not prove that all activities deserve separate tools.

Before adding another practice card, inventory each activity by:

- user goal and promised outcome;
- accepted material (free voice, reference, scale, score or generated prompt);
- input and pacing model (mic/MIDI, free, timed, follow or wait);
- live guidance, end-of-attempt analysis, history and progression;
- unique functionality versus functionality that should be a mode or view of
  another tool.

Then test a smaller information architecture. Likely candidates include one
shared pitch/intonation surface for Voice Check and Tuner, one reusable
listen-and-repeat session model for Sing it back and guided Scales, and shared
scale content between Scales, Theory and Glider. Do not merge tools solely
because they use the same notes: preserve genuinely different jobs, but share
their session engine, content picker and feedback vocabulary.

Deliverables are a keep/merge/rename/remove matrix, proposed Practice hub, data
migration plan for saved history, and real-user walkthrough before deletion or
renaming. Record alternate reasonable structures behind settings only if they
remain genuine long-term behaviors rather than temporary migration paths.

Owners: [Navigation cohesion](../navigation/COHESION.md),
[Practice Lab](../practice-lab/README.md), [Games](../games/README.md), and
[Score Library](../score-library/README.md).

Detailed Theory exercise and teaching requirements live in
[Music Theory](../music-theory/README.md).
