//! Normalized performance events, and the adapters that make them.
//!
//! The score follower never sees audio, MIDI bytes or pitch frames. Every
//! input (microphone, MIDI keyboard, a future polyphonic transcriber, or a
//! test script) is turned into [`PerformanceEvent`]s first.
//!
//! [`MicNoteTracker`] is the microphone adapter. It reuses the analysis
//! crate's [`NoteSegmenter`] (the same note detection Practice Lab scores
//! with) and reports a note when it has *started* and settled, instead of when
//! it ends, so the cursor can move while the note still sounds. A held note
//! is one event, however long; a note re-attacked at the same pitch is split
//! by the onset detector when `split_on_onsets` is on.

use serde::{Deserialize, Serialize};
use voiceloop_analysis::{NoteConfig, NoteSegmenter, Onset, PitchFrame};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum InputSource {
    Microphone,
    Midi,
    /// Tests and generated performances.
    Synthetic,
    /// Reserved: a polyphonic transcriber.
    Transcription,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerformanceEvent {
    /// Seconds on the input's clock (any origin; only differences matter).
    pub time: f64,
    pub source: InputSource,
    #[serde(flatten)]
    pub kind: PerfKind,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum PerfKind {
    /// A note was attacked. `id` pairs it with its `NoteOff`.
    NoteOn {
        id: u64,
        /// Equal-tempered label.
        note: i32,
        /// Measured pitch as fractional MIDI, when the source measures one (microphone).
        midi: Option<f32>,
        /// 0..=1 when the source knows it (MIDI velocity / 127).
        velocity: Option<f32>,
        /// How sure the source is, 0..=1 (MIDI: 1).
        confidence: f32,
    },
    /// One polyphonic acoustic onset, already gathered by a transcriber.
    /// `notes` are representative MIDI pitches; microphone chord scoring
    /// compares their distinct pitch classes rather than exact voicings.
    ChordOn { id: u64, notes: Vec<i32>, confidence: f32 },
    /// The label of a started note was corrected (a scoop settled on another semitone).
    NoteRevised { id: u64, note: i32, midi: Option<f32> },
    /// The note ended.
    NoteOff {
        id: u64,
        note: i32,
        /// Final median pitch, when measured.
        midi: Option<f32>,
        /// Final deviation from `note` in cents, when measured.
        cents: Option<f32>,
        /// Pitch spread inside the note (cents, one sigma), when measured.
        stability_cents: Option<f32>,
    },
    /// Sustain pedal (MIDI CC 64).
    Pedal { down: bool },
}

impl PerformanceEvent {
    pub fn note_on(time: f64, id: u64, note: i32) -> Self {
        Self {
            time,
            source: InputSource::Synthetic,
            kind: PerfKind::NoteOn { id, note, midi: Some(note as f32), velocity: None, confidence: 1.0 },
        }
    }

    pub fn note_off(time: f64, id: u64, note: i32) -> Self {
        Self {
            time,
            source: InputSource::Synthetic,
            kind: PerfKind::NoteOff { id, note, midi: Some(note as f32), cents: Some(0.0), stability_cents: None },
        }
    }

    pub fn chord_on(time: f64, id: u64, notes: Vec<i32>, confidence: f32) -> Self {
        Self { time, source: InputSource::Transcription, kind: PerfKind::ChordOn { id, notes, confidence } }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct MicTrackerConfig {
    /// Segmentation (same meaning as the live analysis' `NoteConfig`).
    pub notes: NoteConfig,
    /// Pitched frames a note needs before it is reported as started
    /// (10 ms each at the default hop). Lower reacts faster; higher resists scoops.
    pub confirm_frames: u32,
    /// Notes with mean clarity below this are reported with low confidence.
    pub min_clarity: f32,
    /// Split a sustained pitch into two notes at an energy onset (re-attacks at one pitch).
    pub split_on_onsets: bool,
    /// An onset this soon after a note's start does not split it (ms).
    pub min_reattack_ms: f32,
    /// Use onset-gated multi-note analysis for written chords. Explicit Any
    /// and Top chord rules continue to use the monophonic tracker.
    pub polyphonic_chords: bool,
    /// Wait this long after an attack before judging its chord spectrum.
    pub chord_settle_ms: f32,
    /// Stop waiting for a usable chord observation after this long.
    pub chord_max_age_ms: f32,
    /// Consecutive per-hop observations required with the same pitch classes.
    pub chord_confirm_frames: u32,
    /// Ignore detected chord tones below this relative harmonic salience.
    pub chord_min_salience: f32,
    /// A tone already present before the onset is fresh only if its absolute
    /// harmonic strength rises by at least this factor.
    pub chord_attack_ratio: f32,
    /// Fraction of the target pitch classes that must have fresh attack
    /// evidence. This tolerates one weak common tone in larger chords while
    /// preventing a single new note from borrowing a resonant chord tail.
    pub chord_min_fresh_fraction: f32,
}

impl Default for MicTrackerConfig {
    fn default() -> Self {
        Self {
            notes: NoteConfig::default(),
            confirm_frames: 5,
            min_clarity: 0.7,
            split_on_onsets: true,
            min_reattack_ms: 120.0,
            polyphonic_chords: true,
            chord_settle_ms: 140.0,
            chord_max_age_ms: 450.0,
            chord_confirm_frames: 2,
            chord_min_salience: 0.3,
            chord_attack_ratio: 1.15,
            chord_min_fresh_fraction: 0.67,
        }
    }
}

struct Announced {
    id: u64,
    /// Start frame of the segmenter note this belongs to.
    seg_start: u64,
    note: i32,
    /// Start of this (possibly re-attacked) piece.
    start_frame: u64,
}

/// Microphone pitch frames (+ onsets) → note-on / note-off events.
pub struct MicNoteTracker {
    config: MicTrackerConfig,
    sample_rate: f64,
    hop_frames: u64,
    segmenter: NoteSegmenter,
    announced: Option<Announced>,
    pending_onset: Option<u64>,
    next_id: u64,
    out: Vec<PerformanceEvent>,
}

impl MicNoteTracker {
    pub fn new(config: MicTrackerConfig, sample_rate: u32, hop_frames: usize) -> Self {
        Self {
            config,
            sample_rate: sample_rate.max(1) as f64,
            hop_frames: hop_frames.max(1) as u64,
            segmenter: NoteSegmenter::new(config.notes, sample_rate, hop_frames),
            announced: None,
            pending_onset: None,
            next_id: 1,
            out: Vec::with_capacity(16),
        }
    }

    fn time(&self, frame: u64) -> f64 {
        frame as f64 / self.sample_rate
    }

    fn confidence(&self, clarity: f32) -> f32 {
        let floor = self.config.min_clarity;
        if clarity >= floor {
            1.0
        } else {
            (clarity / floor.max(1e-3)).clamp(0.0, 1.0)
        }
    }

    pub fn push_onset(&mut self, onset: &Onset) {
        if self.config.split_on_onsets {
            self.pending_onset = Some(onset.frame);
        }
    }

    pub fn push_pitch(&mut self, frame: &PitchFrame) {
        let mut ended = Vec::new();
        self.segmenter.push(frame, |n| ended.push(n));
        for n in ended {
            self.finish(n);
        }
        let Some(active) = self.segmenter.active() else { return };
        match &self.announced {
            Some(a) if a.seg_start == active.start_frame => {
                // Re-attack at the same pitch, signalled by an energy onset.
                // Judge a re-attack only once the same note has continued for
                // `confirm_frames` after the onset. (An onset that starts the *next*
                // note arrives while the old note's last frames are still coming in.)
                let settle = self.config.confirm_frames.max(1) as u64 * self.hop_frames;
                let due = self.pending_onset.filter(|&o| o + settle <= frame.frame);
                if let Some(onset) = due {
                    self.pending_onset = None;
                    let min = (self.config.min_reattack_ms as f64 / 1000.0 * self.sample_rate) as u64;
                    if onset > a.start_frame + min && frame.midi.is_some() && active.note == a.note {
                        let (id, note) = (a.id, a.note);
                        let t = self.time(onset);
                        self.out.push(PerformanceEvent {
                            time: t,
                            source: InputSource::Microphone,
                            kind: PerfKind::NoteOff { id, note, midi: None, cents: None, stability_cents: None },
                        });
                        let new_id = self.next_id;
                        self.next_id += 1;
                        let conf = self.confidence(active.clarity);
                        self.out.push(PerformanceEvent {
                            time: t,
                            source: InputSource::Microphone,
                            kind: PerfKind::NoteOn { id: new_id, note, midi: Some(active.midi), velocity: None, confidence: conf },
                        });
                        self.announced = Some(Announced { id: new_id, seg_start: active.start_frame, note, start_frame: onset });
                    }
                }
                // The settled pitch moved to another semitone (a scoop was reported first).
                if let Some(a) = self.announced.as_mut() {
                    if active.note != a.note && active.frames >= 3 * self.config.confirm_frames {
                        a.note = active.note;
                        let id = a.id;
                        self.out.push(PerformanceEvent {
                            time: frame.frame as f64 / self.sample_rate,
                            source: InputSource::Microphone,
                            kind: PerfKind::NoteRevised { id, note: active.note, midi: Some(active.midi) },
                        });
                    }
                }
            }
            _ => {
                if active.frames >= self.config.confirm_frames.max(1) {
                    let id = self.next_id;
                    self.next_id += 1;
                    let conf = self.confidence(active.clarity);
                    self.out.push(PerformanceEvent {
                        time: self.time(active.start_frame),
                        source: InputSource::Microphone,
                        kind: PerfKind::NoteOn { id, note: active.note, midi: Some(active.midi), velocity: None, confidence: conf },
                    });
                    self.announced =
                        Some(Announced { id, seg_start: active.start_frame, note: active.note, start_frame: active.start_frame });
                    self.pending_onset = None;
                }
            }
        }
    }

    fn finish(&mut self, n: voiceloop_analysis::NoteEvent) {
        let Some(a) = self.announced.take() else { return };
        if a.seg_start != n.start_frame {
            // A different note ended (cannot happen with one segmenter); keep the announcement.
            self.announced = Some(a);
            return;
        }
        self.out.push(PerformanceEvent {
            time: self.time(n.end_frame),
            source: InputSource::Microphone,
            kind: PerfKind::NoteOff {
                id: a.id,
                note: n.note,
                midi: Some(n.midi),
                cents: Some(n.cents),
                stability_cents: Some(n.stability_cents),
            },
        });
    }

    /// An analysis gap or the end of input: close the note in progress.
    pub fn flush(&mut self) {
        let mut ended = Vec::new();
        self.segmenter.flush(|n| ended.push(n));
        for n in ended {
            self.finish(n);
        }
        if let Some(a) = self.announced.take() {
            // Announced but too short to be kept by the segmenter: still close it.
            self.out.push(PerformanceEvent {
                time: self.time(a.start_frame),
                source: InputSource::Microphone,
                kind: PerfKind::NoteOff { id: a.id, note: a.note, midi: None, cents: None, stability_cents: None },
            });
        }
    }

    pub fn drain(&mut self) -> Vec<PerformanceEvent> {
        std::mem::take(&mut self.out)
    }
}

/// MIDI note messages → events. `time` is seconds on any clock.
pub struct MidiNoteAdapter {
    /// (MIDI note, id) of keys held.
    held: Vec<(u8, u64)>,
    next_id: u64,
}

impl Default for MidiNoteAdapter {
    fn default() -> Self {
        Self { held: Vec::with_capacity(16), next_id: 1 << 32 }
    }
}

impl MidiNoteAdapter {
    pub fn note_on(&mut self, time: f64, note: u8, velocity: u8) -> PerformanceEvent {
        let id = self.next_id;
        self.next_id += 1;
        self.held.retain(|h| h.0 != note);
        self.held.push((note, id));
        PerformanceEvent {
            time,
            source: InputSource::Midi,
            kind: PerfKind::NoteOn {
                id,
                note: note as i32,
                midi: None,
                velocity: Some(velocity as f32 / 127.0),
                confidence: 1.0,
            },
        }
    }

    pub fn note_off(&mut self, time: f64, note: u8) -> Option<PerformanceEvent> {
        let pos = self.held.iter().position(|h| h.0 == note)?;
        let (_, id) = self.held.remove(pos);
        Some(PerformanceEvent {
            time,
            source: InputSource::Midi,
            kind: PerfKind::NoteOff { id, note: note as i32, midi: None, cents: None, stability_cents: None },
        })
    }

    pub fn pedal(&mut self, time: f64, down: bool) -> PerformanceEvent {
        PerformanceEvent { time, source: InputSource::Midi, kind: PerfKind::Pedal { down } }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use voiceloop_analysis::note::Tuning;
    use voiceloop_analysis::signal::{self, VOICE_PARTIALS};
    use voiceloop_analysis::{PitchTracker, TrackerConfig};

    const SR: u32 = 48_000;

    fn run(signal: &[f32], cfg: MicTrackerConfig, with_onsets: bool) -> Vec<PerformanceEvent> {
        let mut tracker = PitchTracker::new(TrackerConfig::default(), SR).unwrap();
        let mut mic = MicNoteTracker::new(cfg, SR, tracker.hop_frames());
        let mut onsets = voiceloop_analysis::OnsetDetector::new(voiceloop_analysis::OnsetConfig::default(), SR).unwrap();
        let mut out = Vec::new();
        for chunk in signal.chunks(256) {
            if with_onsets {
                onsets.push(chunk, |o| mic.push_onset(&o));
            }
            tracker.push(chunk, |f| mic.push_pitch(&f));
            out.extend(mic.drain());
        }
        mic.flush();
        out.extend(mic.drain());
        out
    }

    fn hz(midi: i32) -> f64 {
        Tuning::default().midi_to_hz(midi as f32) as f64
    }

    #[test]
    fn note_on_arrives_early_and_held_note_is_one_event() {
        // C4 for 1.2 s (held), rest, E4 for 0.3 s.
        let mut s = signal::silence(4_800);
        s.extend(signal::shape(signal::harmonic(hz(60), SR, 57_600, &VOICE_PARTIALS), 240, 240));
        s.extend(signal::silence(9_600));
        s.extend(signal::shape(signal::harmonic(hz(64), SR, 14_400, &VOICE_PARTIALS), 240, 240));
        s.extend(signal::silence(9_600));
        let ev = run(&s, MicTrackerConfig::default(), false);
        let ons: Vec<(f64, i32)> = ev
            .iter()
            .filter_map(|e| match e.kind {
                PerfKind::NoteOn { note, .. } => Some((e.time, note)),
                _ => None,
            })
            .collect();
        assert_eq!(ons.iter().map(|o| o.1).collect::<Vec<_>>(), vec![60, 64]);
        assert!((ons[0].0 - 0.1).abs() < 0.03, "onset time {}", ons[0].0);
        let offs = ev.iter().filter(|e| matches!(e.kind, PerfKind::NoteOff { .. })).count();
        assert_eq!(offs, 2);
    }

    #[test]
    fn same_pitch_reattack_is_split_but_next_note_is_not_duplicated() {
        // G4 G4 with a 30 ms dip (bridged by the segmenter), then A4 after a 50 ms gap.
        let tone = |m: i32, len: usize| signal::shape(signal::harmonic(hz(m), SR, len, &VOICE_PARTIALS), 240, 240);
        let mut s = signal::silence(4_800);
        s.extend(tone(67, 24_000));
        s.extend(signal::silence(1_440));
        s.extend(tone(67, 24_000));
        s.extend(signal::silence(2_400));
        s.extend(tone(69, 24_000));
        s.extend(signal::silence(9_600));
        let ev = run(&s, MicTrackerConfig::default(), true);
        let ons: Vec<i32> = ev
            .iter()
            .filter_map(|e| match e.kind {
                PerfKind::NoteOn { note, .. } => Some(note),
                _ => None,
            })
            .collect();
        assert_eq!(ons, vec![67, 67, 69], "{ev:?}");
        // Without onset splitting the bridged repeat is one note.
        let ev = run(&s, MicTrackerConfig { split_on_onsets: false, ..Default::default() }, true);
        let n = ev.iter().filter(|e| matches!(e.kind, PerfKind::NoteOn { .. })).count();
        assert!(n == 2 || n == 3, "{n}");
    }

    #[test]
    fn midi_adapter_pairs_ids() {
        let mut a = MidiNoteAdapter::default();
        let on = a.note_on(0.0, 60, 100);
        let off = a.note_off(0.5, 60).unwrap();
        let (PerfKind::NoteOn { id: a1, .. }, PerfKind::NoteOff { id: a2, .. }) = (on.kind, off.kind) else { panic!() };
        assert_eq!(a1, a2);
        assert!(a.note_off(0.6, 60).is_none());
    }
}
