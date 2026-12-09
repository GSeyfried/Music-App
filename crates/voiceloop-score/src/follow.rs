//! Live score following.
//!
//! **Free following** keeps an online weighted alignment between everything
//! played so far and the whole expected sequence: one dynamic-programming
//! row, updated per performed onset. `row[j]` is the cheapest explanation of
//! the performance that ends having consumed the first `j` expected events.
//! Each step chooses between
//!
//! - *match* (`row[j-1]` + pitch cost: 0 right note, `wrong` for a wrong one),
//! - *extra* (`row[j]` + `extra`: the onset is not in the score),
//! - *skip* (`new[j-1]` + `skip`: an expected event was left out),
//! - *jump* (best of the old row + `jump`, only onto a right note: a restart
//!   or a repositioning anywhere in the piece),
//!
//! plus a small timing term that compares the inter-onset time with the
//! score's, scaled by the tempo the player is actually taking. The row is a
//! few thousand floats; an update is O(n) and runs per note, not per frame.
//!
//! The displayed cursor is deliberately more conservative than the row's
//! minimum: it moves forward up to `local_ahead` events freely, and anywhere
//! else (a jump back, a skipped passage) only when that position beats the
//! local best by `jump_margin`. Confidence is the margin between the chosen
//! position and the best competing one.
//!
//! **Wait mode** is a strict state machine on the same expected sequence:
//! the cursor advances only when the current note (or every tone of the
//! current chord, for polyphonic input) is played.
//!
//! The live marks are provisional. The final evaluation ([`crate::evaluate`])
//! re-aligns each pass offline.

use serde::{Deserialize, Serialize};

use crate::perf::{InputSource, PerfKind, PerformanceEvent};
use crate::timeline::ExpectedEvent;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FollowMode {
    /// Follow at the player's tempo, tolerate mistakes.
    Follow,
    /// Advance only on the right note or chord.
    Wait,
}

/// How one performed onset (one note, or a chord gathered from MIDI) is compared with a chord.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ChordRule {
    /// Any chord tone counts (monophonic input against a chord).
    Any,
    /// Only the highest tone counts (a melody line).
    Top,
    /// Every tone is needed (polyphonic input).
    All,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct FollowConfig {
    pub mode: FollowMode,
    /// `None`: `Any` for the microphone, `All` for MIDI.
    pub chord_rule: Option<ChordRule>,
    /// A note an octave (or two) away counts as right, at `cost_octave` (singers in another register).
    pub octave_tolerant: bool,
    /// Semitones added to every expected pitch (e.g. singing a part in another key).
    pub transpose: i32,
    pub cost_wrong: f32,
    pub cost_extra: f32,
    pub cost_skip: f32,
    pub cost_jump: f32,
    /// Jumping to the first event of the selection (starting over) costs this instead.
    pub cost_restart: f32,
    /// Jumping to the first event of a measure costs this instead.
    pub cost_jump_measure: f32,
    pub cost_octave: f32,
    /// Weight of the inter-onset timing term (0 disables it).
    pub timing_weight: f32,
    /// A silence longer than this is a pause: no timing cost and no tempo update across it.
    pub pause_seconds: f32,
    /// Onsets below this confidence are recorded but do not move the alignment.
    pub min_confidence: f32,
    /// A non-local cursor move needs this much lower cost than the best local position.
    pub jump_margin: f32,
    /// The cursor may move forward this many events without needing `jump_margin`.
    pub local_ahead: u32,
    /// A jump is also accepted, with any margin, once this many right notes in a row support it.
    pub jump_streak: u16,
    /// A jump *back* (restart) is easy only after a pause at least this long before
    /// the notes that prove it; without one it needs `backward_margin_factor` × `jump_margin`.
    /// Repeated material (AABA forms) otherwise invites false restarts.
    pub restart_pause_seconds: f32,
    pub backward_margin_factor: f32,
    /// MIDI notes starting within this window form one chord onset (ms).
    pub chord_window_ms: f32,
    /// Loop practice: after the last event, start again from the first.
    pub loop_enabled: bool,
    /// Keys the player uses as Play along controls (back, forward, pause,
    /// loop; REQUESTS #5). Notes on these keys from a keyboard (not the
    /// microphone) are ignored: never extra, never wrong. −1 = unused.
    pub control_notes: [i32; 4],
}

impl FollowConfig {
    fn is_control(&self, note: i32, source: InputSource) -> bool {
        source != InputSource::Microphone && self.control_notes.contains(&note)
    }
}

impl Default for FollowConfig {
    fn default() -> Self {
        Self {
            mode: FollowMode::Follow,
            chord_rule: None,
            octave_tolerant: false,
            transpose: 0,
            cost_wrong: 1.0,
            cost_extra: 0.7,
            cost_skip: 0.8,
            cost_jump: 3.5,
            cost_restart: 1.5,
            cost_jump_measure: 2.5,
            cost_octave: 0.25,
            timing_weight: 0.35,
            pause_seconds: 2.0,
            min_confidence: 0.35,
            jump_margin: 1.2,
            local_ahead: 3,
            jump_streak: 3,
            restart_pause_seconds: 0.7,
            backward_margin_factor: 2.5,
            chord_window_ms: 90.0,
            loop_enabled: false,
            control_notes: [-1; 4],
        }
    }
}

