//! Live score following on the control thread.
//!
//! ```text
//!  analysis thread ──AnalysisOutput (pitch, onset, gap)──▶ MicNoteTracker ─┐
//!  MIDI ports ──MidiEvent (note on/off, sustain)──────────▶ MidiNoteAdapter ┴▶ PracticeSession ─▶ EngineEvent::ScoreFollow
//! ```
//!
//! The musical logic (score model, following, evaluation) is in
//! `voiceloop-score`; this module only routes engine input into it and its
//! updates out as events. Nothing here runs in an audio callback. Raw audio
//! never leaves the engine: events carry note-level summaries only.
//!
//! Microphone onsets are timed on the input clock (frame / sample rate);
//! MIDI notes on the engine host clock. A session listens to one source, so
//! the two clocks are never compared.

use serde::{Deserialize, Serialize};
use voiceloop_analysis::NoteConfig;
use voiceloop_score::follow::{ChordRule, FollowMode, FollowUpdate};
use voiceloop_score::library::now_ms;
use voiceloop_score::perf::{MicNoteTracker, MicTrackerConfig, MidiNoteAdapter, PerformanceEvent};
use voiceloop_score::session::{PracticeSession, SessionRecord, SessionSpec};
use voiceloop_score::Score;

use crate::analysis::AnalysisOutput;
use crate::error::EngineError;
use crate::midi_in::{MidiEvent, MidiMessage};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ListenSource {
    Microphone,
    Midi,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScoreStart {
    pub score: Score,
    pub spec: SessionSpec,
    pub listen: ListenSource,
    #[serde(default)]
    pub mic: MicTrackerConfig,
}

#[derive(Debug, Clone)]
pub enum ScoreRequest {
    Start(Box<ScoreStart>),
    /// End the session; the evaluated record gets this id.
    Stop { id: String },
    Cancel,
    /// Continue from a written measure (its first event in the session).
    RepositionMeasure(u32),
    /// Continue from an expected event index.
    RepositionEvent(u32),
    /// UI hotkey learning: consume the next MIDI note-on before it reaches the follower.
    CaptureNextMidi(bool),
    Status,
}

#[derive(Debug, Clone)]
pub enum ScoreResponse {
    Status(ScoreStatus),
    Finished(Box<SessionRecord>),
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScoreStatus {
    pub active: bool,
    pub work_id: Option<String>,
    pub arrangement_id: Option<String>,
    pub listen: Option<ListenSource>,
    pub mode: Option<FollowMode>,
    /// Expected events in the session.
    pub events: u32,
    pub cursor: u32,
    pub pass: u32,
    /// Microphone sessions: pitch analysis is running and feeding the follower.
    pub hearing: bool,
}

/// `scoreFollow` event: one follower update.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScoreFollowEvent {
    pub work_id: String,
    #[serde(flatten)]
    pub update: FollowUpdate,
}

struct Live {
    session: PracticeSession,
    listen: ListenSource,
    mic_config: MicTrackerConfig,
    mic: Option<MicNoteTracker>,
    mic_chords: Option<MicChordTracker>,
    midi: MidiNoteAdapter,
    pass: u32,
}

#[derive(Debug)]
struct PendingChord {
    onset_frame: u64,
    target_pitch_classes: Vec<u8>,
    baseline: Vec<(u8, f32)>,
    pitch_classes: Vec<u8>,
    pitches: Vec<i32>,
    confirmations: u32,
}

/// A fresh energy onset arms one acoustic chord decision. Per-hop spectrum
/// observations then have to settle and agree before one set-valued
/// performance event is emitted. A held/resonating chord without a new onset
/// can never advance the score.
#[derive(Debug)]
struct MicChordTracker {
    sample_rate: u32,
    pending: Option<PendingChord>,
    latest: Vec<(u8, f32)>,
    next_id: u64,
}

impl MicChordTracker {
    fn new(sample_rate: u32) -> Self {
        Self { sample_rate: sample_rate.max(1), pending: None, latest: Vec::new(), next_id: 1 << 48 }
    }

    fn arm(&mut self, onset_frame: u64, target_pitch_classes: Vec<u8>) {
        self.pending = Some(PendingChord {
            onset_frame,
            target_pitch_classes,
            baseline: self.latest.clone(),
            pitch_classes: Vec::new(),
            pitches: Vec::new(),
            confirmations: 0,
        });
    }

    fn clear(&mut self) {
        self.pending = None;
        self.latest.clear();
    }

    fn observe(&mut self, event: &crate::analysis::ChordEvent, config: MicTrackerConfig) -> Option<PerformanceEvent> {
        let snapshot: Vec<(u8, f32)> = event.notes.iter().map(|n| (n.pitch_class, n.strength)).collect();
        self.latest = snapshot;
        let pending = self.pending.as_mut()?;
        let age_ms = event.frame.saturating_sub(pending.onset_frame) as f64 * 1_000.0 / self.sample_rate as f64;
        if age_ms > config.chord_max_age_ms.max(config.chord_settle_ms) as f64 {
            self.pending = None;
            return None;
        }
        if age_ms < config.chord_settle_ms.max(0.0) as f64 {
            return None;
        }
        let mut detected: Vec<(u8, i32, f32, f32)> = event
            .notes
            .iter()
            .filter(|n| n.salience >= config.chord_min_salience.clamp(0.0, 1.0))
            .map(|n| (n.pitch_class, n.midi, n.salience, n.strength))
            .collect();
        detected.sort_unstable_by_key(|n| (n.0, n.1));
        detected.dedup_by_key(|n| n.0);
        if detected.is_empty() {
            pending.pitch_classes.clear();
            pending.pitches.clear();
            pending.confirmations = 0;
            return None;
        }
        let pcs: Vec<u8> = detected.iter().map(|n| n.0).collect();
        if pcs == pending.pitch_classes {
            pending.confirmations = pending.confirmations.saturating_add(1);
        } else {
            pending.pitch_classes = pcs;
            pending.pitches = detected.iter().map(|n| n.1).collect();
            pending.confirmations = 1;
        }
        if pending.confirmations < config.chord_confirm_frames.max(1) {
            return None;
        }
        let time = pending.onset_frame as f64 / self.sample_rate as f64;
        let attack_ratio = config.chord_attack_ratio.max(1.0);
        let is_fresh = |pc: u8, strength: f32| {
            pending
                .baseline
                .iter()
                .find(|(old_pc, _)| *old_pc == pc)
                .is_none_or(|(_, old)| strength >= old * attack_ratio)
        };
        let fresh_targets = pending
            .target_pitch_classes
            .iter()
            .filter(|&&pc| detected.iter().any(|n| n.0 == pc && is_fresh(n.0, n.3)))
            .count();
        let fresh_fraction = fresh_targets as f32 / pending.target_pitch_classes.len().max(1) as f32;
        let pitches = if fresh_fraction + f32::EPSILON >= config.chord_min_fresh_fraction.clamp(0.0, 1.0) {
            pending.pitches.clone()
        } else {
            detected.iter().filter(|n| is_fresh(n.0, n.3)).map(|n| n.1).collect()
        };
        let weakest = detected.iter().map(|n| n.2).fold(1.0f32, f32::min);
        let confidence = (weakest / config.chord_min_salience.max(0.01)).clamp(0.0, 1.0);
        let id = self.next_id;
        self.next_id += 1;
        self.pending = None;
        Some(PerformanceEvent::chord_on(time, id, pitches, confidence))
    }
}

fn polyphonic_target(live: &Live) -> Option<Vec<u8>> {
    if live.listen != ListenSource::Microphone || !live.mic_config.polyphonic_chords {
        return None;
    }
    if matches!(live.session.spec.follow.chord_rule, Some(ChordRule::Any | ChordRule::Top)) {
        return None;
    }
    let expected = live.session.expected.events.get(live.session.cursor())?;
    let mut pcs: Vec<u8> = expected.pitches.iter().map(|p| p.rem_euclid(12) as u8).collect();
    pcs.sort_unstable();
    pcs.dedup();
    (pcs.len() > 1).then_some(pcs)
}

#[derive(Default)]
pub struct ScoreFollowing {
    live: Option<Live>,
    events: Vec<crate::engine::EngineEvent>,
    capture_next_midi: bool,
    captured_midi_note: Option<u8>,
}

impl ScoreFollowing {
    pub fn is_active(&self) -> bool {
        self.live.is_some()
    }

    /// The microphone is needed (an `InputReason::Practice`).
    pub fn wants_mic(&self) -> bool {
        self.live.as_ref().is_some_and(|l| l.listen == ListenSource::Microphone)
    }

    pub fn take_events(&mut self) -> Vec<crate::engine::EngineEvent> {
        std::mem::take(&mut self.events)
    }

    pub fn status(&self) -> ScoreStatus {
        match &self.live {
            None => ScoreStatus {
                active: false,
                work_id: None,
                arrangement_id: None,
                listen: None,
                mode: None,
                events: 0,
                cursor: 0,
                pass: 0,
                hearing: false,
            },
            Some(l) => ScoreStatus {
                active: true,
                work_id: Some(l.session.spec.work_id.clone()),
                arrangement_id: Some(l.session.spec.arrangement_id.clone()),
                listen: Some(l.listen),
                mode: Some(l.session.spec.follow.mode),
                events: l.session.expected.events.len() as u32,
                cursor: l.session.cursor() as u32,
                pass: l.pass,
                hearing: l.listen == ListenSource::Midi || l.mic.is_some(),
            },
        }
    }

    fn emit_status(&mut self) {
        let s = self.status();
        self.events.push(crate::engine::EngineEvent::ScoreSession(s));
    }

    pub fn handle(&mut self, request: ScoreRequest) -> Result<ScoreResponse, EngineError> {
        match request {
            ScoreRequest::Start(start) => {
                self.capture_next_midi = false;
                self.captured_midi_note = None;
                let ScoreStart { score, spec, listen, mic } = *start;
                let session =
                    PracticeSession::new(&score, spec, now_ms()).map_err(|e| EngineError::Invalid(e.to_string()))?;
                self.live = Some(Live {
                    session,
                    listen,
                    mic_config: mic,
                    mic: None,
                    mic_chords: None,
                    midi: MidiNoteAdapter::default(),
                    pass: 0,
                });
                self.emit_status();
                Ok(ScoreResponse::Status(self.status()))
            }
            ScoreRequest::Stop { id } => {
                self.capture_next_midi = false;
                self.captured_midi_note = None;
                let mut live = self.live.take().ok_or_else(|| EngineError::Invalid("no score session is running".into()))?;
                let strict_chord = polyphonic_target(&live).is_some();
                if let Some(mic) = live.mic.as_mut() {
                    mic.flush();
                    for ev in mic.drain() {
                        if !strict_chord {
                            live.session.push(&ev);
                        }
                    }
                }
                let _ = live.session.drain_updates();
                let record = live.session.finish(id, now_ms());
                self.emit_status();
                Ok(ScoreResponse::Finished(Box::new(record)))
            }
            ScoreRequest::Cancel => {
                self.capture_next_midi = false;
                self.captured_midi_note = None;
                self.live = None;
                self.emit_status();
                Ok(ScoreResponse::Status(self.status()))
            }
            ScoreRequest::RepositionMeasure(m) => {
                let live = self.live.as_mut().ok_or_else(|| EngineError::Invalid("no score session is running".into()))?;
                if !live.session.reposition_to_measure(m) {
                    return Err(EngineError::Invalid(format!("measure {m} has nothing to play in this session")));
                }
                if let Some(chords) = live.mic_chords.as_mut() {
                    chords.clear();
                }
                self.flush_updates();
                Ok(ScoreResponse::Status(self.status()))
            }
            ScoreRequest::RepositionEvent(i) => {
                let live = self.live.as_mut().ok_or_else(|| EngineError::Invalid("no score session is running".into()))?;
                live.session.reposition_to_event(i as usize);
                if let Some(chords) = live.mic_chords.as_mut() {
                    chords.clear();
                }
                self.flush_updates();
                Ok(ScoreResponse::Status(self.status()))
            }
            ScoreRequest::CaptureNextMidi(enabled) => {
                self.capture_next_midi = enabled;
                Ok(ScoreResponse::Status(self.status()))
            }
            ScoreRequest::Status => Ok(ScoreResponse::Status(self.status())),
        }
    }

    /// Keep the microphone adapter in step with the analysis thread.
    /// `analysis`: (sample rate, hop frames, note segmentation) while analysis runs.
    pub fn sync_analysis(&mut self, analysis: Option<(u32, usize, NoteConfig)>) {
        let Some(live) = self.live.as_mut() else { return };
        if live.listen != ListenSource::Microphone {
            return;
        }
        match (analysis, live.mic.is_some()) {
            (Some((sr, hop, notes)), false) => {
                let cfg = MicTrackerConfig { notes, ..live.mic_config };
                live.mic = Some(MicNoteTracker::new(cfg, sr, hop));
                live.mic_chords = Some(MicChordTracker::new(sr));
                self.emit_status();
            }
            (None, true) => {
                let strict_chord = polyphonic_target(live).is_some();
                if let Some(mut mic) = live.mic.take() {
                    mic.flush();
                    for ev in mic.drain() {
                        if !strict_chord {
                            live.session.push(&ev);
                        }
                    }
                }
                live.mic_chords = None;
                self.flush_updates();
                self.emit_status();
            }
            _ => {}
        }
    }

    pub fn on_analysis(&mut self, output: &AnalysisOutput) {
        let Some(live) = self.live.as_mut() else { return };
        let chord_target = polyphonic_target(live);
        let strict_chord = chord_target.is_some();
        let Some(mic) = live.mic.as_mut() else { return };
        match output {
            AnalysisOutput::Pitch(frame) => mic.push_pitch(frame),
            AnalysisOutput::Onset(onset) => {
                mic.push_onset(onset);
                if strict_chord {
                    if let Some(chords) = live.mic_chords.as_mut() {
                        chords.arm(onset.frame, chord_target.clone().unwrap_or_default());
                    }
                }
            }
            AnalysisOutput::ChordFrame(frame) => {
                if strict_chord {
                    if let Some(event) = live.mic_chords.as_mut().and_then(|c| c.observe(frame, live.mic_config)) {
                        live.session.push(&event);
                    }
                }
            }
            AnalysisOutput::Gap { .. } => {
                mic.flush();
                if let Some(chords) = live.mic_chords.as_mut() {
                    chords.clear();
                }
            }
            _ => return,
        }
        for ev in mic.drain() {
            if !strict_chord {
                live.session.push(&ev);
            }
        }
        self.flush_updates();
    }

    pub fn on_midi(&mut self, event: &MidiEvent) {
        let Some(live) = self.live.as_mut() else { return };
        if live.listen != ListenSource::Midi {
            return;
        }
        match event.message {
            MidiMessage::NoteOn { note, velocity, .. } if self.capture_next_midi && velocity > 0 => {
                self.capture_next_midi = false;
                self.captured_midi_note = Some(note);
                return;
            }
            MidiMessage::NoteOff { note, .. } | MidiMessage::NoteOn { note, velocity: 0, .. }
                if self.captured_midi_note == Some(note) =>
            {
                self.captured_midi_note = None;
                return;
            }
            _ => {}
        }
        let t = event.host_time_ns as f64 / 1e9;
        let ev = match event.message {
            MidiMessage::NoteOn { note, velocity, .. } => Some(live.midi.note_on(t, note, velocity)),
            MidiMessage::NoteOff { note, .. } => live.midi.note_off(t, note),
            MidiMessage::Sustain { on, .. } => Some(live.midi.pedal(t, on)),
            _ => None,
        };
        if let Some(ev) = ev {
            live.session.push(&ev);
            self.flush_updates();
        }
    }

    /// Close MIDI chords whose gathering window has passed.
    pub fn tick(&mut self, host_now_ns: u64) {
        let Some(live) = self.live.as_mut() else { return };
        if live.listen == ListenSource::Midi {
            live.session.tick(host_now_ns as f64 / 1e9);
            self.flush_updates();
        }
    }

    fn flush_updates(&mut self) {
        let Some(live) = self.live.as_mut() else { return };
        let work_id = live.session.spec.work_id.clone();
        for update in live.session.drain_updates() {
            live.pass = update.pass;
            self.events.push(crate::engine::EngineEvent::ScoreFollow(Box::new(ScoreFollowEvent {
                work_id: work_id.clone(),
                update,
            })));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::analysis::{AnalysisConfig, Analyzer, ChordEvent, ChordNote};
    use crate::engine::EngineEvent;
    use voiceloop_analysis::note::Tuning;
    use voiceloop_analysis::signal::{self, VOICE_PARTIALS};
    use voiceloop_score::musicxml::import_str;
    use voiceloop_score::timeline::PartSelection;

    const MELODY: &str = include_str!("../../voiceloop-score/tests/fixtures/melody.musicxml");
    const PIANO: &str = include_str!("../../voiceloop-score/tests/fixtures/piano.musicxml");
    const SR: u32 = 48_000;

    fn start(listen: ListenSource) -> ScoreFollowing {
        let mut s = ScoreFollowing::default();
        let score = import_str(MELODY).unwrap().score;
        let spec = SessionSpec {
            work_id: "w1".into(),
            arrangement_id: "r1".into(),
            selection: PartSelection { part_id: "P1".into(), ..Default::default() },
            ..Default::default()
        };
        s.handle(ScoreRequest::Start(Box::new(ScoreStart { score, spec, listen, mic: MicTrackerConfig::default() }))).unwrap();
        s
    }

    fn chord_frame(frame: u64, notes: &[i32]) -> AnalysisOutput {
        chord_frame_strength(frame, &notes.iter().map(|&n| (n, 0.5)).collect::<Vec<_>>())
    }

    fn chord_frame_strength(frame: u64, notes: &[(i32, f32)]) -> AnalysisOutput {
        AnalysisOutput::ChordFrame(ChordEvent {
            frame,
            chord: None,
            confidence: 0.0,
            alternatives: Vec::new(),
            notes: notes
                .iter()
                .map(|&(midi, strength)| ChordNote {
                    midi,
                    pitch_class: midi.rem_euclid(12) as u8,
                    cents: 0.0,
                    salience: 1.0,
                    strength,
                })
                .collect(),
        })
    }

    fn start_piano_wait() -> ScoreFollowing {
        let mut s = ScoreFollowing::default();
        let score = import_str(PIANO).unwrap().score;
        let spec = SessionSpec {
            work_id: "piano".into(),
            arrangement_id: "r1".into(),
            selection: PartSelection { part_id: "P1".into(), ..Default::default() },
            follow: voiceloop_score::follow::FollowConfig { mode: FollowMode::Wait, ..Default::default() },
            ..Default::default()
        };
        s.handle(ScoreRequest::Start(Box::new(ScoreStart {
            score,
            spec,
            listen: ListenSource::Microphone,
            mic: MicTrackerConfig::default(),
        })))
        .unwrap();
        let config = AnalysisConfig::default();
        let hop = (config.tracker.hop_seconds * SR as f32).round() as usize;
        s.sync_analysis(Some((SR, hop, config.notes)));
        s.handle(ScoreRequest::RepositionEvent(1)).unwrap();
        s
    }

    #[test]
    fn microphone_session_through_the_engine_analyzer() {
        let mut s = start(ListenSource::Microphone);
        assert!(s.wants_mic());
        assert!(!s.status().hearing);
        let config = AnalysisConfig::default();
        let hop = (config.tracker.hop_seconds * SR as f32).round() as usize;
        s.sync_analysis(Some((SR, hop, config.notes)));
        assert!(s.status().hearing);
        let mut analyzer = Analyzer::new(&config, SR).unwrap();
        let pitches = [60, 62, 64, 65, 67, 67, 69, 64, 65, 67, 65, 64, 62, 60];
        let beats = [1, 1, 1, 1, 1, 1, 2, 1, 1, 3, 1, 1, 1, 4];
        let mut audio = signal::silence(SR as usize / 5);
        for (&p, &b) in pitches.iter().zip(beats.iter()) {
            let len = (0.3 * SR as f64) as usize * b;
            let hz = Tuning::default().midi_to_hz(p as f32) as f64;
            audio.extend(signal::shape(signal::harmonic(hz, SR, len - 2_400, &VOICE_PARTIALS), 480, 480));
            audio.extend(signal::silence(2_400));
        }
        for chunk in audio.chunks(512) {
            analyzer.process(chunk, |o| s.on_analysis(&o));
        }
        let events = s.take_events();
        let follows: Vec<&ScoreFollowEvent> = events
            .iter()
            .filter_map(|e| if let EngineEvent::ScoreFollow(f) = e { Some(&**f) } else { None })
            .collect();
        assert_eq!(follows.last().unwrap().update.cursor, 14);
        assert!(follows.iter().all(|f| f.work_id == "w1"));
        // Serialized shape for the frontend.
        let json = serde_json::to_value(EngineEvent::ScoreFollow(Box::new(follows[0].clone()))).unwrap();
        assert_eq!(json["type"], "scoreFollow");
        assert_eq!(json["payload"]["workId"], "w1");
        assert_eq!(json["payload"]["cursor"], 1);
        assert_eq!(json["payload"]["played"]["live"], "correct");
        let ScoreResponse::Finished(rec) = s.handle(ScoreRequest::Stop { id: "s1".into() }).unwrap() else { panic!() };
        assert_eq!(rec.evaluation.summary.correct, 14);
        assert!(!s.is_active());
    }

    #[test]
    fn midi_session_and_reposition() {
        let mut s = start(ListenSource::Midi);
        assert!(!s.wants_mic());
        let ev = |ns: u64, message: MidiMessage| MidiEvent {
            port_id: "k".into(),
            message,
            host_time_ns: ns,
            output_frame: None,
            transport_frame: None,
            input_frame: None,
        };
        let _ = s.take_events();
        s.handle(ScoreRequest::CaptureNextMidi(true)).unwrap();
        s.on_midi(&ev(100_000_000, MidiMessage::NoteOn { channel: 0, note: 61, velocity: 90 }));
        s.on_midi(&ev(200_000_000, MidiMessage::NoteOff { channel: 0, note: 61, velocity: 0 }));
        s.tick(900_000_000);
        assert_eq!(s.status().cursor, 0);
        assert!(s.take_events().is_empty());
        s.handle(ScoreRequest::RepositionMeasure(2)).unwrap();
        for (k, n) in [64u8, 65, 67].iter().enumerate() {
            let t = 1_000_000_000 + k as u64 * 500_000_000;
            s.on_midi(&ev(t, MidiMessage::NoteOn { channel: 0, note: *n, velocity: 90 }));
            s.on_midi(&ev(t + 400_000_000, MidiMessage::NoteOff { channel: 0, note: *n, velocity: 0 }));
        }
        s.tick(5_000_000_000);
        assert_eq!(s.status().cursor, 10);
        assert!(s.handle(ScoreRequest::RepositionMeasure(99)).is_err());
        s.handle(ScoreRequest::Cancel).unwrap();
        assert!(s.handle(ScoreRequest::Stop { id: "x".into() }).is_err());
    }

    #[test]
    fn microphone_chords_reject_partial_and_ringing_notes_then_accept_full_set() {
        let mut s = start_piano_wait();
        let onset = |frame| AnalysisOutput::Onset(voiceloop_analysis::Onset { frame, level_db: -12.0, rise_db: 15.0 });

        // F and C are already decaying. A new A attack makes the sounding set
        // look exactly right, but only one of three target pitch classes is fresh.
        s.on_analysis(&chord_frame_strength(1_000, &[(53, 0.5), (60, 0.5)]));
        s.on_analysis(&onset(2_000));
        s.on_analysis(&chord_frame_strength(10_192, &[(53, 0.35), (60, 0.35), (69, 0.5)]));
        s.on_analysis(&chord_frame_strength(12_240, &[(53, 0.3), (60, 0.3), (69, 0.5)]));
        assert_eq!(s.status().cursor, 1);

        // One matching tone used to advance this five-note written voicing.
        s.on_analysis(&onset(20_000));
        s.on_analysis(&chord_frame(28_192, &[60]));
        s.on_analysis(&chord_frame(30_240, &[60]));
        assert_eq!(s.status().cursor, 1);

        // The required pitch classes plus a ringing B are still wrong.
        s.on_analysis(&onset(40_000));
        s.on_analysis(&chord_frame(48_192, &[53, 60, 69, 71]));
        s.on_analysis(&chord_frame(50_240, &[53, 60, 69, 71]));
        assert_eq!(s.status().cursor, 1);

        // F-C-A covers the score's F3/C4/A4/C5/F5 pitch classes.
        s.on_analysis(&onset(60_000));
        s.on_analysis(&chord_frame_strength(68_192, &[(53, 0.7), (60, 0.7), (69, 0.7)]));
        s.on_analysis(&chord_frame_strength(70_240, &[(53, 0.7), (60, 0.7), (69, 0.7)]));
        assert_eq!(s.status().cursor, 2);

        // Further steady snapshots cannot score another event without a new onset.
        s.on_analysis(&chord_frame(72_288, &[53, 60, 69]));
        s.on_analysis(&chord_frame(74_336, &[53, 60, 69]));
        assert_eq!(s.status().cursor, 2);
    }
}
