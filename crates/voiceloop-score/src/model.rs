//! The canonical score model.
//!
//! Independent of any file format and any renderer. Importers (MusicXML now;
//! MIDI, OMR and transcription later) produce a [`Score`]; the renderer, the
//! score follower and the analytics read it.
//!
//! Time is exact: positions and durations are integer [`Ticks`] at
//! [`TICKS_PER_QUARTER`] per quarter note, never seconds. Seconds come only
//! from a tempo map ([`crate::timeline`]).
//!
//! The *written* structure (measures in printed order, with repeat barlines
//! and endings) is kept separate from the *performed* sequence (measure
//! occurrences after repeats are expanded, [`crate::timeline::performance_order`]).
//! A measure played twice keeps one identity and gets two occurrences.
//!
//! Pitches are stored as written. [`Part::sounding_midi`] applies the part's
//! transposition (written → concert pitch).
//!
//! Anything an importer met but cannot represent is listed in
//! [`Score::unsupported`] rather than silently dropped.

use serde::{Deserialize, Serialize};

/// Musical time unit. Signed so differences need no casts.
pub type Ticks = i64;

/// 10080 = 2⁵·3²·5·7: exact for durations down to 128ths, triplets,
/// quintuplets, sextuplets and septuplets.
pub const TICKS_PER_QUARTER: Ticks = 10_080;

/// Bump when a stored field changes meaning; add a migration in `library.rs`.
pub const SCORE_FORMAT_VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Score {
    pub format_version: u32,
    pub metadata: ScoreMetadata,
    /// Measures in written order, shared by every part.
    pub measures: Vec<MeasureInfo>,
    pub parts: Vec<Part>,
    /// Tempo marks on the written timeline, sorted by `tick`. Empty means
    /// "no tempo given" (players use [`DEFAULT_QPM`]).
    pub tempo: Vec<TempoMark>,
    /// Constructs met during import that this model or the follower does not
    /// support, aggregated by kind.
    pub unsupported: Vec<Unsupported>,
    /// Named points on the written timeline (MIDI marker events): section
    /// names such as "Intro" or "Chorus", used to seed practice sections.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub markers: Vec<Marker>,
}

/// A named position on the written timeline.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Marker {
    pub tick: Ticks,
    pub text: String,
}