/// What the follower currently believes about an expected event.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LiveMark {
    Pending,
    Correct,
    /// Played, but the pitch was wrong.
    Wrong,
    /// Passed over without being played.
    Skipped,
}

/// How a performed onset was explained when it arrived.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LiveClass {
    Correct,
    Wrong,
    Extra,
    /// Too uncertain to use (low confidence).
    Ignored,
}

/// A performed onset as recorded (a note, or a chord gathered from MIDI).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerformedNote {
    /// Index in the session's performed list.
    pub index: u32,
    /// Source ids of the notes in this onset.
    pub ids: Vec<u64>,
    pub time: f64,
    /// Played MIDI notes, ascending.
    pub pitches: Vec<i32>,
    /// Measured pitch (fractional MIDI), microphone only; updated at note end.
    pub midi: Option<f32>,
    /// Seconds, when the note has ended.
    pub duration: Option<f64>,
    pub velocity: Option<f32>,
    pub confidence: f32,
    pub source: InputSource,
    pub live: LiveClass,
    /// Expected event it was aligned to live (correct or wrong).
    pub expected: Option<u32>,
    /// Practice pass it belongs to.
    pub pass: u32,
}

/// Sent after every onset (and on reposition/reset).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FollowUpdate {
    /// Index of the next expected event (== events.len() when the end is reached).
    pub cursor: u32,
    /// Last expected event the player was aligned to, if any.
    pub current: Option<u32>,
    /// 0..=1: how clearly the chosen position beats the alternatives.
    pub confidence: f32,
    /// Player's tempo / score tempo, once estimated.
    pub tempo_ratio: Option<f32>,
    pub pass: u32,
    /// The onset that caused this update.
    pub played: Option<PerformedNote>,
    /// Expected events whose mark changed.
    pub marks: Vec<(u32, LiveMark)>,
    /// The cursor moved somewhere other than forward (restart, jump).
    pub jumped: bool,
    /// The selection was played to its end (a loop pass, or the piece).
    pub pass_complete: bool,
    /// Wait mode: wrong tries on the current event.
    pub wrong_tries: u16,
    /// The previous onset, when this one changed how it is explained.
    pub revised: Option<PerformedNote>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Op {
    Start,
    Match,
    Wrong,
    Extra,
    Skip,
    Jump,
}

#[derive(Debug, Clone, Copy)]
struct Cell {
    cost: f32,
    op: Op,
    /// Time of the last aligned onset on this path (NaN: none).
    last_t: f64,
    /// Expected index of the last aligned onset on this path.
    last_j: u32,
    /// Right notes in a row at the end of this path.
    streak: u16,
}

const BLANK: Cell = Cell { cost: 0.0, op: Op::Start, last_t: f64::NAN, last_j: 0, streak: 0 };

/// A pass boundary: where a practice pass started in the performed list and the expected sequence.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PassStart {
    pub pass: u32,
    pub performed: u32,
    pub expected: u32,
    /// Why it started: "start", "loop", "jump", "reposition".
    pub reason: PassReason,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum PassReason {
    Start,
    Loop,
    Jump,
    Reposition,
}

struct ChordGather {
    start: f64,
    ids: Vec<u64>,
    pitches: Vec<i32>,
    midi: Option<f32>,
    velocity: Option<f32>,
    confidence: f32,
    source: InputSource,
}

pub struct ScoreFollower {
    config: FollowConfig,
    /// Expected pitch sets with `transpose` applied.
    targets: Vec<Vec<i32>>,
    /// Nominal seconds of each expected event.
    times: Vec<f64>,
    /// Cheaper jump target: first event of its measure occurrence.
    measure_start: Vec<bool>,
    row: Vec<Cell>,
    scratch: Vec<Cell>,
    /// Row before the last onset, to re-run it when that note is revised.
    undo: Option<(Vec<Cell>, usize, u32)>,
    cursor: usize,
    marks: Vec<LiveMark>,
    performed: Vec<PerformedNote>,
    passes: Vec<PassStart>,
    pass: u32,
    /// Recent (perf Δt / nominal Δt) ratios from consecutive local matches.
    ratios: Vec<f32>,
    gather: Option<ChordGather>,
    /// Wait mode: pitches struck since the current event became current and still held.
    struck: Vec<(i32, u64)>,
    held: Vec<(i32, u64)>,
    wrong_tries: u16,
    /// Id → performed index (for note offs and revisions).
    open: Vec<(u64, u32)>,
    updates: Vec<FollowUpdate>,
    confidence: f32,
    finished_pass: bool,
}

