# Project documents

Each project or feature area has a folder here, grouped below by product area.
Status lines were checked against `src/`, `crates/` and `apps/` on 2026-12-09.
"Built" means the code exists and passes automated tests; hardware, real-voice
and device checks are named separately because most are still open.

- **Open work:** [PENDING.md](PENDING.md) indexes every open PENDING item, with
  links back to the section that owns it.
- **Product direction and end-to-end matrix:** [ROADMAP.md](../ROADMAP.md)
  (its matrix is dated 2026-11-19; the status lines below are newer).
- **Finished or superseded work:** [archive/](archive/README.md).

## Projects by product area

### Engine and audio

| Project | Scope | Status |
| --- | --- | --- |
| [looper-01](looper-01/README.md) | Native multitrack looper; [loop editing](looper-01/LOOP_EDITING.md) and [per-track loops](looper-01/PER_TRACK_LOOPS.md) | Built and tested; the manual hardware checklist and layer-memory sizing are open |
| [hardware-io](hardware-io/README.md) | Devices, routing, monitoring, MIDI input, drift bridge, latency calibration, mic only when needed | Built and reachable in the UI; partly run on built-in Mac devices. H4n, cable loopback and physical MIDI keyboard deferred until the hardware is available |
| [effects](effects/README.md) | Track effect chains ("filters"), presets, freeze, offline noise reduction; [filter guide](effects/FILTER_GUIDE.md) | Built (engine, UI, noise reduction); listening checks, stereo and in-app help are open |
| [study](study/README.md) | Interactive harmony, MIDI, theory search, collections and piano phrases | Implemented, device checks pending |
| [polyphonic-analysis](polyphonic-analysis/README.md) | Chord and multi-note recognition from audio | Live chord readout built (PLAY and Practice) and used by score following; offline chord timelines and instrument separation not started |
| [audio/SOUND_DROPOUTS.md](audio/SOUND_DROPOUTS.md) | Debug notes for "the speakers go out" | Investigation open, waiting on the user |

### Practice: Sing, Play, Read

