//! Standard MIDI File (format 0 and 1) → canonical [`Score`].
//!
//! The result is one two-staff piano part: staff 1 = right hand, staff 2 =
//! left hand. Everything downstream (library, expected sequence, follower,
//! falling notes, playback) then treats a MIDI file exactly like MusicXML.
//!
//! ```text
//!  SMF bytes ─ voiceloop-project::smf ─▶ notes in file ticks, tempo/meter/key maps, markers, pedal
//!     ▶ rescale to TICKS_PER_QUARTER, quantize to a grid (16ths, or 1/12 quarter for triplets)
//!     ▶ hands: track names, then track pitch, else voice separation (no fixed middle-C split)
//!     ▶ measures from the meter map ▶ voices per staff ▶ split at barlines (ties) and into
//!       notatable values (rests fill gaps) ▶ key-aware spelling ▶ Score
//! ```
//!
//! Hand assignment, in order:
//! 1. Two or more pitched tracks (or channels in a format-0 file): a track
//!    named like a hand ("right", "RH", "treble", "left", "LH", "bass") goes
//!    to that hand; the others by mean pitch (the highest goes right).
//! 2. One stream: [`split_hands`] groups simultaneous notes and picks, per
//!    group, the split that keeps each hand close to where it just was and
//!    within a hand span (so a low melody stays in the right hand).
//!
//! Approximations are reported as warnings: `quantized`, `handsGuessed`,
//! `meterChangeMoved`, `overlapsShortened`; channel 10 drums are dropped
//! (`unpitched` in `unsupported`).

use std::collections::BTreeMap;
use std::path::Path;

use voiceloop_project::smf::{decode_smf, SmfFile, SmfNote};

use crate::model::*;
use crate::musicxml::{ImportError, ImportIssue, ImportOutput};

/// The importer's part id.
pub const PIANO_PART_ID: &str = "P1";
/// Grid for files that are mostly on 16ths.
pub const GRID_SIXTEENTH: Ticks = TICKS_PER_QUARTER / 4;
/// Grid that also holds eighth and sixteenth triplets.
pub const GRID_TRIPLET: Ticks = TICKS_PER_QUARTER / 12;
/// Share of onsets that must already sit on the 16th grid to use it.
pub const SIXTEENTH_GRID_SHARE: f64 = 0.9;
/// A hand rarely spans more than this many semitones in one chord.
pub const HAND_SPAN: i32 = 14;
/// Notes this far apart at one onset are split between the hands rather than
/// leaving one hand idle (semitones).
pub const IDLE_HAND_SPREAD: i32 = 7;
/// Voices per staff before overlapping notes are shortened.
pub const MAX_VOICES_PER_STAFF: usize = 4;
/// GM percussion channel (0-based), not pitched.
const DRUM_CHANNEL: u8 = 9;

/// A note after rescaling, quantizing and hand assignment.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct HandNote {
    pub start: Ticks,
    pub end: Ticks,
    pub midi: u8,
    pub velocity: u8,
    /// 1 = right hand (upper staff), 2 = left hand.
    pub staff: u8,
}

fn issue(code: &str, message: String) -> ImportIssue {
    ImportIssue { code: code.into(), message, measure: None, part: Some(PIANO_PART_ID.into()) }
}

/// Import SMF bytes.
pub fn import_bytes(bytes: &[u8]) -> Result<ImportOutput, ImportError> {
    let file = decode_smf(bytes, Path::new("MIDI file")).map_err(|e| ImportError::Midi(e.to_string()))?;
    import_smf(&file)
}