impl ScoreFollower {
    pub fn new(config: FollowConfig, expected: &[ExpectedEvent]) -> Self {
        let targets: Vec<Vec<i32>> =
            expected.iter().map(|e| e.pitches.iter().map(|p| p + config.transpose).collect()).collect();
        let n = targets.len();
        let mut f = Self {
            config,
            targets,
            times: expected.iter().map(|e| e.time).collect(),
            measure_start: expected
                .iter()
                .enumerate()
                .map(|(i, e)| i == 0 || expected[i - 1].occurrence != e.occurrence)
                .collect(),
            row: vec![BLANK; n + 1],
            scratch: vec![BLANK; n + 1],
            undo: None,
            cursor: 0,
            marks: vec![LiveMark::Pending; n],
            performed: Vec::with_capacity(512),
            passes: vec![PassStart { pass: 0, performed: 0, expected: 0, reason: PassReason::Start }],
            pass: 0,
            ratios: Vec::with_capacity(16),
            gather: None,
            struck: Vec::new(),
            held: Vec::new(),
            wrong_tries: 0,
            open: Vec::new(),
            updates: Vec::new(),
            confidence: 1.0,
            finished_pass: false,
        };
        f.reset_row(0);
        f
    }

    pub fn config(&self) -> &FollowConfig {
        &self.config
    }

    pub fn len(&self) -> usize {
        self.targets.len()
    }

    pub fn is_empty(&self) -> bool {
        self.targets.is_empty()
    }

    pub fn cursor(&self) -> usize {
        self.cursor
    }

    pub fn marks(&self) -> &[LiveMark] {
        &self.marks
    }

    pub fn performed(&self) -> &[PerformedNote] {
        &self.performed
    }

    pub fn passes(&self) -> &[PassStart] {
        &self.passes
    }

    pub fn tempo_ratio(&self) -> Option<f32> {
        (self.ratios.len() >= 2).then(|| median(&self.ratios))
    }

    pub fn drain_updates(&mut self) -> Vec<FollowUpdate> {
        std::mem::take(&mut self.updates)
    }

    fn reset_row(&mut self, start: usize) {
        let c = self.config;
        for (j, cell) in self.row.iter_mut().enumerate() {
            let cost = if j >= start { (j - start) as f32 * c.cost_skip } else { c.cost_jump };
            *cell = Cell { cost, op: Op::Start, last_t: f64::NAN, last_j: 0, streak: 0 };
        }
        self.cursor = start;
        self.undo = None;
        self.struck.clear();
        self.wrong_tries = 0;
    }

    fn new_pass(&mut self, reason: PassReason, start: usize) {
        self.pass += 1;
        self.passes.push(PassStart {
            pass: self.pass,
            performed: self.performed.len() as u32,
            expected: start as u32,
            reason,
        });
        for m in &mut self.marks[start..] {
            *m = LiveMark::Pending;
        }
    }

    /// Start a pass at expected event `start` that includes the last `earlier`
    /// recorded onsets (the right notes that led up to recognising the restart).
    fn restart_pass(&mut self, start: usize, earlier: usize, changed: &mut Vec<(u32, LiveMark)>) {
        let recent: Vec<usize> =
            (0..self.performed.len()).rev().filter(|&k| self.performed[k].live != LiveClass::Ignored).take(earlier).collect();
        let first_perf = recent.last().copied().unwrap_or(self.performed.len());
        self.pass += 1;
        self.passes.push(PassStart {
            pass: self.pass,
            performed: first_perf as u32,
            expected: start as u32,
            reason: PassReason::Jump,
        });
        for (m, mark) in self.marks[start..].iter_mut().enumerate() {
            if *mark != LiveMark::Pending {
                *mark = LiveMark::Pending;
                changed.push(((start + m) as u32, LiveMark::Pending));
            }
        }
        // Oldest first: they matched start, start+1, ...
        for (i, &k) in recent.iter().rev().enumerate() {
            let e = start + i;
            let p = &mut self.performed[k];
            p.pass = self.pass;
            p.live = LiveClass::Correct;
            p.expected = Some(e as u32);
            self.marks[e] = LiveMark::Correct;
            changed.push((e as u32, LiveMark::Correct));
        }
        self.ratios.clear();
    }

    /// Move the follower to expected event `index` (the user picked a measure).
    pub fn reposition(&mut self, index: usize) {
        let index = index.min(self.len());
        self.flush_gather();
        self.reset_row(index);
        self.new_pass(PassReason::Reposition, index);
        self.finished_pass = false;
        self.push_update(None, Vec::new(), true, false);
    }

    fn chord_rule(&self, source: InputSource) -> ChordRule {
        chord_rule(&self.config, source)
    }

