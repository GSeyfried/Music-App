//! From the written score to what is performed: repeat expansion, the tempo
//! map, and the expected event sequence a performance is compared against.

use serde::{Deserialize, Serialize};

use crate::model::*;

/// One performed pass through a written measure.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MeasureOccurrence {
    /// Position in the performance (0-based).
    pub order: u32,
    /// Written measure ([`MeasureInfo::index`]).
    pub measure: u32,
    /// Which time this measure is played (1-based).
    pub pass: u16,
    /// Start on the performance timeline.
    pub start: Ticks,
    pub duration: Ticks,
}

/// Expand repeats and alternate endings into the order measures are played.
///
/// Rules: a backward repeat jumps to the most recent forward repeat (or the
/// start, or the measure after the previous backward repeat) until the section
/// has been played `repeat_end` times. A measure inside an ending is played
/// only on the passes it lists. D.C./D.S./coda are not followed (see
/// `Score::unsupported`).
pub fn performance_order(measures: &[MeasureInfo]) -> Vec<MeasureOccurrence> {
    let n = measures.len();
    let mut out = Vec::with_capacity(n);
    let mut times_played = vec![0u16; n];
    let mut jumps = vec![0u8; n];
    let mut section_start = 0usize;
    let mut pass: u8 = 1;
    let mut i = 0usize;
    let mut start: Ticks = 0;
    let limit = n * 32 + 16;
    while i < n && out.len() < limit {
        let m = &measures[i];
        if m.repeat_start && pass == 1 && jumps[i] == 0 {
            section_start = i;
        }
        if let Some(endings) = &m.ending {
            if !endings.contains(&pass) {
                // Not this pass's ending. If this was the last ending of the section, the
                // section is over: continue after it with pass 1.
                i += 1;
                continue;
            }
        } else if pass > 1 && i > section_start && measures[i - 1].ending.is_some() {
            // Left the endings after the last pass.
            pass = 1;
            section_start = i;
        }
        times_played[i] += 1;
        out.push(MeasureOccurrence {
            order: out.len() as u32,
            measure: m.index,
            pass: times_played[i],
            start,
            duration: m.duration,
        });
        start += m.duration;
        if let Some(total) = m.repeat_end {
            if jumps[i] + 1 < total {
                jumps[i] += 1;
                pass += 1;
                i = section_start;
                continue;
            }
            jumps[i] = 0;
            // A later ending (2nd time) may still follow; otherwise the section ends here.
            let ending_follows = measures.get(i + 1).is_some_and(|x| x.ending.is_some()) && m.ending.is_some();
            if !ending_follows {
                pass = 1;
                section_start = i + 1;
            }
        }
        i += 1;
    }
    out
}

/// Piecewise-constant tempo over the written timeline.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TempoMap {
    /// (written tick, quarter notes per minute), sorted, first at tick 0.
    pub marks: Vec<(Ticks, f64)>,
}

impl TempoMap {
    pub fn of(score: &Score) -> Self {
        let mut marks: Vec<(Ticks, f64)> = score.tempo.iter().map(|t| (t.tick, t.qpm)).collect();
        if marks.first().is_none_or(|m| m.0 > 0) {
            let first = marks.first().map(|m| m.1).unwrap_or(DEFAULT_QPM);
            marks.insert(0, (0, first));
        }
        Self { marks }
    }

    pub fn qpm_at(&self, tick: Ticks) -> f64 {
        self.marks.iter().take_while(|m| m.0 <= tick).last().map(|m| m.1).unwrap_or(DEFAULT_QPM)
    }

    /// Seconds for `ticks` played starting at written `tick` (tempo changes inside are honoured).
    pub fn seconds(&self, tick: Ticks, ticks: Ticks) -> f64 {
        let mut t = tick;
        let end = tick + ticks;
        let mut s = 0.0;
        while t < end {
            let qpm = self.qpm_at(t);
            let next = self.marks.iter().map(|m| m.0).find(|&m| m > t).unwrap_or(Ticks::MAX).min(end);
            s += (next - t) as f64 / TICKS_PER_QUARTER as f64 * 60.0 / qpm;
            t = next;
        }
        s
    }
}

/// Which notes of a part the performer is expected to play.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
#[derive(Default)]
pub struct PartSelection {
    pub part_id: String,
    /// Only this staff (1-based); `None` = all staves.
    pub staff: Option<u8>,
    /// Only this voice; `None` = all voices.
    pub voice: Option<u8>,
    /// Keep only the highest note of each onset (a melody line from chords).
    pub top_line_only: bool,
}


