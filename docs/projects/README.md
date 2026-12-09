# Project documents

Each project we build out gets its own folder here:

```
docs/projects/<project-name>/
  README.md       overview: goal, scope, status
  decisions.md    decisions made and why (optional)
  notes.md        working notes, open questions marked PENDING (optional)
```

Use lowercase-kebab-case folder names (for example `audio-player/`).

## Projects

| Project | Status |
| --- | --- |
| [scaffold-01](scaffold-01/README.md): native foundation and reference library | Historical milestone complete; macOS build subsequently verified |
| [looper-01](looper-01/README.md): Milestone 1A native looper engine | Implemented and automated-tested; current hardware checklist remains incomplete |
| [backend-dsp](backend-dsp/README.md): looper repairs, pitch/rhythm analysis crate, live analysis thread | Merged into `main`; tuner/pitch UI wired; real-voice validation pending |
| [frontend](frontend/README.md): Studio, Practice, project flows, tuner, pitch visualisation, settings, and interaction direction | Current vertical workflows implemented; native audio and hardware verification incomplete |
| [practice-lab](practice-lab/README.md): reference/attempt capture and scoring | Rust service, Tauri contract, React workflow and simulator tests implemented; real voice/timing pending |
| [persistence](persistence/README.md): projects, recovery, WAV/MIDI/DAW interchange | Rust service, Tauri commands, native dialogs and React workflow implemented; real save/recovery/DAW validation pending |
| [hardware-io](hardware-io/README.md): devices, routing, monitoring, MIDI, calibration | UI wired; built-in-device testing partial; H4n/cable loopback/physical keyboard deferred until hardware is available |
| [ios](ios/README.md): iPhone/iPad feasibility, touch guidance and [focused mobile products](ios/PRODUCT_APPS.md) | Compile-level investigation and product definition complete; Xcode/device proof blocked |
| [workstation-buildout](workstation-buildout/PROGRESS.md): cross-project integration and handoff | Merged into `main` 2026-12-05; kept as the historical progress log |
| [effects](effects/README.md): track effects ("filters") and noise reduction | Engine and UI slices built; noise reduction in progress |
| [produce](produce/README.md): PRODUCE, the DAW workspace | Plan and UI scaffold against the mock engine; Rust side and native launch pending |
| [quality](quality/README.md): CI, realtime/hardware/persistence reviews, [reference audit](quality/REFERENCE_AUDIT.md) | Reviews and test plans written; reference audit planned |
| [settings](settings/README.md): settings registry and [settings index](settings/SETTINGS_INDEX.md) | Typed registry and settings UI implemented; override model and hardware verification incomplete |
| [song-builder](song-builder/README.md): Pocket Song Builder: voice drums (beatboxing), Tightness, kits, starter beats, FX presets ([SwiftUI app](ios/SWIFT_APP.md)) | Engine and SwiftUI app built 2026-11-19; real-voice and device testing pending |
| [track-system](track-system/README.md): unified tracks, tool modes, templates, presets, and voice instruments | Product direction and architecture proposal; MIDI/voice track slices not started |
| [sound-library](sound-library/README.md): recorded/imported sounds, instruments, kits, sampler articulation, and Ring/Linger controls | Product direction and architecture proposal; preview piano is the only current sampled instrument |
| [visualization](visualization/README.md): loop-circle histogram/ticks, note colors, pitch-reactive theme | Proposed 2026-11-17; not started |
| [games](games/README.md): pitch/ear games and GROOVE percussion practice | Pitch Glider/Catcher, GROOVE Echo, mnemonic Beat Practice, Beat Lab, Pulse Gap, rhythm Library and assessment built; hardware tuning pending |
| [voice-progress](voice-progress/README.md): range training (head/chest), local profiles, milestones | Proposed 2026-11-17 |
| [polyphonic-analysis](polyphonic-analysis/README.md): chords, multi-note detection, instrument separation | Proposed 2026-11-17; research notes only |
| [score-library](score-library/README.md): canonical score model, MusicXML import, music library, score following, practice sessions | Rust crate, engine session and Tauri commands built and automated-tested (2026-12-03); React workspace in progress; native and real-voice verification pending |
| [music-acquisition](music-acquisition/README.md): source directory, acquisition queue, manifest import, CLI | Planned (docs and `data/music-sources.json` only) |
| [lead-sheets](lead-sheets/README.md): chord-symbol model, harmony UI, lead-sheet practice modes, accompaniment | Planned |
| [navigation](navigation/README.md): tab hubs, per-tab Back/breadcrumb stacks, Library tab, duplication trims | Built 2026-12-07 (hubs, Back, Library tab, cohesion pass); native/hardware checks in progress |
| [product-backlog](product-backlog/README.md): in-app bug/feature inbox, settings/global search, theme coverage, saved-work deletion, practice-tool consolidation | PENDING — documented from user feedback 2026-12-08 |
| [music-theory](music-theory/README.md): staff/keyboard theory exercises, inversions, synchronized examples, lessons, curriculum filters and enharmonic spelling | PENDING product expansion documented 2026-12-08 |

Individual project files preserve detailed historical checkpoints. Use
[ROADMAP.md](../ROADMAP.md) and the
[current integration audit](workstation-buildout/UNWIRED_FEATURES.md) for the
current cross-project status.