    /// Feed one performance event. Updates are collected for [`Self::drain_updates`].
    pub fn push(&mut self, event: &PerformanceEvent) {
        if let PerfKind::NoteOn { note, .. } | PerfKind::NoteOff { note, .. } = &event.kind {
            if self.config.is_control(*note, event.source) {
                return;
            }
        }
        // A chord being gathered closes when a later note falls outside its window.
        if let Some(g) = &self.gather {
            if event.time - g.start > self.config.chord_window_ms as f64 / 1000.0 {
                self.flush_gather();
            }
        }
        match &event.kind {
            PerfKind::NoteOn { id, note, midi, velocity, confidence } => {
                self.held.retain(|h| h.0 != *note);
                self.held.push((*note, *id));
                let rule = self.chord_rule(event.source);
                if rule == ChordRule::All && self.config.mode == FollowMode::Wait {
                    // Waiting needs no window: judge the struck-and-held chord on every key.
                    self.struck.retain(|s| s.0 != *note);
                    self.struck.push((*note, *id));
                    self.judge_struck(event.time, *velocity);
                } else if rule == ChordRule::All {
                    match self.gather.as_mut() {
                        Some(g) => {
                            g.ids.push(*id);
                            if !g.pitches.contains(note) {
                                g.pitches.push(*note);
                            }
                            g.confidence = g.confidence.min(*confidence);
                        }
                        None => {
                            self.gather = Some(ChordGather {
                                start: event.time,
                                ids: vec![*id],
                                pitches: vec![*note],
                                midi: *midi,
                                velocity: *velocity,
                                confidence: *confidence,
                                source: event.source,
                            })
                        }
                    }
                } else {
                    let g = ChordGather {
                        start: event.time,
                        ids: vec![*id],
                        pitches: vec![*note],
                        midi: *midi,
                        velocity: *velocity,
                        confidence: *confidence,
                        source: event.source,
                    };
                    self.onset(g);
                }
            }
            PerfKind::ChordOn { id, notes, confidence } => {
                let g = ChordGather {
                    start: event.time,
                    ids: vec![*id],
                    pitches: notes.clone(),
                    midi: None,
                    velocity: None,
                    confidence: *confidence,
                    source: event.source,
                };
                self.onset(g);
            }
            PerfKind::NoteRevised { id, note, midi } => self.revise(*id, *note, *midi),
            PerfKind::NoteOff { id, note, midi, .. } => {
                self.held.retain(|h| h.1 != *id);
                self.struck.retain(|h| h.1 != *id);
                if let Some(&(_, idx)) = self.open.iter().find(|o| o.0 == *id) {
                    let p = &mut self.performed[idx as usize];
                    if p.duration.is_none() {
                        p.duration = Some((event.time - p.time).max(0.0));
                    }
                    if midi.is_some() && p.pitches.len() == 1 && p.pitches[0] == *note {
                        p.midi = *midi;
                    }
                    self.open.retain(|o| o.0 != *id);
                }
            }
            PerfKind::Pedal { .. } => {}
        }
    }

    /// Call periodically with the current input time so a gathered chord closes without a next note.
    pub fn tick(&mut self, now: f64) {
        if let Some(g) = &self.gather {
            if now - g.start > self.config.chord_window_ms as f64 / 1000.0 {
                self.flush_gather();
            }
        }
    }

    fn flush_gather(&mut self) {
        if let Some(g) = self.gather.take() {
            self.onset(g);
        }
    }

    /// Wait mode, polyphonic: judge the chord currently struck and held.
    fn judge_struck(&mut self, time: f64, velocity: Option<f32>) {
        if self.finished_pass {
            self.finished_pass = false;
        }
        let Some(target) = self.targets.get(self.cursor).cloned() else { return };
        let Some(newest) = self.struck.last().copied() else { return };
        let struck: Vec<i32> = self.struck.iter().map(|s| s.0).collect();
        let complete = target.iter().all(|t| struck.iter().any(|&s| self.same(s, *t)));
        let in_target = target.iter().any(|&t| self.same(newest.0, t));
        let chord = |pitches: Vec<i32>, ids: Vec<u64>| ChordGather {
            start: time,
            ids,
            pitches,
            midi: None,
            velocity,
            confidence: 1.0,
            source: InputSource::Midi,
        };
        if complete {
            let ids = self.struck.iter().map(|s| s.1).collect();
            self.wait_advance(chord(struck, ids));
        } else if !in_target {
            self.wrong_tries = self.wrong_tries.saturating_add(1);
            let j = self.cursor;
            let mut changed = Vec::new();
            if self.marks[j] == LiveMark::Pending {
                self.marks[j] = LiveMark::Wrong;
                changed.push((j as u32, LiveMark::Wrong));
            }
            let p = self.record(&chord(vec![newest.0], vec![newest.1]), LiveClass::Wrong, Some(j as u32));
            self.push_update(Some(p), changed, false, false);
        }
    }

    fn same(&self, played: i32, expected: i32) -> bool {
        played == expected || (self.config.octave_tolerant && (played - expected).rem_euclid(12) == 0)
    }