/// Import a decoded file.
pub fn import_smf(file: &SmfFile) -> Result<ImportOutput, ImportError> {
    let tpb = file.ticks_per_beat.max(1) as i128;
    let scale = |t: u64| -> Ticks { ((t as i128 * TICKS_PER_QUARTER as i128 + tpb / 2) / tpb) as Ticks };
    let mut warnings = Vec::new();
    let mut unsupported = Vec::new();

    // ---- Pitched streams: tracks, or channels of a single track ----
    let mut drums = 0u32;
    let mut streams: Vec<(String, Vec<SmfNote>)> = Vec::new();
    for t in &file.tracks {
        let mut by_channel: BTreeMap<u8, Vec<SmfNote>> = BTreeMap::new();
        for n in &t.notes {
            if n.channel == DRUM_CHANNEL {
                drums += 1;
            } else {
                by_channel.entry(n.channel).or_default().push(*n);
            }
        }
        if file.tracks.iter().filter(|t| !t.notes.is_empty()).count() == 1 && by_channel.len() > 1 {
            for (ch, notes) in by_channel {
                streams.push((format!("{} channel {}", t.name, ch + 1), notes));
            }
        } else {
            let notes: Vec<SmfNote> = by_channel.into_values().flatten().collect();
            if !notes.is_empty() {
                streams.push((t.name.clone(), notes));
            }
        }
    }
    if drums > 0 {
        unsupported.push(Unsupported {
            kind: "unpitched".into(),
            effect: "Drum notes (MIDI channel 10) are left out.".into(),
            count: drums,
            first_measure: None,
            part: Some(PIANO_PART_ID.into()),
        });
    }
    if streams.is_empty() {
        return Err(ImportError::Midi("the file has no pitched notes".into()));
    }

    // ---- Grid ----
    let onsets: Vec<Ticks> = streams.iter().flat_map(|(_, n)| n.iter().map(|n| scale(n.tick))).collect();
    let on_16th = onsets.iter().filter(|&&t| (t % GRID_SIXTEENTH).min(GRID_SIXTEENTH - t % GRID_SIXTEENTH) <= GRID_TRIPLET / 2).count();
    let grid = if on_16th as f64 >= onsets.len() as f64 * SIXTEENTH_GRID_SHARE { GRID_SIXTEENTH } else { GRID_TRIPLET };
    let snap = |t: Ticks| ((t + grid / 2).div_euclid(grid)) * grid;
    let mut moved = 0u32;

    // ---- Hands ----
    let mut notes: Vec<HandNote> = Vec::new();
    let mut quantize = |n: &SmfNote, staff: u8, out: &mut Vec<HandNote>| {
        let (s, e) = (scale(n.tick), scale(n.tick + n.duration));
        let start = snap(s);
        let end = snap(e).max(start + grid);
        if start != s || end != e {
            moved += 1;
        }
        out.push(HandNote { start, end, midi: n.key, velocity: n.velocity.max(1), staff });
    };
    if streams.len() >= 2 {
        let staffs = staff_per_stream(&streams);
        for ((_, ns), staff) in streams.iter().zip(staffs) {
            for n in ns {
                quantize(n, staff, &mut notes);
            }
        }
    } else {
        for n in &streams[0].1 {
            quantize(n, 1, &mut notes);
        }
        split_hands(&mut notes);
        warnings.push(issue(
            "handsGuessed",
            "The file has one track, so hands were assigned from the notes' positions. Check them while practising.".into(),
        ));
    }
    if moved > 0 {
        let unit = if grid == GRID_SIXTEENTH { "sixteenth notes" } else { "sixteenth-note triplets" };
        warnings.push(issue("quantized", format!("{moved} notes were moved to the nearest {unit} so they can be written down.")));
    }
    notes.sort_by_key(|n| (n.start, n.staff, n.midi));
    notes.dedup_by(|a, b| a.start == b.start && a.midi == b.midi && a.staff == b.staff);

    // ---- Measures, key, tempo ----
    let end = notes.iter().map(|n| n.end).max().unwrap_or(0);
    let meters: Vec<(Ticks, TimeSignature)> = file
        .time_signatures
        .iter()
        .filter(|t| t.1 > 0 && t.2 > 0)
        .map(|&(t, n, d)| (scale(t), TimeSignature { beats: n as u16, beat_type: d as u16 }))
        .collect();
    let keys: Vec<(Ticks, KeySignature)> = if file.key_signatures.is_empty() {
        vec![(0, estimate_key(&notes))]
    } else {
        file.key_signatures
            .iter()
            .map(|&(t, f, minor)| (scale(t), KeySignature { fifths: f, mode: if minor { KeyMode::Minor } else { KeyMode::Major } }))
            .collect()
    };
    let (measures, meter_moved) = build_measures(&meters, &keys, end);
    if meter_moved > 0 {
        warnings.push(issue("meterChangeMoved", format!("{meter_moved} time signature changes in the middle of a measure start at the next barline.")));
    }
    let tempo: Vec<TempoMark> = file
        .tempos
        .iter()
        .filter(|t| t.1 > 0)
        .map(|&(t, us)| TempoMark { tick: scale(t), qpm: (60_000_000.0 / us as f64 * 100.0).round() / 100.0, text: None })
        .fold(Vec::new(), |mut v: Vec<TempoMark>, m| {
            match v.last_mut() {
                Some(last) if last.tick == m.tick => *last = m,
                Some(last) if (last.qpm - m.qpm).abs() < 0.01 => {}
                _ => v.push(m),
            }
            v
        });

    // ---- Events ----
    let mut part_measures: Vec<PartMeasure> = measures.iter().map(|_| PartMeasure::default()).collect();
    if let Some(first) = part_measures.first_mut() {
        first.clefs = vec![
            ClefChange { tick: 0, staff: 1, sign: ClefSign::G, line: 2, octave_change: 0 },
            ClefChange { tick: 0, staff: 2, sign: ClefSign::F, line: 4, octave_change: 0 },
        ];
    }
    let mut shortened = 0u32;
    for staff in [1u8, 2] {
        let mine: Vec<HandNote> = notes.iter().filter(|n| n.staff == staff).copied().collect();
        let (voices, cut) = assign_voices(&mine);
        shortened += cut;
        let base = if staff == 1 { 1 } else { 5 };
        for (vi, events) in voices.iter().enumerate() {
            write_voice(&mut part_measures, &measures, events, staff, base + vi as u8, vi == 0);
        }
        if voices.is_empty() {
            write_voice(&mut part_measures, &measures, &[], staff, base, true);
        }
    }
    if shortened > 0 {
        warnings.push(issue("overlapsShortened", format!("{shortened} overlapping notes were shortened to fit {MAX_VOICES_PER_STAFF} voices per hand.")));
    }
    // Sustain pedal, on the lower staff.
    let mut pedals: Vec<(Ticks, bool)> = file.tracks.iter().flat_map(|t| t.pedals.iter().map(|p| (snap(scale(p.tick)), p.down))).collect();
    pedals.sort_by_key(|p| p.0);
    for (tick, down) in pedals {
        let m = measure_at(&measures, tick);
        part_measures[m].directions.push(Direction {
            tick: tick - measures[m].start,
            staff: 2,
            kind: DirectionKind::Pedal(if down { "down" } else { "up" }.into()),
        });
    }
    // Ids in measure order.
    for (mi, pm) in part_measures.iter_mut().enumerate() {
        pm.events.sort_by_key(|e| (e.tick, e.voice));
        for (ei, ev) in pm.events.iter_mut().enumerate() {
            ev.id = format!("{PIANO_PART_ID}-m{mi}-e{ei}");
            for (ni, n) in ev.notes.iter_mut().enumerate() {
                n.id = format!("{}-n{ni}", ev.id);
            }
        }
    }

    let title = file
        .tracks
        .first()
        .map(|t| t.name.trim_matches(|c: char| c.is_whitespace() || c.is_control()).to_string())
        .filter(|n| file.format == 1 && !n.is_empty() && !generic_track_name(n))
        .unwrap_or_default();
    let program = file.tracks.iter().find_map(|t| t.program).map(|p| p + 1);
    let score = Score {
        format_version: SCORE_FORMAT_VERSION,
        metadata: ScoreMetadata { title, source_format: "midi".into(), ..Default::default() },
        measures,
        parts: vec![Part {
            id: PIANO_PART_ID.into(),
            name: "Piano".into(),
            abbreviation: Some("Pno.".into()),
            midi_program: Some(program.unwrap_or(1)),
            staves: 2,
            transpose: Transpose::default(),
            measures: part_measures,
        }],
        tempo,
        unsupported,
        markers: file.markers.iter().map(|(t, text)| Marker { tick: snap(scale(*t)), text: text.clone() }).collect(),
    };
    Ok(ImportOutput { score, warnings })
}

