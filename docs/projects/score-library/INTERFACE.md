# Score library and score following: engine interface

The frontend implements against this file. Rust: `src-tauri/src/lib.rs`
(commands), `crates/voiceloop-engine/src/score_follow.rs` (session, events),
`crates/voiceloop-score` (types). TypeScript mirror: `src/score/types.ts`.

Conventions (same as the rest of the engine):

- JSON is camelCase.
- Tauri arguments are camelCase (`workId`).
- `T | null` means the field is always present.
- Errors reject the `invoke` promise with `{ kind, message? }`.
- Events arrive on `engine://event` as `{ type, payload }`.

## Commands

The library commands work without audio. The library lives in
`<app data dir>/library`.

| Command | Arguments | Returns |
| --- | --- | --- |
| `library_list` | `{ query?: string \| null }` (searches title, composer, arranger, tags, notes, part names) | `WorkSummary[]`, newest first |
| `library_get` | `{ workId }` | `Work` |
| `library_import` | `{ paths: string[] }` (from a native dialog) | `ImportReport[]`, one per file, in order |
| `library_add_asset` | `{ workId, path }` | `ImportReport` (a convertible file also adds an arrangement) |
| `library_update` | `{ workId, patch: WorkPatch }` | `Work` (an empty title is rejected) |
| `library_remove` | `{ workId }` | `null`. The work moves to `library/trash/` |
| `library_score` | `{ workId, arrangementId }` | `Score` |
| `library_sessions` | `{ workId }` | `SessionSummary[]`, newest first |
| `library_session` | `{ workId, sessionId }` | `SessionRecord` |
| `library_delete_session` | `{ workId, sessionId }` | `null` |
| `score_expected` | `{ workId, arrangementId, selection: PartSelection, range?: [first, last] \| null }` | `ExpectedSequence`. Pure; used to map marks and outcomes onto note ids |
| `score_start` | `{ spec: SessionSpec, listen: "microphone" \| "midi", mic?: MicTrackerConfig }` | `ScoreStatus`. Replaces a running session. The score is loaded by the shell |
| `score_stop` | `{ save?: boolean }` (default true) | `SessionRecord`. Saved in the work's history unless `save` is false or nothing was played |
| `score_cancel` | none | `ScoreStatus` (inactive) |
| `score_reposition` | `{ measure?: number }` or `{ event?: number }` | `ScoreStatus`. Starts a new pass there |
| `score_status` | none | `ScoreStatus` |

Notes:

- **Microphone sessions** need audio running with analysis enabled. While a
  session is active, the engine holds the mic open (`InputReason::Practice`).
  `ScoreStatus.hearing` turns true when pitch frames start feeding the
  follower; a `scoreSession` event announces it.
- **MIDI sessions** listen to every open MIDI input (open ports in Settings).
- **`SessionSpec.follow`:** omitted fields take the engine defaults
  (`FollowConfig`, see SETTINGS_INDEX "Sheet music").
- **Ranges** are written measure indices (0-based, inclusive). A repeated
  section inside the range is practised once.

## Events

| `type` | `payload` | When |
| --- | --- | --- |
| `scoreSession` | `ScoreStatus` | start, stop, cancel, microphone attached or detached |
| `scoreFollow` | `ScoreFollowEvent` (`FollowUpdate` + `workId`) | after every performed onset, and on reposition |

```json
{ "type": "scoreSession", "payload": {
  "active": true, "workId": "wmh3k2a01", "arrangementId": "rmh3k2a03",
  "listen": "microphone", "mode": "follow", "events": 14, "cursor": 0, "pass": 0, "hearing": true } }
```

```json
{ "type": "scoreFollow", "payload": {
  "workId": "wmh3k2a01",
  "cursor": 3, "current": 2, "confidence": 0.93, "tempoRatio": 1.04, "pass": 0,
  "played": { "index": 2, "ids": [3], "time": 1.21, "pitches": [63], "midi": 63.1, "duration": null,
              "velocity": null, "confidence": 1.0, "source": "microphone", "live": "wrong", "expected": 2, "pass": 0 },
  "marks": [[2, "wrong"]],
  "jumped": false, "passComplete": false, "wrongTries": 0, "revised": null } }
```

Reading a `scoreFollow`:

- `cursor` is the next expected event (`== events` at the end).
- `marks` are changes only: `pending | correct | wrong | skipped`.
- `revised` corrects the previous `played` note when later notes show it was
  explained differently.
- `jumped` means a restart or a jump, not a step forward.
- `passComplete` means the selection reached its end (with `loopEnabled`, the
  next onset starts pass + 1).
- All marks are provisional. The final results are in `SessionRecord.evaluation`.

## Types

All of them are in `src/score/types.ts`:

| Area | Types |
| --- | --- |
| Score model | `Score`, `MeasureInfo`, `Part`, `PartMeasure`, `ScoreEvent`, `ScoreNote`, `Pitch`, `Unsupported` |
| Timeline | `PartSelection`, `ExpectedEvent`, `ExpectedSequence`, `MeasureOccurrence` |
| Following | `FollowConfig`, `FollowUpdate`, `PerformedNote`, `PassStart` |
| Evaluation and sessions | `Evaluation`, `PassResult`, `EventOutcome`, `Summary`, `MeasureResult`, `SessionSpec`, `SessionRecord`, `SessionSummary` |
| Library | `Work`, `WorkSummary`, `WorkPatch`, `Asset`, `Arrangement`, `PartSummary`, `ImportReport`, `ImportIssue` |
| Engine | `ScoreStatus` |

`ImportReport.status`:

| Value | Meaning |
| --- | --- |
| `imported` | A playable score was made |
| `storedOnly` | PDF, image, audio or MIDI kept as an asset; `warnings[0].code` is `storedOnly` |
| `failed` | `error` says why in plain words; nothing is left behind |

## Errors

| Kind | When |
| --- | --- |
| `invalid` | Unknown work, arrangement or session (`not found: …`); bad id; empty title; no session running; a measure with nothing to play; a bad range; nothing to play in the selection |
| `io` | The library folder could not be opened, or a file read or write failed |
| `backend` | Internal (a poisoned lock, an unexpected response) |
| `engineStopped` | The engine control thread has exited |