    /// (cost, is_right) of a performed pitch set against expected event `j`.
    fn pitch_cost(&self, played: &[i32], rule: ChordRule, source: InputSource, j: usize) -> (f32, bool) {
        pitch_cost(&self.config, played, &self.targets[j], rule, source == InputSource::Transcription)
    }

    fn timing_cost(&self, from: &Cell, j: usize, t: f64) -> f32 {
        let w = self.config.timing_weight;
        if w <= 0.0 || from.last_t.is_nan() {
            return 0.0;
        }
        let Some(ratio) = self.tempo_ratio() else { return 0.0 };
        let perf = t - from.last_t;
        let nominal = (self.times[j] - self.times[from.last_j as usize]) * ratio as f64;
        if perf <= 0.04 || nominal <= 0.04 || perf > self.config.pause_seconds as f64 {
            return 0.0;
        }
        let r = (perf / nominal).ln().abs() / std::f64::consts::LN_2;
        w * r.min(1.0) as f32
    }

    fn record(&mut self, g: &ChordGather, live: LiveClass, expected: Option<u32>) -> PerformedNote {
        let mut pitches = g.pitches.clone();
        pitches.sort_unstable();
        let p = PerformedNote {
            index: self.performed.len() as u32,
            ids: g.ids.clone(),
            time: g.start,
            pitches,
            midi: g.midi,
            duration: None,
            velocity: g.velocity,
            confidence: g.confidence,
            source: g.source,
            live,
            expected,
            pass: self.pass,
        };
        for id in &g.ids {
            self.open.push((*id, p.index));
        }
        if self.open.len() > 256 {
            self.open.drain(..128);
        }
        self.performed.push(p.clone());
        p
    }

    fn push_update(&mut self, played: Option<PerformedNote>, marks: Vec<(u32, LiveMark)>, jumped: bool, complete: bool) {
        self.updates.push(FollowUpdate {
            cursor: self.cursor as u32,
            current: (self.cursor > 0).then(|| self.cursor as u32 - 1),
            confidence: self.confidence,
            tempo_ratio: self.tempo_ratio(),
            pass: self.pass,
            played,
            marks,
            jumped,
            pass_complete: complete,
            wrong_tries: self.wrong_tries,
            revised: None,
        });
    }

    fn onset(&mut self, g: ChordGather) {
        if self.is_empty() {
            let p = self.record(&g, LiveClass::Extra, None);
            self.push_update(Some(p), Vec::new(), false, false);
            return;
        }
        if g.confidence < self.config.min_confidence {
            let p = self.record(&g, LiveClass::Ignored, None);
            self.push_update(Some(p), Vec::new(), false, false);
            return;
        }
        // A loop pass (or the piece) was finished: the next onset starts again at the top.
        if self.finished_pass {
            self.finished_pass = false;
            if self.config.loop_enabled {
                self.reset_row(0);
                self.new_pass(PassReason::Loop, 0);
            }
        }
        match self.config.mode {
            FollowMode::Follow => self.follow_onset(g),
            FollowMode::Wait => self.wait_onset(g),
        }
    }

    fn wait_onset(&mut self, g: ChordGather) {
        let j = self.cursor;
        if j >= self.len() {
            let p = self.record(&g, LiveClass::Extra, None);
            self.push_update(Some(p), Vec::new(), false, false);
            return;
        }
        let (_, right) = self.pitch_cost(&g.pitches, self.chord_rule(g.source), g.source, j);
        if right {
            self.wait_advance(g);
        } else {
            self.wrong_tries = self.wrong_tries.saturating_add(1);
            let mut changed = Vec::new();
            if self.marks[j] == LiveMark::Pending {
                self.marks[j] = LiveMark::Wrong;
                changed.push((j as u32, LiveMark::Wrong));
            }
            let p = self.record(&g, LiveClass::Wrong, Some(j as u32));
            self.push_update(Some(p), changed, false, false);
        }
    }

    fn wait_advance(&mut self, g: ChordGather) {
        let j = self.cursor;
        // A wrong try earlier still counts as "played wrong first"; keep that mark.
        let mark = if self.marks[j] == LiveMark::Wrong { LiveMark::Wrong } else { LiveMark::Correct };
        self.marks[j] = mark;
        if let Some(prev) = self.performed.iter().rev().find(|p| p.live == LiveClass::Correct && p.expected.is_some()) {
            let pj = prev.expected.unwrap_or(0) as usize;
            if pj + 1 == j {
                let perf = g.start - prev.time;
                let nominal = self.times[j] - self.times[pj];
                if perf > 0.04 && nominal > 0.04 && perf < self.config.pause_seconds as f64 {
                    push_ratio(&mut self.ratios, (perf / nominal) as f32);
                }
            }
        }
        let p = self.record(&g, LiveClass::Correct, Some(j as u32));
        self.cursor += 1;
        self.struck.clear();
        self.wrong_tries = 0;
        self.confidence = 1.0;
        let complete = self.cursor >= self.len();
        if complete {
            self.finished_pass = true;
            if self.config.loop_enabled {
                self.finished_pass = false;
                self.push_update(Some(p), vec![(j as u32, mark)], false, true);
                self.reset_row(0);
                self.new_pass(PassReason::Loop, 0);
                return;
            }
        }
        self.push_update(Some(p), vec![(j as u32, mark)], false, complete);
    }