/// Quarter notes per minute used when a score gives no tempo.
pub const DEFAULT_QPM: f64 = 100.0;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ScoreMetadata {
    pub title: String,
    pub subtitle: Option<String>,
    pub composer: Option<String>,
    pub lyricist: Option<String>,
    pub arranger: Option<String>,
    pub rights: Option<String>,
    /// "musicxml", "mxl", ...
    pub source_format: String,
    /// Encoding software named by the file, if any.
    pub software: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimeSignature {
    pub beats: u16,
    pub beat_type: u16,
}

impl TimeSignature {
    pub const COMMON: Self = Self { beats: 4, beat_type: 4 };

    /// Nominal length of a full measure.
    pub fn measure_ticks(&self) -> Ticks {
        self.beats as Ticks * TICKS_PER_QUARTER * 4 / self.beat_type.max(1) as Ticks
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeySignature {
    /// −7 (seven flats) ..= 7 (seven sharps).
    pub fifths: i8,
    pub mode: KeyMode,
}

impl Default for KeySignature {
    fn default() -> Self {
        Self { fifths: 0, mode: KeyMode::Major }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum KeyMode {
    Major,
    Minor,
    /// Any other mode name (dorian, none, ...); rendering uses the fifths only.
    Other,
}

/// One measure of the written score, shared by all parts.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MeasureInfo {
    /// Position in written order, 0-based. Stable identity of the measure.
    pub index: u32,
    /// Printed measure number (MusicXML `number`, may be "0", "12a", "X1").
    pub number: String,
    /// Start on the written timeline (sum of earlier measure durations).
    pub start: Ticks,
    /// Actual length (a pickup or a cadenza can differ from the time signature).
    pub duration: Ticks,
    pub time: TimeSignature,
    pub key: KeySignature,
    /// Not counted in printed numbering (MusicXML `implicit="yes"`), e.g. a pickup.
    pub implicit: bool,
    /// Left barline is a forward repeat.
    pub repeat_start: bool,
    /// Right barline is a backward repeat; the value is how many times the
    /// section is played in total (2 unless the file says otherwise).
    pub repeat_end: Option<u8>,
    /// This measure is inside a volta (alternate ending) played on these passes.
    pub ending: Option<Vec<u8>>,
    /// The engraver asked for a new system here.
    pub new_system: bool,
    /// Right barline style the file asks for (MusicXML `bar-style`
    /// light-light / light-heavy). Repeat barlines are `repeat_end`.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub end_bar: Option<BarStyle>,
}

/// A barline the engraver chose (REQUESTS #17): a double bar between
/// sections, a final bar at the end of a piece or movement.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum BarStyle {
    Double,
    Final,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TempoMark {
    /// Written-timeline position.
    pub tick: Ticks,
    /// Quarter notes per minute.
    pub qpm: f64,
    /// Display text such as "Allegro" or "♩ = 96", when the score has one.
    pub text: Option<String>,
}

/// Written → sounding transposition (MusicXML `<transpose>`). Sounding =
/// written + `chromatic` + 12 × `octave_change`.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Transpose {
    pub chromatic: i8,
    pub diatonic: i8,
    pub octave_change: i8,
}

impl Transpose {
    pub fn semitones(&self) -> i32 {
        self.chromatic as i32 + 12 * self.octave_change as i32
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Part {
    /// File-given id (MusicXML `P1`), unique within the score.
    pub id: String,
    pub name: String,
    pub abbreviation: Option<String>,
    /// General MIDI program 1..=128, when given.
    pub midi_program: Option<u8>,
    /// Staves in this part (2 for a piano grand staff).
    pub staves: u8,
    /// Transposition in effect at the start. Mid-score changes are listed in `unsupported`.
    pub transpose: Transpose,
    /// One entry per score measure, same order and length as `Score::measures`.
    pub measures: Vec<PartMeasure>,
}

impl Part {
    /// Concert (sounding) MIDI note of a written pitch in this part.
    pub fn sounding_midi(&self, written: &Pitch) -> i32 {
        written.midi() + self.transpose.semitones()
    }

    /// Distinct voices used, sorted.
    pub fn voices(&self) -> Vec<u8> {
        let mut v: Vec<u8> = self.measures.iter().flat_map(|m| m.events.iter().map(|e| e.voice)).collect();
        v.sort_unstable();
        v.dedup();
        v
    }
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct PartMeasure {
    /// Clef changes, including the initial clef in the first measure.
    pub clefs: Vec<ClefChange>,
    /// Notes, chords and rests, sorted by (tick, voice).
    pub events: Vec<ScoreEvent>,
    /// Dynamics, words and other directions.
    pub directions: Vec<Direction>,
    /// Chord symbols (MusicXML `<harmony>`), sorted by tick.
    pub harmonies: Vec<Harmony>,
}

/// A spelled pitch class used by chord symbols (root or bass), no octave.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PitchName {
    /// 'C'..='B'.
    pub step: char,
    /// Semitones: −2 ..= 2.
    pub alter: i8,
}

/// A `<degree>` modification on a chord symbol (add 9, alter 5 by −1, subtract 3).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HarmonyDegree {
    pub value: u8,
    pub alter: i8,
    /// "add", "alter" or "subtract".
    pub kind: String,
}

/// A chord symbol as written. `kind` is the MusicXML kind value (`"major"`, `"minor-seventh"`,
/// `"dominant"` …); mapping to the app's chord catalog happens in the frontend.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Harmony {
    /// Offset within the measure.
    pub tick: Ticks,
    pub root: PitchName,
    pub kind: String,
    /// The `<kind text>` display text, when the file gives one (e.g. "m7", "Δ").
    pub text: Option<String>,
    /// Slash-chord bass, when different from the root.
    pub bass: Option<PitchName>,
    pub degrees: Vec<HarmonyDegree>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ClefSign {
    G,
    F,
    C,
    Percussion,
    Tab,
    None,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClefChange {
    /// Offset within the measure.
    pub tick: Ticks,
    /// 1-based staff within the part.
    pub staff: u8,
    pub sign: ClefSign,
    /// Staff line the clef sits on (G on 2 = treble, F on 4 = bass, C on 3 = alto).
    pub line: u8,
    /// Octave transposition of the clef itself (−1 = "8vb" tenor-voice treble).
    pub octave_change: i8,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Direction {
    pub tick: Ticks,
    pub staff: u8,
    pub kind: DirectionKind,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type", content = "value", rename_all = "camelCase")]
pub enum DirectionKind {
    /// "p", "mf", "sfz", ...
    Dynamic(String),
    Words(String),
    /// "crescendo" / "diminuendo" / "stop".
    Wedge(String),
    /// Sustain pedal: "down" or "up" (MIDI CC 64).
    Pedal(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum EventKind {
    Note,
    Rest,
}

/// A note, chord or rest in one voice. Chord tones share one event.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScoreEvent {
    /// Stable id: `<part>-m<measure index>-e<n>`.
    pub id: String,
    pub kind: EventKind,
    pub voice: u8,
    /// 1-based staff within the part.
    pub staff: u8,
    /// Offset within the measure.
    pub tick: Ticks,
    /// Sounding duration (0 for grace notes).
    pub duration: Ticks,
    /// Notated value ("whole", "half", "quarter", "eighth", "16th", ...), when known.
    pub note_type: Option<String>,
    pub dots: u8,
    /// Tuplet ratio, e.g. 3 in the time of 2.
    pub tuplet: Option<Tuplet>,
    pub grace: bool,
    pub cue: bool,
    /// Whole-measure rest.
    pub measure_rest: bool,
    /// Chord tones (empty for rests), lowest written pitch first.
    pub notes: Vec<ScoreNote>,
    /// "staccato", "accent", "tenuto", "fermata", ...
    pub articulations: Vec<String>,
    pub slur_start: bool,
    pub slur_stop: bool,
    pub lyrics: Vec<Lyric>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tuplet {
    pub actual: u16,
    pub normal: u16,
    /// First / last event of the bracket.
    pub start: bool,
    pub stop: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScoreNote {
    /// Stable id: `<event id>-n<k>`.
    pub id: String,
    /// Written pitch.
    pub pitch: Pitch,
    /// Tied into the next note of the same pitch.
    pub tie_start: bool,
    /// Continues a tie from the previous note (not a new attack).
    pub tie_stop: bool,
    /// Key velocity 1..=127 when the source has one (MIDI files).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub velocity: Option<u8>,
}

/// Written pitch as spelled.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Pitch {
    /// 'C'..='B' as an uppercase ASCII letter.
    pub step: char,
    /// Semitones: −2 (double flat) ..= 2 (double sharp).
    pub alter: i8,
    /// Scientific octave (C4 = middle C).
    pub octave: i8,
}

impl Pitch {
    pub fn midi(&self) -> i32 {
        let base = match self.step {
            'C' => 0,
            'D' => 2,
            'E' => 4,
            'F' => 5,
            'G' => 7,
            'A' => 9,
            _ => 11,
        };
        (self.octave as i32 + 1) * 12 + base + self.alter as i32
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Lyric {
    pub number: String,
    pub text: String,
    /// "single", "begin", "middle", "end".
    pub syllabic: Option<String>,
}

/// Something in the source this model does not represent, or that the
/// follower ignores. Aggregated per kind so a large score gives a short list.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Unsupported {
    /// Machine-readable kind, e.g. "graceNote", "daCapo", "microtone".
    pub kind: String,
    /// What happens instead, in plain words.
    pub effect: String,
    /// Occurrences.
    pub count: u32,
    /// Measure index of the first occurrence.
    pub first_measure: Option<u32>,
    pub part: Option<String>,
}

impl Score {
    pub fn part(&self, id: &str) -> Option<&Part> {
        self.parts.iter().find(|p| p.id == id)
    }

    /// Notes that are attacked (rests and tie continuations excluded), all parts.
    pub fn note_count(&self) -> usize {
        self.parts
            .iter()
            .flat_map(|p| p.measures.iter().flat_map(|m| m.events.iter()))
            .flat_map(|e| e.notes.iter())
            .filter(|n| !n.tie_stop)
            .count()
    }

    pub fn written_duration(&self) -> Ticks {
        self.measures.last().map(|m| m.start + m.duration).unwrap_or(0)
    }
}