/// One moment the performer must attack: a note or a chord (several voices
/// starting together are merged).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpectedEvent {
    /// Position in the expected sequence.
    pub index: u32,
    /// Measure occurrence it belongs to ([`MeasureOccurrence::order`]).
    pub occurrence: u32,
    /// Written measure index.
    pub measure: u32,
    /// Offset within the measure.
    pub tick_in_measure: Ticks,
    /// Position on the performance timeline.
    pub tick: Ticks,
    /// Longest sounding duration among its notes, ties included.
    pub duration: Ticks,
    /// Nominal time at the score's tempo (seconds from the start of the performance).
    pub time: f64,
    /// Sounding MIDI notes, ascending.
    pub pitches: Vec<i32>,
    /// [`ScoreEvent::id`]s drawn for this moment.
    pub event_ids: Vec<String>,
    /// [`ScoreNote::id`]s attacked here (for highlighting note heads).
    pub note_ids: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpectedSequence {
    pub events: Vec<ExpectedEvent>,
    pub occurrences: Vec<MeasureOccurrence>,
}

/// Build the expected sequence for `sel` over `occurrences` (the whole
/// performance, or a slice of it for loop practice).
pub fn expected_sequence(score: &Score, sel: &PartSelection, occurrences: &[MeasureOccurrence]) -> ExpectedSequence {
    let Some(part) = score.part(&sel.part_id).or_else(|| score.parts.first()) else {
        return ExpectedSequence { events: Vec::new(), occurrences: occurrences.to_vec() };
    };
    let tempo = TempoMap::of(score);
    let mut events: Vec<ExpectedEvent> = Vec::new();
    // Sounding pitch → index of the event whose tied note is still sounding.
    let mut tie_open: Vec<(i32, usize, Ticks)> = Vec::new();
    let mut seconds_at_occ = 0.0;
    let base = occurrences.first().map(|o| o.start).unwrap_or(0);
    for occ in occurrences {
        let info = &score.measures[occ.measure as usize];
        let pm = &part.measures[occ.measure as usize];
        let mut chosen: Vec<&ScoreEvent> = pm
            .events
            .iter()
            .filter(|e| e.kind == EventKind::Note && !e.grace && !e.cue)
            .filter(|e| sel.staff.is_none_or(|s| e.staff == s))
            .filter(|e| sel.voice.is_none_or(|v| e.voice == v))
            .collect();
        chosen.sort_by_key(|e| (e.tick, e.voice));
        let mut k = 0;
        while k < chosen.len() {
            let tick = chosen[k].tick;
            let group: Vec<&ScoreEvent> = chosen[k..].iter().take_while(|e| e.tick == tick).copied().collect();
            k += group.len();
            let mut pitches = Vec::new();
            let mut note_ids = Vec::new();
            let mut event_ids = Vec::new();
            let mut duration: Ticks = 0;
            let abs = occ.start - base + tick;
            for e in &group {
                event_ids.push(e.id.clone());
                for n in &e.notes {
                    let p = part.sounding_midi(&n.pitch);
                    if n.tie_stop {
                        // Continuation: lengthen the event that attacked this pitch.
                        if let Some(pos) = tie_open.iter().position(|t| t.0 == p) {
                            let (_, idx, attack_tick) = tie_open[pos];
                            let end = abs + e.duration;
                            let ev = &mut events[idx];
                            ev.duration = ev.duration.max(end - attack_tick);
                            if !n.tie_start {
                                tie_open.remove(pos);
                            }
                            continue;
                        }
                        // A tie into a measure we did not include (loop start): attack it here.
                    }
                    pitches.push(p);
                    note_ids.push(n.id.clone());
                    duration = duration.max(e.duration);
                }
            }
            if pitches.is_empty() {
                continue;
            }
            let mut order: Vec<usize> = (0..pitches.len()).collect();
            order.sort_by_key(|&i| pitches[i]);
            let mut pitches: Vec<i32> = order.iter().map(|&i| pitches[i]).collect();
            let mut note_ids: Vec<String> = order.iter().map(|&i| note_ids[i].clone()).collect();
            pitches.dedup();
            if sel.top_line_only && pitches.len() > 1 {
                let top = *pitches.last().unwrap_or(&0);
                pitches = vec![top];
                note_ids = note_ids.split_off(note_ids.len() - 1);
            }
            let idx = events.len();
            for e in &group {
                for n in &e.notes {
                    if n.tie_start && !n.tie_stop {
                        let p = part.sounding_midi(&n.pitch);
                        tie_open.retain(|t| t.0 != p);
                        tie_open.push((p, idx, abs));
                    }
                }
            }
            let time = seconds_at_occ + tempo.seconds(info.start, tick);
            events.push(ExpectedEvent {
                index: idx as u32,
                occurrence: occ.order,
                measure: occ.measure,
                tick_in_measure: tick,
                tick: abs,
                duration,
                time,
                pitches,
                event_ids,
                note_ids,
            });
        }
        seconds_at_occ += tempo.seconds(info.start, info.duration);
    }
    ExpectedSequence { events, occurrences: occurrences.to_vec() }
}