    fn follow_onset(&mut self, g: ChordGather) {
        let rule = self.chord_rule(g.source);
        let before = (self.row.clone(), self.cursor, self.pass);
        self.step(&g.pitches, rule, g.source, g.start);
        let n = self.len();
        let c = self.config;
        // Choose the displayed position.
        let lo = self.cursor;
        let hi = (self.cursor + c.local_ahead as usize).min(n);
        let local = (lo..=hi).min_by(|&a, &b| self.row[a].cost.total_cmp(&self.row[b].cost)).unwrap_or(lo);
        let global = (0..=n).min_by(|&a, &b| self.row[a].cost.total_cmp(&self.row[b].cost)).unwrap_or(0);
        let mut chosen = local;
        let mut jumped = false;
        let best = self.row[global];
        // The streak rule (fast restarts) applies only while the local position is
        // failing: in repeated material both places match, and the local one wins.
        let streak_ok = best.streak >= c.jump_streak
            && best.cost + 1e-3 < self.row[local].cost
            && self.row[local].streak == 0;
        let backward = global < lo;
        let accept = if backward && !self.paused_before_run(best.streak, g.start) {
            best.cost + c.jump_margin * c.backward_margin_factor < self.row[local].cost
        } else {
            best.cost + c.jump_margin < self.row[local].cost || streak_ok
        };
        if global != local && accept {
            chosen = global;
            jumped = !(lo..=hi).contains(&global);
        }
        // A skip cell means the onset was consumed earlier on that path: treat as extra here.
        let op = self.row[chosen].op;
        let other = (0..=n)
            .filter(|&j| j + 1 < chosen || j > chosen + 1)
            .map(|j| self.row[j].cost)
            .fold(f32::INFINITY, f32::min);
        let margin = (other - self.row[chosen].cost).max(0.0);
        self.confidence = if other.is_finite() { 1.0 - (-margin).exp() } else { 1.0 };

        let mut changed = Vec::new();
        let revised = if matches!(op, Op::Match | Op::Wrong) && !jumped {
            self.revise_previous(&before.0, chosen, &mut changed)
        } else {
            None
        };
        let (class, expected) = match op {
            Op::Match | Op::Wrong | Op::Jump if chosen > 0 => {
                let j = chosen - 1;
                let backwards = chosen <= self.cursor;
                if jumped && backwards {
                    // A restart. The new pass begins where the run of right notes that
                    // proved it began; those notes are relabelled as right.
                    let run = (self.row[chosen].streak.max(1) as usize).min(chosen);
                    self.restart_pass(chosen - run, run - 1, &mut changed);
                } else {
                    // Forward (locally, or a jump ahead): what was passed over was skipped.
                    for k in self.cursor..j {
                        if self.marks[k] == LiveMark::Pending {
                            self.marks[k] = LiveMark::Skipped;
                            changed.push((k as u32, LiveMark::Skipped));
                        }
                    }
                }
                let mark = if op == Op::Wrong { LiveMark::Wrong } else { LiveMark::Correct };
                if self.marks[j] != mark {
                    self.marks[j] = mark;
                    changed.push((j as u32, mark));
                }
                // Tempo from consecutive right notes.
                if mark == LiveMark::Correct && !jumped {
                    if let Some(prev) =
                        self.performed.iter().rev().find(|p| p.live == LiveClass::Correct && p.expected.is_some())
                    {
                        let pj = prev.expected.unwrap_or(0) as usize;
                        if pj < j && j - pj <= 2 {
                            let perf = g.start - prev.time;
                            let nominal = self.times[j] - self.times[pj];
                            if perf > 0.04 && nominal > 0.04 && perf < c.pause_seconds as f64 {
                                push_ratio(&mut self.ratios, (perf / nominal) as f32);
                            }
                        }
                    }
                }
                self.cursor = chosen;
                (if op == Op::Wrong { LiveClass::Wrong } else { LiveClass::Correct }, Some(j as u32))
            }
            _ => {
                // Extra or wrong? When playing a wrong note *instead of* the next one
                // is nearly as likely as an inserted note, tell the player it was wrong
                // and keep waiting on that note; later notes settle which it was.
                let k = self.cursor;
                let ambiguous = chosen == k
                    && k < n
                    && self.row[k + 1].op == Op::Wrong
                    && self.row[k + 1].cost - self.row[k].cost <= (c.cost_wrong - c.cost_extra).max(0.0) + 0.05;
                if ambiguous {
                    if self.marks[k] == LiveMark::Pending {
                        self.marks[k] = LiveMark::Wrong;
                        changed.push((k as u32, LiveMark::Wrong));
                    }
                    (LiveClass::Wrong, Some(k as u32))
                } else {
                    (LiveClass::Extra, None)
                }
            }
        };
        let p = self.record(&g, class, expected);
        self.undo = Some((before.0, before.1, before.2));
        let complete = self.cursor >= n && class != LiveClass::Extra;
        if complete {
            self.finished_pass = true;
        }
        self.push_update(Some(p), changed, jumped, complete);
        if let (Some(r), Some(u)) = (revised, self.updates.last_mut()) {
            u.revised = Some(r);
        }
    }