In the app this is one Practice tab (tools and games together) with Sing / Play / Read views and
a gallery per view, driven by one catalog table
([navigation](navigation/README.md#practice-sing--play--read-requests-20-2026-12-09), REQUESTS #20).
What each practice activity is for, and which ones overlap, is settled in
[practice-lab/CONSOLIDATION.md](practice-lab/CONSOLIDATION.md). Ownership:

| Project | Owns | Status |
| --- | --- | --- |
| [practice-lab](practice-lab/README.md) | Sing it back (reference, attempt, scoring, history), Scales, Voice check, Tuner & pitch; [interface](practice-lab/INTERFACE.md), [next ideas](practice-lab/NEXT.md) | Built and automated-tested; real-voice and timing checks open. Guide-tone synth and latency override not built |
| [learn-songs](learn-songs/README.md) | Play along: Falling notes: MIDI import, MIDI output, sections, Wait / Play along, tempo ladder, feedback; [feedback research](learn-songs/FEEDBACK_RESEARCH.md) | Built 2026-12-20; keyboard hardware checks open |
| [score-library](score-library/README.md) | Sheet music: canonical score model, MusicXML import, music library, score following and evaluation | Built; native smoke test passed with a synthesized phrase. Human voice, instrument and MIDI-keyboard checks open; more practice modes planned |
| [voice-progress](voice-progress/README.md) | Range history, head/chest register, local profiles, milestones | Proposed; not started |

### Games (listed under Practice in the app)

| Project | Owns | Status |
| --- | --- | --- |
| [games](games/README.md) | Pitch Glider, Pitch Catcher, the reading games (Rapid Fire, Wave, Note Defence), and the GROOVE rhythm family ([groove.md](games/groove.md): Echo, Beat Practice, Beat Lab, Pulse Gap, Rhythm Assessment); [percussion follow-ups](games/PERCUSSION_FOLLOWUPS.md) | Built; latency, threshold and difficulty tuning on real hardware open |

### Theory and Library

| Project | Owns | Status |
| --- | --- | --- |
| [music-theory](music-theory/README.md) | Theory page: topics, chord translation, spelling, panels, explanations, glossary and lessons; [chord catalog](music-theory/CHORD_CATALOG.md), [research and roadmap](music-theory/LAB_RESEARCH.md) | Built through 2026-12-08; playback timeline, note-reading pools and further curriculum open |
| [lead-sheets](lead-sheets/README.md) | Chord symbols in scores, harmony display, lead-sheet practice, accompaniment | Partly built: MusicXML chord symbols are parsed and Theory practises them. Rendering and practice modes not built |
| [music-acquisition](music-acquisition/README.md) | Growing the library from free sources; [free sources](music-acquisition/FREE_SOURCES.md) | `npm run lieder` (OpenScore Lieder search and fetch) built; the `music` CLI and acquisition queue are planned |

The Library tab itself (browse, Recent, "Use it in…") is owned by
[navigation](navigation/README.md); its score storage by [score-library](score-library/README.md).

### Produce and Studio

| Project | Owns | Status |
| --- | --- | --- |
| [produce](produce/README.md) | PRODUCE: arrangement timeline, regions, mixer, bounce; [references](produce/REFERENCES.md) | Engine and UI built and connected; hardware playback, meters, MIDI regions, warp and automation open |
| [visualization](visualization/README.md) | Loop-circle rings, playhead and ticks, note colors, pitch-reactive theme | Built, not hardware-verified; a few design questions open |
| [track-system](track-system/README.md) | Unified track model, tool modes, templates, presets, voice instruments | Direction and architecture proposal; not started |
| [sound-library](sound-library/README.md) | Sound library, sampler, kits, articulation ("Linger") | Direction and architecture proposal; only the preview piano is sampled today |

### Platform

| Project | Owns | Status |
| --- | --- | --- |
| [settings](settings/README.md) | Settings registry, settings UI, [settings index](settings/SETTINGS_INDEX.md) | Registry and UI built (basic sheet, tabbed Advanced, per-page options, global search); shared schema and override model open |
| [navigation](navigation/README.md) | Tabs, hubs, Back stacks, Library tab, the Practice catalog and Sing / Play / Read galleries, UI cohesion ([COHESION.md](navigation/COHESION.md)) | Built 2026-12-07; Practice + Games merged and catalog/settings ⌘K search built 2026-12-09; favorites and "Use it in › Play" open |
| [persistence](persistence/README.md) | Project packages, recovery, WAV/MIDI/REAPER interchange | Built and connected to the UI; real save/recovery and DAW checks open; saved-work deletion contract open |
| [quality](quality/README.md) | CI, realtime/hardware/persistence reviews, timing test plan, [reference-check process](quality/REFERENCE_AUDIT.md) | Reviews and plans written; the audit of existing tools is planned |
| [frontend](frontend/README.md) | First UI build rounds, state model, design tokens; [interaction design](frontend/INTERACTION_DESIGN.md) | Mostly historical; INTERACTION_DESIGN.md is still the live interaction guide |
| [product-backlog](product-backlog/README.md) | Cross-cutting requests: issue inbox, search, theme coverage, deleting saved work; [2026-12-09 requests](product-backlog/REQUESTS_2026-12-09.md) | Mostly open; the practice consolidation audit is delivered |

### Mobile

| Project | Owns | Status |
| --- | --- | --- |
| [song-builder](song-builder/README.md) | VoiceLoop Pocket Song Builder: voice drums, kits, parts, editor | Built as a SwiftUI app over the Rust engine ([SWIFT_APP.md](ios/SWIFT_APP.md)); tested on an iPhone 2026-11-19. Real-voice tuning and lifecycle fixes open |
| [ios](ios/README.md) | iOS/iPadOS platform research, [focused mobile products](ios/PRODUCT_APPS.md), [touch guidance](ios/TOUCH_UI.md) | Tauri-on-iOS proven only at compile level; device run blocked. Product definitions written |

### Archive

| Project | What it records |
| --- | --- |
| [archive/scaffold-01](archive/scaffold-01/README.md) | First native foundation and reference library (complete) |
| [archive/backend-dsp](archive/backend-dsp/README.md) | Analysis crate and live analysis thread (merged) |
| [archive/workstation-buildout](archive/workstation-buildout/PROGRESS.md) | Nov 2026 build-out log, product direction, integration audit (merged 2026-12-05) |

## Adding a project

```
docs/projects/<project-name>/
  README.md       goal, scope, a dated status line
  decisions.md    decisions made and why (optional)
  notes.md        working notes (optional)
```

Use lowercase-kebab-case folder names. Add a row to the right area above,
record open questions as `PENDING` in the project's own `## PENDING` section,
and add them to [PENDING.md](PENDING.md). When a project is finished and
nothing links to it from code, move it to `archive/` and fix the links.