/// Occurrences whose written measure lies in `first..=last` (loop practice
/// keeps repeats inside the range).
pub fn occurrences_in_range(all: &[MeasureOccurrence], first: u32, last: u32) -> Vec<MeasureOccurrence> {
    // Take the first contiguous run that covers the range, so a repeated
    // section is practised once, not every time it recurs.
    let Some(begin) = all.iter().position(|o| o.measure == first) else { return Vec::new() };
    let mut out = Vec::new();
    for o in &all[begin..] {
        if o.measure < first || o.measure > last {
            break;
        }
        out.push(*o);
        if o.measure == last && all.get(o.order as usize + 1).is_none_or(|n| n.measure <= first || n.measure > last) {
            break;
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn m(index: u32) -> MeasureInfo {
        MeasureInfo {
            index,
            number: (index + 1).to_string(),
            start: index as Ticks * 4 * TICKS_PER_QUARTER,
            duration: 4 * TICKS_PER_QUARTER,
            time: TimeSignature::COMMON,
            key: KeySignature::default(),
            implicit: false,
            repeat_start: false,
            repeat_end: None,
            ending: None,
            new_system: false,
            end_bar: None,
        }
    }

    fn order(ms: &[MeasureInfo]) -> Vec<u32> {
        performance_order(ms).iter().map(|o| o.measure).collect()
    }

    #[test]
    fn straight_through() {
        let ms: Vec<_> = (0..3).map(m).collect();
        assert_eq!(order(&ms), vec![0, 1, 2]);
    }

    #[test]
    fn simple_repeat_from_start() {
        let mut ms: Vec<_> = (0..3).map(m).collect();
        ms[1].repeat_end = Some(2);
        assert_eq!(order(&ms), vec![0, 1, 0, 1, 2]);
        let occ = performance_order(&ms);
        assert_eq!(occ[2].pass, 2);
        assert_eq!(occ[4].start, 4 * 4 * TICKS_PER_QUARTER);
    }

    #[test]
    fn forward_repeat_and_three_times() {
        let mut ms: Vec<_> = (0..4).map(m).collect();
        ms[1].repeat_start = true;
        ms[2].repeat_end = Some(3);
        assert_eq!(order(&ms), vec![0, 1, 2, 1, 2, 1, 2, 3]);
    }

    #[test]
    fn first_and_second_endings() {
        // | 0 |: 1 | 2 |1. 3 :|2. 4 | 5 |
        let mut ms: Vec<_> = (0..6).map(m).collect();
        ms[1].repeat_start = true;
        ms[3].ending = Some(vec![1]);
        ms[3].repeat_end = Some(2);
        ms[4].ending = Some(vec![2]);
        assert_eq!(order(&ms), vec![0, 1, 2, 3, 1, 2, 4, 5]);
    }

    #[test]
    fn two_consecutive_repeated_sections() {
        // |: 0 | 1 :|: 2 | 3 :| 4
        let mut ms: Vec<_> = (0..5).map(m).collect();
        ms[0].repeat_start = true;
        ms[1].repeat_end = Some(2);
        ms[2].repeat_start = true;
        ms[3].repeat_end = Some(2);
        assert_eq!(order(&ms), vec![0, 1, 0, 1, 2, 3, 2, 3, 4]);
    }

    #[test]
    fn backward_repeat_without_forward_after_earlier_section() {
        // |: 0 :| 1 | 2 :|   → second section starts after the first one's end.
        let mut ms: Vec<_> = (0..3).map(m).collect();
        ms[0].repeat_start = true;
        ms[0].repeat_end = Some(2);
        ms[2].repeat_end = Some(2);
        assert_eq!(order(&ms), vec![0, 0, 1, 2, 1, 2]);
    }

    #[test]
    fn range_slice_keeps_inner_repeat_once() {
        let mut ms: Vec<_> = (0..4).map(m).collect();
        ms[2].repeat_end = Some(2);
        let all = performance_order(&ms);
        assert_eq!(all.iter().map(|o| o.measure).collect::<Vec<_>>(), vec![0, 1, 2, 0, 1, 2, 3]);
        let r: Vec<u32> = occurrences_in_range(&all, 1, 2).iter().map(|o| o.measure).collect();
        assert_eq!(r, vec![1, 2]);
    }

    #[test]
    fn tempo_map_seconds() {
        let score = Score {
            format_version: 1,
            metadata: ScoreMetadata::default(),
            measures: vec![],
            parts: vec![],
            tempo: vec![
                TempoMark { tick: 0, qpm: 60.0, text: None },
                TempoMark { tick: 4 * TICKS_PER_QUARTER, qpm: 120.0, text: None },
            ],
            unsupported: vec![],
            markers: vec![],
        };
        let t = TempoMap::of(&score);
        assert!((t.seconds(0, 4 * TICKS_PER_QUARTER) - 4.0).abs() < 1e-9);
        assert!((t.seconds(2 * TICKS_PER_QUARTER, 4 * TICKS_PER_QUARTER) - 3.0).abs() < 1e-9);
    }
}