    /// Was there a pause before the run of `run` onsets ending with the current one (at `now`)?
    fn paused_before_run(&self, run: u16, now: f64) -> bool {
        let used: Vec<&PerformedNote> = self.performed.iter().filter(|p| p.live != LiveClass::Ignored).collect();
        let earlier = (run.max(1) as usize).saturating_sub(1); // onsets of the run already recorded
        if used.len() < earlier + 1 {
            return true; // nothing before the run: a start, not a jump
        }
        let first = if earlier == 0 { now } else { used[used.len() - earlier].time };
        let before = used[used.len() - earlier - 1];
        let gap = first - (before.time + before.duration.unwrap_or(0.0));
        gap >= self.config.restart_pause_seconds as f64
    }

    /// One-step look-back: on the path that explains this onset, how was the
    /// previous onset explained? If differently from what was reported live,
    /// correct that note and its marks (e.g. "wrong" → it was right and a note
    /// was skipped before it).
    fn revise_previous(&mut self, prev_row: &[Cell], chosen: usize, changed: &mut Vec<(u32, LiveMark)>) -> Option<PerformedNote> {
        if chosen < 1 {
            return None;
        }
        let k = self.performed.iter().rposition(|p| p.live != LiveClass::Ignored)?;
        if self.performed[k].pass != self.pass {
            return None;
        }
        let prev = prev_row[chosen - 1];
        let (class, expected) = match prev.op {
            Op::Match | Op::Jump if chosen >= 2 => (LiveClass::Correct, Some(chosen as u32 - 2)),
            Op::Wrong if chosen >= 2 => (LiveClass::Wrong, Some(chosen as u32 - 2)),
            Op::Extra => (LiveClass::Extra, None),
            _ => return None,
        };
        let old = &self.performed[k];
        if old.live == class && old.expected == expected {
            return None;
        }
        if let Some(e) = old.expected {
            let e = e as usize;
            if self.marks[e] != LiveMark::Pending && Some(e as u32) != expected {
                self.marks[e] = LiveMark::Pending;
                changed.push((e as u32, LiveMark::Pending));
            }
        }
        if let Some(e) = expected {
            let mark = if class == LiveClass::Correct { LiveMark::Correct } else { LiveMark::Wrong };
            self.marks[e as usize] = mark;
            changed.push((e, mark));
        }
        let p = &mut self.performed[k];
        p.live = class;
        p.expected = expected;
        Some(p.clone())
    }

    /// One DP step for a performed onset.
    fn step(&mut self, played: &[i32], rule: ChordRule, source: InputSource, t: f64) {
        let n = self.len();
        let c = self.config;
        let best_old = self.row.iter().map(|x| x.cost).fold(f32::INFINITY, f32::min);
        let mut new = std::mem::take(&mut self.scratch);
        let old = &self.row;
        new[0] = Cell { cost: old[0].cost + c.cost_extra, op: Op::Extra, streak: 0, ..old[0] };
        for j in 1..=n {
            let e = j - 1;
            let (pc, right) = self.pitch_cost(played, rule, source, e);
            let from = old[j - 1];
            let timing = self.timing_cost(&from, e, t);
            let m = from.cost + pc + timing;
            let streak = if right && pc == 0.0 { from.streak.saturating_add(1) } else { 0 };
            let mut best =
                Cell { cost: m, op: if right { Op::Match } else { Op::Wrong }, last_t: t, last_j: e as u32, streak };
            let x = old[j].cost + c.cost_extra;
            if x < best.cost {
                best = Cell { cost: x, op: Op::Extra, streak: 0, ..old[j] };
            }
            let s = new[j - 1].cost + c.cost_skip;
            if s < best.cost {
                best = Cell { cost: s, op: Op::Skip, streak: 0, ..new[j - 1] };
            }
            if right && pc == 0.0 {
                let jump = if e == 0 {
                    c.cost_restart
                } else if self.measure_start[e] {
                    c.cost_jump_measure
                } else {
                    c.cost_jump
                };
                let jmp = best_old + jump;
                if jmp < best.cost {
                    best = Cell { cost: jmp, op: Op::Jump, last_t: t, last_j: e as u32, streak: 1 };
                }
            }
            new[j] = best;
        }
        // Keep the numbers small.
        let min = new.iter().map(|x| x.cost).fold(f32::INFINITY, f32::min);
        for x in new.iter_mut() {
            x.cost -= min;
        }
        self.scratch = std::mem::replace(&mut self.row, new);
    }