fn generic_track_name(n: &str) -> bool {
    let l = n.to_ascii_lowercase();
    l.starts_with("track") || l == "untitled" || l.contains("tempo") || l.contains("conductor") || l == "piano"
}

/// Hand hint from a track name: Some(1) right, Some(2) left.
fn hand_from_name(name: &str) -> Option<u8> {
    let l = name.to_ascii_lowercase();
    let words: Vec<&str> = l.split(|c: char| !c.is_ascii_alphanumeric()).filter(|w| !w.is_empty()).collect();
    let has = |w: &str| words.contains(&w);
    if l.contains("right") || has("rh") || l.contains("treble") || l.contains("melody") {
        Some(1)
    } else if l.contains("left") || has("lh") || l.contains("bass") {
        Some(2)
    } else {
        None
    }
}

/// Staff (hand) for each of several streams: names first, then mean pitch.
fn staff_per_stream(streams: &[(String, Vec<SmfNote>)]) -> Vec<u8> {
    let means: Vec<f64> = streams.iter().map(|(_, n)| n.iter().map(|n| n.key as f64).sum::<f64>() / n.len().max(1) as f64).collect();
    let named: Vec<Option<u8>> = streams.iter().map(|(name, _)| hand_from_name(name)).collect();
    let highest = means.iter().cloned().fold(f64::MIN, f64::max);
    let lowest = means.iter().cloned().fold(f64::MAX, f64::min);
    let middle = (highest + lowest) / 2.0;
    named
        .iter()
        .zip(&means)
        .map(|(n, &m)| n.unwrap_or(if (highest - lowest).abs() < 1e-9 { 1 } else if m >= middle { 1 } else { 2 }))
        .collect()
}

