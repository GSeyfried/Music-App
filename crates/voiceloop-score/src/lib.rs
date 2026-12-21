//! VoiceLoop written music: the canonical score model, importers, the music
//! library, normalized performance events, live score following and the
//! evaluation of practice sessions.
//!
//! Pure Rust with no audio I/O, threads or UI, so it is shared by the desktop
//! engine, VoiceLoop Pocket (through the FFI) and tests. Nothing here runs in
//! an audio callback.
//!
//! ```text
//!  MusicXML / .mxl ─▶ musicxml ─▶ Score (model) ─▶ library (works, assets, sessions)
//!                                   │
//!                                   ▼ timeline: repeats → performance order, tempo map
//!                              ExpectedSequence
//!                                   │
//!  mic pitch frames ─▶ perf::MicNoteTracker ─┐
//!  MIDI notes ───────▶ perf::MidiNoteAdapter ├─▶ PerformanceEvent ─▶ follow::ScoreFollower ─▶ FollowUpdate (live)
//!  (future) transcription ───────────────────┘                              │
//!                                                                           ▼ session::PracticeSession::finish
//!                                                                    evaluate (offline re-alignment) ─▶ SessionRecord
//! ```
//!
//! Module map:
//! - [`model`]     canonical score: parts, measures, events, pitches in exact ticks
//! - [`musicxml`]  MusicXML (partwise/timewise) importer
//! - [`mxl`]       compressed MusicXML (zip) reader
//! - [`xml`]       minimal element tree over quick-xml
//! - [`timeline`]  repeat expansion, tempo map, expected event sequence
//! - [`perf`]      normalized performance events; microphone and MIDI adapters
//! - [`follow`]    live score following (free following and wait mode)
//! - [`evaluate`]  final per-note, per-measure and per-pass results
//! - [`session`]   a practice session and its stored record
//! - [`library`]   works on disk: assets, arrangements, history

pub mod evaluate;
pub mod follow;
pub mod library;
pub mod midi_import;
pub mod model;
pub mod musicxml;
pub mod mxl;
pub mod perf;
pub mod session;
pub mod timeline;
pub mod xml;

pub use follow::{ChordRule, FollowConfig, FollowMode, FollowUpdate, LiveClass, LiveMark, ScoreFollower};
pub use library::{ImportReport, ImportStatus, MusicLibrary, SeedReport, Work, WorkPatch, WorkSummary};
pub use model::{Score, Ticks, TICKS_PER_QUARTER};
pub use perf::{InputSource, MicNoteTracker, MicTrackerConfig, MidiNoteAdapter, PerfKind, PerformanceEvent};
pub use session::{PracticeSession, SessionRecord, SessionSpec, SessionSummary};
pub use timeline::{ExpectedEvent, ExpectedSequence, PartSelection};

#[cfg(test)]
mod tests;