    /// The microphone corrected the pitch of its latest note: redo that step.
    fn revise(&mut self, id: u64, note: i32, midi: Option<f32>) {
        let Some(&(_, idx)) = self.open.iter().find(|o| o.0 == id) else { return };
        let last = self.performed.len() as u32 - 1;
        if idx != last || self.config.mode == FollowMode::Wait {
            // Only the newest onset can be re-run; older ones keep their label.
            if let Some(p) = self.performed.get_mut(idx as usize) {
                if p.pitches.len() == 1 {
                    p.pitches[0] = note;
                    p.midi = midi;
                }
            }
            return;
        }
        let Some((row, cursor, pass)) = self.undo.take() else { return };
        if pass != self.pass {
            return;
        }
        let old = self.performed.pop().expect("newest performed note");
        self.open.retain(|o| o.1 != idx);
        // Undo the marks that onset set (they are re-derived below).
        if let Some(j) = old.expected {
            if self.marks[j as usize] != LiveMark::Pending {
                self.marks[j as usize] = LiveMark::Pending;
            }
        }
        for k in cursor..self.cursor.min(self.len()) {
            if self.marks[k] == LiveMark::Skipped {
                self.marks[k] = LiveMark::Pending;
            }
        }
        self.row = row;
        self.cursor = cursor;
        self.finished_pass = false;
        let g = ChordGather {
            start: old.time,
            ids: old.ids,
            pitches: vec![note],
            midi,
            velocity: old.velocity,
            confidence: old.confidence,
            source: old.source,
        };
        self.follow_onset(g);
    }

    /// Finish: close a pending chord. The follower can still be read afterwards.
    pub fn finish(&mut self) {
        self.flush_gather();
    }
}

fn push_ratio(v: &mut Vec<f32>, r: f32) {
    if !(0.2..=5.0).contains(&r) {
        return;
    }
    if v.len() >= 8 {
        v.remove(0);
    }
    v.push(r);
}

pub(crate) fn median(v: &[f32]) -> f32 {
    let mut s = v.to_vec();
    s.sort_unstable_by(f32::total_cmp);
    if s.is_empty() {
        return 0.0;
    }
    s[s.len() / 2]
}

/// (cost, is_right) of a performed pitch set against an expected pitch set
/// (transposition already applied). Shared by live following and the final evaluation.
pub(crate) fn pitch_cost(
    c: &FollowConfig,
    played: &[i32],
    exp: &[i32],
    rule: ChordRule,
    pitch_classes: bool,
) -> (f32, bool) {
    let played_pc;
    let exp_pc;
    let (played, exp) = if pitch_classes {
        played_pc = distinct_pitch_classes(played);
        exp_pc = distinct_pitch_classes(exp);
        (played_pc.as_slice(), exp_pc.as_slice())
    } else {
        (played, exp)
    };
    let score = |p: i32, e: i32| -> Option<f32> {
        if p == e {
            Some(0.0)
        } else if c.octave_tolerant && (p - e).rem_euclid(12) == 0 {
            Some(c.cost_octave)
        } else {
            None
        }
    };
    match rule {
        ChordRule::Any => {
            let best = played
                .iter()
                .flat_map(|&p| exp.iter().filter_map(move |&e| score(p, e)))
                .fold(None, |a: Option<f32>, b| Some(a.map_or(b, |a| a.min(b))));
            best.map_or((c.cost_wrong, false), |b| (b, true))
        }
        ChordRule::Top => {
            let (Some(&p), Some(&e)) = (played.iter().max(), exp.iter().max()) else { return (c.cost_wrong, false) };
            score(p, e).map_or((c.cost_wrong, false), |b| (b, true))
        }
        ChordRule::All => {
            let hit = exp.iter().filter(|&&e| played.iter().any(|&p| score(p, e).is_some())).count();
            let extra = played.iter().filter(|&&p| !exp.iter().any(|&e| score(p, e).is_some())).count();
            let missing = exp.len() - hit;
            if missing == 0 && extra == 0 {
                (0.0, true)
            } else if hit == 0 {
                (c.cost_wrong, false)
            } else {
                let frac = (missing + extra) as f32 / (exp.len() + played.len()) as f32;
                (c.cost_wrong * (0.3 + 0.7 * frac), false)
            }
        }
    }
}

fn distinct_pitch_classes(notes: &[i32]) -> Vec<i32> {
    let mut out: Vec<i32> = notes.iter().map(|n| n.rem_euclid(12)).collect();
    out.sort_unstable();
    out.dedup();
    out
}

pub(crate) fn chord_rule(c: &FollowConfig, source: InputSource) -> ChordRule {
    c.chord_rule.unwrap_or(match source {
        InputSource::Midi | InputSource::Transcription => ChordRule::All,
        _ => ChordRule::Any,
    })
}