/// Assign hands to one stream of notes in place (staff 1 right, 2 left).
///
/// Notes starting together form a group. For each group every split point
/// (lowest k notes to the left hand) is scored: distance of each note from
/// where its hand last was, plus a penalty for a hand stretched beyond
/// [`HAND_SPAN`], plus a penalty for leaving a hand idle when the group is
/// spread wider than [`IDLE_HAND_SPREAD`]. The cheapest split wins and each hand's
/// position moves halfway towards its new notes.
pub fn split_hands(notes: &mut [HandNote]) {
    notes.sort_by_key(|n| (n.start, n.midi));
    let (mut lh, mut rh) = (48.0f64, 67.0f64);
    // Start each hand from the first notes when they clearly span two hands.
    if let (Some(lo), Some(hi)) = (notes.iter().map(|n| n.midi).min(), notes.iter().map(|n| n.midi).max()) {
        if hi as i32 - lo as i32 > HAND_SPAN {
            lh = lh.min(lo as f64 + 5.0);
            rh = rh.max(hi as f64 - 5.0);
        }
    }
    let mut i = 0;
    while i < notes.len() {
        let mut j = i;
        while j < notes.len() && notes[j].start == notes[i].start {
            j += 1;
        }
        let group: Vec<i32> = notes[i..j].iter().map(|n| n.midi as i32).collect();
        let n = group.len();
        let mut best = (f64::MAX, 0usize);
        for k in 0..=n {
            let (left, right) = group.split_at(k);
            let span = |h: &[i32]| h.last().zip(h.first()).map_or(0, |(a, b)| a - b);
            let mut cost = left.iter().map(|&p| (p as f64 - lh).abs()).sum::<f64>()
                + right.iter().map(|&p| (p as f64 - rh).abs()).sum::<f64>();
            cost += 12.0 * ((span(left) - HAND_SPAN).max(0) + (span(right) - HAND_SPAN).max(0)) as f64;
            // A wide group in one hand while the other is idle is unlikely: two hands play it.
            if n > 1 && (left.is_empty() || right.is_empty()) {
                cost += 3.0 * (span(group.as_slice()) - IDLE_HAND_SPREAD).max(0) as f64;
            }
            if cost < best.0 {
                best = (cost, k);
            }
        }
        let k = best.1;
        for (idx, note) in notes[i..j].iter_mut().enumerate() {
            note.staff = if idx < k { 2 } else { 1 };
        }
        let mean = |h: &[i32]| h.iter().map(|&p| p as f64).sum::<f64>() / h.len() as f64;
        if k > 0 {
            lh += (mean(&group[..k]) - lh) * 0.5;
        }
        if k < n {
            rh += (mean(&group[k..]) - rh) * 0.5;
        }
        // Keep the hands apart so the next group still has two clear centres.
        if rh - lh < 7.0 {
            let mid = (rh + lh) / 2.0;
            lh = mid - 3.5;
            rh = mid + 3.5;
        }
        i = j;
    }
}

/// Krumhansl–Kessler key estimate from duration-weighted pitch classes.
pub fn estimate_key(notes: &[HandNote]) -> KeySignature {
    const MAJOR: [f64; 12] = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
    const MINOR: [f64; 12] = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    let mut hist = [0.0f64; 12];
    for n in notes {
        hist[n.midi as usize % 12] += (n.end - n.start) as f64;
    }
    if hist.iter().all(|&h| h == 0.0) {
        return KeySignature::default();
    }
    let corr = |profile: &[f64; 12], tonic: usize| {
        let mx = hist.iter().sum::<f64>() / 12.0;
        let my = profile.iter().sum::<f64>() / 12.0;
        let (mut sxy, mut sxx, mut syy) = (0.0, 0.0, 0.0);
        for pc in 0..12 {
            let x = hist[pc] - mx;
            let y = profile[(pc + 12 - tonic) % 12] - my;
            sxy += x * y;
            sxx += x * x;
            syy += y * y;
        }
        sxy / (sxx * syy).sqrt().max(1e-12)
    };
    let mut best = (f64::MIN, 0usize, false);
    for tonic in 0..12 {
        for (minor, profile) in [(false, &MAJOR), (true, &MINOR)] {
            let r = corr(profile, tonic);
            if r > best.0 {
                best = (r, tonic, minor);
            }
        }
    }
    // Relative major's tonic → fifths, preferring the spelling with fewer accidentals.
    let major_tonic = if best.2 { (best.1 + 3) % 12 } else { best.1 };
    let fifths = ((major_tonic * 7) % 12) as i8;
    let fifths = if fifths > 6 { fifths - 12 } else { fifths };
    KeySignature { fifths, mode: if best.2 { KeyMode::Minor } else { KeyMode::Major } }
}

/// Spell a MIDI note in a key: scale tones by their degree, others sharp in
/// sharp keys and flat in flat keys.
pub fn spell(midi: u8, key: KeySignature) -> Pitch {
    const LETTERS: [char; 7] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    const NATURAL: [i32; 7] = [0, 2, 4, 5, 7, 9, 11];
    let pc = midi as i32 % 12;
    let octave_of = |letter_pc: i32, alter: i32| ((midi as i32 - letter_pc - alter) / 12 - 1) as i8;
    // Major scale of the key: tonic letter from the circle of fifths.
    let f = key.fifths as i32;
    let tonic_letter = (4 * f).rem_euclid(7) as usize; // C=0, G=4, D=1, ...
    let tonic_pc = (7 * f).rem_euclid(12);
    for degree in 0..7 {
        let letter = (tonic_letter + degree) % 7;
        let scale_pc = (tonic_pc + [0, 2, 4, 5, 7, 9, 11][degree]) % 12;
        if scale_pc == pc {
            let alter = ((pc - NATURAL[letter] + 18).rem_euclid(12)) - 6;
            return Pitch { step: LETTERS[letter], alter: alter as i8, octave: octave_of(NATURAL[letter], alter) };
        }
    }
    let (letter, alter) = if f >= 0 {
        match pc {
            1 => (0, 1),
            3 => (1, 1),
            6 => (3, 1),
            8 => (4, 1),
            10 => (5, 1),
            _ => (NATURAL.iter().position(|&n| n == pc).unwrap_or(0), 0),
        }
    } else {
        match pc {
            1 => (1, -1),
            3 => (2, -1),
            6 => (4, -1),
            8 => (5, -1),
            10 => (6, -1),
            _ => (NATURAL.iter().position(|&n| n == pc).unwrap_or(0), 0),
        }
    };
    Pitch { step: LETTERS[letter], alter: alter as i8, octave: octave_of(NATURAL[letter], alter) }
}

/// Measures covering `[0, end)` from the meter map. A meter change inside a
/// measure starts at the next barline (counted in the second value).
fn build_measures(meters: &[(Ticks, TimeSignature)], keys: &[(Ticks, KeySignature)], end: Ticks) -> (Vec<MeasureInfo>, u32) {
    let mut out = Vec::new();
    let mut moved = 0;
    let mut start = 0;
    let mut time = meters.iter().find(|m| m.0 == 0).map_or(TimeSignature::COMMON, |m| m.1);
    let mut mi = 0usize;
    loop {
        // Meter changes up to and including this barline.
        while mi < meters.len() && meters[mi].0 <= start {
            if meters[mi].0 < start && meters[mi].0 > 0 && !out.is_empty() {
                let prev: &MeasureInfo = out.last().unwrap();
                if meters[mi].0 > prev.start {
                    moved += 1;
                }
            }
            time = meters[mi].1;
            mi += 1;
        }
        let key = keys.iter().rev().find(|k| k.0 <= start).or(keys.first()).map_or(KeySignature::default(), |k| k.1);
        let index = out.len() as u32;
        out.push(MeasureInfo {
            index,
            number: (index + 1).to_string(),
            start,
            duration: time.measure_ticks(),
            time,
            key,
            implicit: false,
            repeat_start: false,
            repeat_end: None,
            ending: None,
            new_system: false,
            end_bar: None,
        });
        start += time.measure_ticks();
        if start >= end.max(1) {
            break;
        }
    }
    if let Some(last) = out.last_mut() {
        last.end_bar = Some(BarStyle::Final);
    }
    (out, moved)
}

fn measure_at(measures: &[MeasureInfo], tick: Ticks) -> usize {
    measures.iter().rposition(|m| m.start <= tick).unwrap_or(0)
}

/// A chord in one voice: same start and end.
#[derive(Debug, Clone, PartialEq)]
struct VoiceChord {
    start: Ticks,
    end: Ticks,
    notes: Vec<(u8, u8)>, // (midi, velocity)
}

/// Group notes into chords and chords into voices (lowest free voice first).
/// Returns the voices and how many notes were shortened to fit.
fn assign_voices(notes: &[HandNote]) -> (Vec<Vec<VoiceChord>>, u32) {
    let mut chords: Vec<VoiceChord> = Vec::new();
    for n in notes {
        match chords.iter_mut().find(|c| c.start == n.start && c.end == n.end) {
            Some(c) => c.notes.push((n.midi, n.velocity)),
            None => chords.push(VoiceChord { start: n.start, end: n.end, notes: vec![(n.midi, n.velocity)] }),
        }
    }
    // Longer chords first at the same start, so the main voice holds the bass/sustained line.
    chords.sort_by_key(|c| (c.start, std::cmp::Reverse(c.end)));
    let mut voices: Vec<Vec<VoiceChord>> = Vec::new();
    let mut cut = 0;
    for mut c in chords {
        c.notes.sort();
        if let Some(v) = voices.iter_mut().find(|v| v.last().is_none_or(|l| l.end <= c.start)) {
            v.push(c);
        } else if voices.len() < MAX_VOICES_PER_STAFF {
            voices.push(vec![c]);
        } else {
            // Shorten the voice that frees up soonest.
            let v = voices.iter_mut().min_by_key(|v| v.last().map_or(0, |l| l.end)).unwrap();
            let last = v.last_mut().unwrap();
            last.end = c.start.max(last.start + 1);
            cut += last.notes.len() as u32;
            v.push(c);
        }
    }
    (voices, cut)
}

/// Notatable values, longest first: (ticks, type, dots, triplet).
const VALUES: [(Ticks, &str, u8, bool); 14] = [
    (TICKS_PER_QUARTER * 4, "whole", 0, false),
    (TICKS_PER_QUARTER * 3, "half", 1, false),
    (TICKS_PER_QUARTER * 2, "half", 0, false),
    (TICKS_PER_QUARTER * 3 / 2, "quarter", 1, false),
    (TICKS_PER_QUARTER, "quarter", 0, false),
    (TICKS_PER_QUARTER * 3 / 4, "eighth", 1, false),
    (TICKS_PER_QUARTER * 2 / 3, "quarter", 0, true),
    (TICKS_PER_QUARTER / 2, "eighth", 0, false),
    (TICKS_PER_QUARTER * 3 / 8, "16th", 1, false),
    (TICKS_PER_QUARTER / 3, "eighth", 0, true),
    (TICKS_PER_QUARTER / 4, "16th", 0, false),
    (TICKS_PER_QUARTER / 6, "16th", 0, true),
    (TICKS_PER_QUARTER / 8, "32nd", 0, false),
    (TICKS_PER_QUARTER / 12, "32nd", 0, true),
];

/// Split a span into notatable pieces, longest first. Each piece must start
/// on a multiple of its own length within the measure where possible, so a
/// dotted value never hides a beat.
fn pieces(mut offset: Ticks, mut len: Ticks) -> Vec<(Ticks, &'static (Ticks, &'static str, u8, bool))> {
    let mut out = Vec::new();
    while len > 0 {
        let pick = VALUES
            .iter()
            .find(|v| v.0 <= len && (v.2 == 0 || offset % (v.0 / 3 * 2) == 0) && offset % v.0.min(TICKS_PER_QUARTER) == 0)
            .or_else(|| VALUES.iter().find(|v| v.0 <= len))
            .unwrap_or(&VALUES[VALUES.len() - 1]);
        let take = pick.0.min(len);
        out.push((take, pick));
        offset += take;
        len -= take;
    }
    out
}

fn event(kind: EventKind, voice: u8, staff: u8, tick: Ticks, piece: &(Ticks, &'static (Ticks, &'static str, u8, bool)), notes: Vec<ScoreNote>) -> ScoreEvent {
    let (len, v) = piece;
    ScoreEvent {
        id: String::new(),
        kind,
        voice,
        staff,
        tick,
        duration: *len,
        note_type: Some(v.1.to_string()),
        dots: v.2,
        tuplet: v.3.then_some(Tuplet { actual: 3, normal: 2, start: false, stop: false }),
        grace: false,
        cue: false,
        measure_rest: false,
        notes,
        articulations: Vec::new(),
        slur_start: false,
        slur_stop: false,
        lyrics: Vec::new(),
    }
}

/// Write one voice into the measures: chords split at barlines (tied) and
/// gaps filled with rests, so every measure the voice touches adds up. `fill`
/// also writes whole-measure rests where the voice is silent throughout (the
/// main voice of each staff).
fn write_voice(out: &mut [PartMeasure], measures: &[MeasureInfo], chords: &[VoiceChord], staff: u8, voice: u8, fill: bool) {
    let mut used = vec![false; measures.len()];
    let mut cursor = 0 as Ticks; // end of the last written chord
    let rest = |out: &mut [PartMeasure], from: Ticks, to: Ticks, used: &mut [bool]| {
        let mut t = from;
        while t < to {
            let m = measure_at(measures, t);
            let ms = &measures[m];
            let seg_end = to.min(ms.start + ms.duration);
            for p in pieces(t - ms.start, seg_end - t) {
                out[m].events.push(event(EventKind::Rest, voice, staff, t - ms.start, &p, Vec::new()));
                t += p.0;
            }
            used[m] = true;
            t = seg_end;
        }
    };
    for c in chords {
        let start = c.start.max(cursor);
        if start >= c.end {
            continue;
        }
        if start > cursor {
            rest(out, cursor, start, &mut used);
        }
        let mut t = start;
        let mut first_piece = true;
        while t < c.end {
            let m = measure_at(measures, t);
            let ms = &measures[m];
            let seg_end = c.end.min(ms.start + ms.duration);
            let parts = pieces(t - ms.start, seg_end - t);
            let count = parts.len();
            for (pi, p) in parts.into_iter().enumerate() {
                let last_piece = seg_end == c.end && pi + 1 == count;
                let notes = c
                    .notes
                    .iter()
                    .map(|&(midi, vel)| ScoreNote {
                        id: String::new(),
                        pitch: spell(midi, ms.key),
                        tie_start: !last_piece,
                        tie_stop: !first_piece,
                        velocity: first_piece.then_some(vel),
                    })
                    .collect();
                out[m].events.push(event(EventKind::Note, voice, staff, t - ms.start, &p, notes));
                t += p.0;
                first_piece = false;
            }
            used[m] = true;
            t = seg_end;
        }
        cursor = c.end;
    }
    // Close the voice to the end of its last measure, and fill empty measures for the main voice.
    if let Some(last) = measures.get(measure_at(measures, (cursor - 1).max(0))) {
        let bar = last.start + last.duration;
        if cursor > 0 && cursor < bar {
            rest(out, cursor, bar, &mut used);
        }
    }
    if fill {
        for (m, ms) in measures.iter().enumerate() {
            if !used[m] {
                let mut e = event(EventKind::Rest, voice, staff, 0, &(ms.duration, &VALUES[0]), Vec::new());
                e.measure_rest = true;
                e.note_type = None;
                out[m].events.push(e);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::timeline::{expected_sequence, performance_order, PartSelection};
    use voiceloop_project::smf::{SmfPedal, SmfTrack};

    const TPB: u64 = 480;

    fn note(beat: f64, beats: f64, key: u8) -> SmfNote {
        SmfNote { tick: (beat * TPB as f64) as u64, duration: (beats * TPB as f64) as u64, key, velocity: 90, channel: 0 }
    }

    fn file(tracks: Vec<SmfTrack>) -> SmfFile {
        SmfFile {
            format: 1,
            ticks_per_beat: TPB as u16,
            tempos: vec![(0, 600_000)],
            time_signatures: vec![(0, 4, 4)],
            key_signatures: vec![],
            markers: vec![(0, "Intro".into()), (TPB * 8, "Theme".into())],
            tracks,
        }
    }

    fn track(name: &str, notes: Vec<SmfNote>) -> SmfTrack {
        SmfTrack { name: name.into(), notes, pedals: vec![], program: None }
    }

    /// Every voice of every staff adds up to whole measures where it appears.
    fn assert_measures_add_up(score: &Score) {
        for (mi, (m, pm)) in score.measures.iter().zip(&score.parts[0].measures).enumerate() {
            let mut sums: BTreeMap<u8, Ticks> = BTreeMap::new();
            for e in &pm.events {
                *sums.entry(e.voice).or_default() += e.duration;
            }
            for (v, sum) in sums {
                assert_eq!(sum, m.duration, "measure {mi} voice {v}");
            }
        }
    }

    #[test]
    fn two_named_tracks_become_two_hands_with_ties_markers_and_tempo() {
        let rh = track("Right Hand", vec![note(0.0, 1.0, 76), note(1.0, 1.0, 74), note(2.0, 4.0, 72)]); // last crosses the barline
        let lh = track("Left Hand", vec![note(0.0, 4.0, 45), note(4.0, 4.0, 41)]);
        let out = import_smf(&file(vec![track("Conductor", vec![]), rh, lh])).unwrap();
        let s = &out.score;
        assert_eq!(s.metadata.source_format, "midi");
        assert_eq!(s.measures.len(), 2);
        assert_eq!(s.parts[0].staves, 2);
        assert!((s.tempo[0].qpm - 100.0).abs() < 1e-9);
        assert_eq!(s.markers[1], Marker { tick: 8 * TICKS_PER_QUARTER, text: "Theme".into() });
        assert_measures_add_up(s);
        let staff_of = |midi: i32| {
            s.parts[0].measures.iter().flat_map(|m| &m.events).find(|e| e.notes.iter().any(|n| n.pitch.midi() == midi)).unwrap().staff
        };
        assert_eq!((staff_of(76), staff_of(72), staff_of(45), staff_of(41)), (1, 1, 2, 2));
        // C5 is tied over the barline: one attack in the expected sequence.
        let occ = performance_order(&s.measures);
        let seq = expected_sequence(s, &PartSelection { part_id: PIANO_PART_ID.into(), ..Default::default() }, &occ);
        let attacks: Vec<i32> = seq.events.iter().flat_map(|e| e.pitches.clone()).collect();
        assert_eq!(attacks.iter().filter(|&&p| p == 72).count(), 1);
        assert_eq!(s.note_count(), 5);
        assert!(out.warnings.iter().all(|w| w.code != "handsGuessed"));
    }

    #[test]
    fn one_track_is_split_by_voice_separation_not_middle_c() {
        // LH: A2 E3 A3 broken chords; RH melody that dips to B3 (below middle C) while the LH stays low.
        let mut notes = Vec::new();
        for bar in 0..4 {
            let b = bar as f64 * 4.0;
            for (i, k) in [45u8, 52, 57, 52].iter().enumerate() {
                notes.push(note(b + i as f64, 1.0, *k));
            }
            let melody = [76u8, 72, 64, 59][bar];
            notes.push(note(b, 2.0, melody));
            notes.push(note(b + 2.0, 2.0, melody + 2));
        }
        let out = import_smf(&file(vec![track("Piano", notes)])).unwrap();
        let events: Vec<&ScoreEvent> = out.score.parts[0].measures.iter().flat_map(|m| &m.events).filter(|e| e.kind == EventKind::Note).collect();
        let hand = |midi: i32| events.iter().find(|e| e.notes.iter().any(|n| n.pitch.midi() == midi)).unwrap().staff;
        for k in [45, 52, 57] {
            assert_eq!(hand(k), 2, "accompaniment {k} in the left hand");
        }
        for k in [76, 72, 64, 59, 61] {
            assert_eq!(hand(k), 1, "melody {k} in the right hand");
        }
        assert!(out.warnings.iter().any(|w| w.code == "handsGuessed"));
        assert_measures_add_up(&out.score);
    }

    #[test]
    fn off_grid_notes_are_quantized_and_reported() {
        let mut n = note(0.0, 1.0, 60);
        n.tick += 7; // a human-played note slightly late
        let out = import_smf(&file(vec![track("RH", vec![n, note(1.0, 1.0, 62)])])).unwrap();
        assert!(out.warnings.iter().any(|w| w.code == "quantized"));
        let first = out.score.parts[0].measures[0].events.iter().find(|e| e.kind == EventKind::Note).unwrap();
        assert_eq!((first.tick, first.duration), (0, TICKS_PER_QUARTER));
    }

    #[test]
    fn spelling_follows_the_key() {
        let k = |fifths| KeySignature { fifths, mode: KeyMode::Major };
        assert_eq!(spell(66, k(1)), Pitch { step: 'F', alter: 1, octave: 4 });
        assert_eq!(spell(70, k(-1)), Pitch { step: 'B', alter: -1, octave: 4 });
        assert_eq!(spell(65, k(6)), Pitch { step: 'E', alter: 1, octave: 4 }, "E♯ in F♯ major");
        assert_eq!(spell(71, k(-7)), Pitch { step: 'C', alter: -1, octave: 5 }, "C♭ in C♭ major");
        assert_eq!(spell(61, k(0)), Pitch { step: 'C', alter: 1, octave: 4 });
        assert_eq!(spell(61, k(-3)), Pitch { step: 'D', alter: -1, octave: 4 });
        for m in 21u8..=108 {
            for f in -7..=7 {
                assert_eq!(spell(m, k(f)).midi(), m as i32, "midi {m} fifths {f}");
            }
        }
    }

    #[test]
    fn key_is_estimated_when_the_file_has_none() {
        let a_minor: Vec<HandNote> = [57u8, 59, 60, 62, 64, 65, 67, 69, 64, 57, 60, 64]
            .iter()
            .enumerate()
            .map(|(i, &m)| HandNote { start: i as Ticks * 100, end: i as Ticks * 100 + if m % 12 == 9 { 400 } else { 100 }, midi: m, velocity: 80, staff: 1 })
            .collect();
        let k = estimate_key(&a_minor);
        assert_eq!(k.fifths, 0);
        let g: Vec<HandNote> = [55u8, 59, 62, 66, 67, 71, 74, 66, 55]
            .iter()
            .enumerate()
            .map(|(i, &m)| HandNote { start: i as Ticks, end: i as Ticks + 10, midi: m, velocity: 80, staff: 1 })
            .collect();
        assert_eq!(estimate_key(&g).fifths, 1);
    }

    #[test]
    fn pedal_becomes_directions_and_drums_are_dropped() {
        let mut t = track("Piano", vec![note(0.0, 1.0, 60), note(1.0, 1.0, 64)]);
        t.pedals = vec![SmfPedal { tick: 0, channel: 0, down: true }, SmfPedal { tick: TPB * 2, channel: 0, down: false }];
        let mut drums = note(0.0, 0.5, 36);
        drums.channel = 9;
        let out = import_smf(&file(vec![t, track("Drums", vec![drums])])).unwrap();
        let dirs = &out.score.parts[0].measures[0].directions;
        assert_eq!(dirs.len(), 2);
        assert_eq!(dirs[0].kind, DirectionKind::Pedal("down".into()));
        assert_eq!(out.score.unsupported[0].kind, "unpitched");
        assert_eq!(out.score.note_count(), 2);
    }

    #[test]
    fn meter_changes_and_format_0_channels() {
        let mut f = file(vec![]);
        f.format = 0;
        f.time_signatures = vec![(0, 3, 4), (TPB * 3, 6, 8)];
        let mut low = note(0.0, 3.0, 43);
        low.channel = 1;
        f.tracks = vec![track("", vec![note(0.0, 3.0, 79), low, note(3.0, 3.0, 81)])];
        let out = import_smf(&f).unwrap();
        let s = &out.score;
        assert_eq!(s.measures[0].time, TimeSignature { beats: 3, beat_type: 4 });
        assert_eq!(s.measures[1].time, TimeSignature { beats: 6, beat_type: 8 });
        assert_measures_add_up(s);
        let lh: Vec<_> = s.parts[0].measures[0].events.iter().filter(|e| e.staff == 2 && e.kind == EventKind::Note).collect();
        assert_eq!(lh[0].notes[0].pitch.midi(), 43);
    }

    #[test]
    fn library_imports_a_written_midi_file() {
        use voiceloop_project::smf::{encode_smf, SmfEvent, SmfMessage, SmfSong};
        let ev = |tick, message| SmfEvent { tick, channel: 0, message };
        let bytes = encode_smf(&SmfSong {
            ticks_per_beat: 480,
            bpm: 72.0,
            time_signature: (4, 4),
            name: "Little Tune".into(),
            track_name: "Piano".into(),
            events: vec![
                ev(0, SmfMessage::NoteOn { key: 60, velocity: 100 }),
                ev(480, SmfMessage::NoteOff { key: 60 }),
                ev(480, SmfMessage::NoteOn { key: 64, velocity: 100 }),
                ev(960, SmfMessage::NoteOff { key: 64 }),
            ],
        })
        .unwrap();
        let dir = std::env::temp_dir().join(format!("vl-midi-import-{}", std::process::id()));
        let lib = crate::library::MusicLibrary::open(&dir).unwrap();
        let report = lib.import_bytes("little-tune.mid", &bytes);
        assert_eq!(report.status, crate::library::ImportStatus::Imported, "{report:?}");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
