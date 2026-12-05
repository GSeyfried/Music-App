//! Final evaluation of a practice session.
//!
//! Live marks are provisional; here each pass is re-aligned offline with a
//! full traceback (same costs as live following, no jumps inside a pass),
//! then measured. Pitch, timing, intonation, tempo and completion stay
//! separate numbers; nothing is folded into one score.
//!
//! Timing in Free following is relative to the player's own average tempo
//! (a robust line through onset times), so steady rubato-free playing at any
//! tempo reads as on time, and deliberate expression shows as deviation, not
//! as a verdict. Wait mode has no timing.

use serde::{Deserialize, Serialize};

use crate::follow::{
    chord_rule, pitch_cost, FollowConfig, FollowMode, LiveClass, PassReason, PassStart, PerformedNote,
};
use crate::timeline::ExpectedEvent;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum NoteResult {
    Correct,
    /// Wait mode: right in the end, after wrong tries.
    Corrected,
    WrongPitch,
    Missed,
    /// After where the player stopped (not counted as missed).
    NotReached,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EventOutcome {
    /// Expected event index.
    pub index: u32,
    pub measure: u32,
    pub result: NoteResult,
    /// Performed onset matched to it.
    pub performed: Option<u32>,
    pub played: Vec<i32>,
    /// Measured minus written pitch, cents (microphone, right notes only).
    pub cents: Option<f32>,
    /// Onset minus where the player's own steady tempo puts it, ms (Free following).
    pub timing_ms: Option<f32>,
    /// Held length / expected length at the player's tempo.
    pub duration_ratio: Option<f32>,
    /// Wait mode: wrong notes before the right one.
    pub wrong_tries: u16,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    /// Expected events in the passes' ranges.
    pub expected: u32,
    /// Expected events up to where the player stopped.
    pub reached: u32,
    pub correct: u32,
    pub corrected: u32,
    pub wrong: u32,
    pub missed: u32,
    pub extra: u32,
    pub wrong_tries: u32,
    /// 100 × correct / (reached + extra). Null with nothing reached.
    pub note_accuracy: Option<f32>,
    /// 100 × reached / expected.
    pub completion: Option<f32>,
    /// Mean |cents| over right notes with a measured pitch.
    pub mean_abs_cents: Option<f32>,
    /// Median signed cents (negative = flat).
    pub cents_bias: Option<f32>,
    /// Median |timing| ms (Free following).
    pub timing_median_abs_ms: Option<f32>,
    /// Player's tempo / score tempo.
    pub tempo_ratio: Option<f32>,
    /// Coefficient of variation of the local tempo (0 = metronomic).
    pub tempo_variation: Option<f32>,
    pub duration_ratio: Option<f32>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MeasureResult {
    /// Written measure index.
    pub measure: u32,
    /// How many passes played (part of) it.
    pub passes: u32,
    pub expected: u32,
    pub correct: u32,
    pub wrong: u32,
    pub missed: u32,
    pub extra: u32,
    pub wrong_tries: u32,
    pub note_accuracy: Option<f32>,
    pub mean_abs_cents: Option<f32>,
    pub timing_median_abs_ms: Option<f32>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PassResult {
    pub pass: u32,
    pub reason: PassReason,
    pub start_time: Option<f64>,
    pub end_time: Option<f64>,
    /// First expected event of the pass.
    pub first: u32,
    pub outcomes: Vec<EventOutcome>,
    /// Performed onsets not in the score.
    pub extras: Vec<u32>,
    pub summary: Summary,
    pub measures: Vec<MeasureResult>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Evaluation {
    pub passes: Vec<PassResult>,
    /// All passes together.
    pub summary: Summary,
    /// Per written measure over all passes, in measure order.
    pub measures: Vec<MeasureResult>,
    /// What the numbers cannot claim for this session.
    pub limitations: Vec<String>,
}

pub fn evaluate(
    config: &FollowConfig,
    expected: &[ExpectedEvent],
    performed: &[PerformedNote],
    passes: &[PassStart],
) -> Evaluation {
    let targets: Vec<Vec<i32>> =
        expected.iter().map(|e| e.pitches.iter().map(|p| p + config.transpose).collect()).collect();
    let mut out = Vec::new();
    for (k, p) in passes.iter().enumerate() {
        let end = passes.get(k + 1).map(|n| n.performed as usize).unwrap_or(performed.len());
        let notes: Vec<&PerformedNote> = performed[p.performed as usize..end]
            .iter()
            .filter(|n| n.live != LiveClass::Ignored)
            .collect();
        // An empty pass created by a reposition with nothing played is not a pass.
        if notes.is_empty() && (k + 1 < passes.len() || p.reason != PassReason::Start) {
            continue;
        }
        let pass = match config.mode {
            FollowMode::Follow => follow_pass(config, expected, &targets, &notes, p),
            FollowMode::Wait => wait_pass(expected, &notes, p),
        };
        out.push(pass);
    }
    let all_outcomes: Vec<&EventOutcome> = out.iter().flat_map(|p| p.outcomes.iter()).collect();
    let extras: u32 = out.iter().map(|p| p.extras.len() as u32).sum();
    let mut summary = summarize(&all_outcomes, extras);
    // Tempo numbers over passes: the median of pass values.
    let ratios: Vec<f32> = out.iter().filter_map(|p| p.summary.tempo_ratio).collect();
    summary.tempo_ratio = (!ratios.is_empty()).then(|| median(&ratios));
    let vars: Vec<f32> = out.iter().filter_map(|p| p.summary.tempo_variation).collect();
    summary.tempo_variation = (!vars.is_empty()).then(|| median(&vars));
    let mut measures: Vec<MeasureResult> = Vec::new();
    for p in &out {
        for m in &p.measures {
            match measures.iter_mut().find(|x| x.measure == m.measure) {
                Some(x) => merge_measure(x, m),
                None => measures.push(m.clone()),
            }
        }
    }
    for m in &mut measures {
        let outs: Vec<&EventOutcome> = all_outcomes.iter().copied().filter(|o| o.measure == m.measure).collect();
        let s = summarize(&outs, m.extra);
        m.note_accuracy = s.note_accuracy;
        m.mean_abs_cents = s.mean_abs_cents;
        m.timing_median_abs_ms = s.timing_median_abs_ms;
    }
    measures.sort_by_key(|m| m.measure);
    let mut limitations = Vec::new();
    let mic = performed.iter().any(|p| p.source == crate::perf::InputSource::Microphone);
    if mic {
        limitations.push("monophonic".into());
    }
    if !performed.iter().any(|p| p.midi.is_some() && p.source == crate::perf::InputSource::Microphone) {
        limitations.push("noIntonation".into());
    }
    if config.mode == FollowMode::Follow {
        limitations.push("timingRelativeToOwnTempo".into());
    } else {
        limitations.push("noTimingInWaitMode".into());
    }
    if performed.iter().any(|p| p.live == LiveClass::Ignored) {
        limitations.push("uncertainNotesIgnored".into());
    }
    Evaluation { passes: out, summary, measures, limitations }
}

fn merge_measure(x: &mut MeasureResult, m: &MeasureResult) {
    x.passes += m.passes;
    x.expected += m.expected;
    x.correct += m.correct;
    x.wrong += m.wrong;
    x.missed += m.missed;
    x.extra += m.extra;
    x.wrong_tries += m.wrong_tries;
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Step {
    None,
    Diag,
    Up,
    Left,
}

fn follow_pass(
    config: &FollowConfig,
    expected: &[ExpectedEvent],
    targets: &[Vec<i32>],
    notes: &[&PerformedNote],
    p: &PassStart,
) -> PassResult {
    let first = (p.expected as usize).min(expected.len());
    let exp = &targets[first..];
    let (m, n) = (notes.len(), exp.len());
    let c = config;
    // d[i][j]: first i performed onsets against the first j expected events.
    let w = n + 1;
    let mut d = vec![0f32; (m + 1) * w];
    let mut back = vec![Step::None; (m + 1) * w];
    for j in 1..=n {
        d[j] = j as f32 * c.cost_skip;
        back[j] = Step::Left;
    }
    for i in 1..=m {
        d[i * w] = d[(i - 1) * w] + c.cost_extra;
        back[i * w] = Step::Up;
        let rule = chord_rule(c, notes[i - 1].source);
        for j in 1..=n {
            let (pc, _) = pitch_cost(
                c,
                &notes[i - 1].pitches,
                &exp[j - 1],
                rule,
                notes[i - 1].source == crate::perf::InputSource::Transcription,
            );
            let diag = d[(i - 1) * w + j - 1] + pc;
            let up = d[(i - 1) * w + j] + c.cost_extra;
            let left = d[i * w + j - 1] + c.cost_skip;
            let (v, s) = if diag <= up && diag <= left {
                (diag, Step::Diag)
            } else if up <= left {
                (up, Step::Up)
            } else {
                (left, Step::Left)
            };
            d[i * w + j] = v;
            back[i * w + j] = s;
        }
    }
    // Free end in the score: where the player stopped. Prefer the furthest of equal costs.
    let mut end_j = 0;
    for j in 0..=n {
        if d[m * w + j] <= d[m * w + end_j] + 1e-6 {
            end_j = j;
        }
    }
    // Do not count trailing skips as "reached": the player stopped before them.
    let (mut i, mut j) = (m, end_j);
    let mut pairs: Vec<(usize, usize)> = Vec::new(); // (performed, expected) local indices
    let mut extras_local = Vec::new();
    let mut skipped = Vec::new();
    while i > 0 || j > 0 {
        match back[i * w + j] {
            Step::Diag => {
                pairs.push((i - 1, j - 1));
                i -= 1;
                j -= 1;
            }
            Step::Up => {
                extras_local.push(i - 1);
                i -= 1;
            }
            Step::Left | Step::None => {
                if j == 0 {
                    break;
                }
                skipped.push(j - 1);
                j -= 1;
            }
        }
    }
    pairs.reverse();
    let reached = pairs.iter().map(|x| x.1 + 1).max().unwrap_or(0);
    // Timing: robust line perf_time = a + b·nominal_time through the right notes.
    let right: Vec<(usize, usize)> = pairs
        .iter()
        .copied()
        .filter(|&(pi, ej)| {
            pitch_cost(
                c,
                &notes[pi].pitches,
                &exp[ej],
                chord_rule(c, notes[pi].source),
                notes[pi].source == crate::perf::InputSource::Transcription,
            )
            .1
        })
        .collect();
    let pts: Vec<(f64, f64)> = right.iter().map(|&(pi, ej)| (expected[first + ej].time, notes[pi].time)).collect();
    let fit = theil_sen(&pts);
    let mut outcomes = Vec::with_capacity(n);
    for (ej, e) in expected[first..].iter().enumerate() {
        let pair = pairs.iter().find(|x| x.1 == ej);
        let (result, perf) = match pair {
            Some(&(pi, _)) => {
                let (_, ok) = pitch_cost(
                    c,
                    &notes[pi].pitches,
                    &exp[ej],
                    chord_rule(c, notes[pi].source),
                    notes[pi].source == crate::perf::InputSource::Transcription,
                );
                (if ok { NoteResult::Correct } else { NoteResult::WrongPitch }, Some(notes[pi]))
            }
            None if ej < reached => (NoteResult::Missed, None),
            None => (NoteResult::NotReached, None),
        };
        let mut o = EventOutcome {
            index: e.index,
            measure: e.measure,
            result,
            performed: perf.map(|x| x.index),
            played: perf.map(|x| x.pitches.clone()).unwrap_or_default(),
            cents: None,
            timing_ms: None,
            duration_ratio: None,
            wrong_tries: 0,
        };
        if let (Some(x), NoteResult::Correct) = (perf, result) {
            o.cents = cents_error(x, &exp[ej], c.octave_tolerant);
            if let Some((a, b)) = fit {
                o.timing_ms = Some(((x.time - (a + b * e.time)) * 1000.0) as f32);
                if let (Some(dur), Some(next)) = (x.duration, expected.get(e.index as usize + 1)) {
                    let nominal_ioi = (next.time - e.time) * b;
                    let tick_frac = if next.tick > e.tick { e.duration as f64 / (next.tick - e.tick) as f64 } else { 1.0 };
                    let nominal = nominal_ioi * tick_frac;
                    if nominal > 0.05 {
                        o.duration_ratio = Some((dur / nominal) as f32);
                    }
                }
            }
        }
        outcomes.push(o);
    }
    let extras: Vec<u32> = extras_local.iter().rev().map(|&k| notes[k].index).collect();
    let mut summary = summarize(&outcomes.iter().collect::<Vec<_>>(), extras.len() as u32);
    if let Some((_, b)) = fit {
        summary.tempo_ratio = Some(b as f32);
    }
    summary.tempo_variation = tempo_variation(&pts, c.pause_seconds as f64);
    // Extras belong to the measure of the expected event before them.
    let extra_measure = |perf_idx: u32| -> u32 {
        let before = pairs.iter().rev().find(|(pi, _)| notes[*pi].index < perf_idx).map(|x| x.1);
        let ej = before.or_else(|| pairs.first().map(|x| x.1)).unwrap_or(0);
        expected.get(first + ej).map(|e| e.measure).unwrap_or(0)
    };
    let measures = measure_results(&outcomes, &extras.iter().map(|&x| extra_measure(x)).collect::<Vec<_>>());
    PassResult {
        pass: p.pass,
        reason: p.reason,
        start_time: notes.first().map(|n| n.time),
        end_time: notes.last().map(|n| n.time + n.duration.unwrap_or(0.0)),
        first: first as u32,
        outcomes,
        extras,
        summary,
        measures,
    }
}

fn wait_pass(expected: &[ExpectedEvent], notes: &[&PerformedNote], p: &PassStart) -> PassResult {
    let first = (p.expected as usize).min(expected.len());
    let mut outcomes = Vec::new();
    for e in &expected[first..] {
        let tries = notes.iter().filter(|n| n.live == LiveClass::Wrong && n.expected == Some(e.index)).count() as u16;
        let right = notes.iter().find(|n| n.live == LiveClass::Correct && n.expected == Some(e.index));
        let result = match (right, tries) {
            (Some(_), 0) => NoteResult::Correct,
            (Some(_), _) => NoteResult::Corrected,
            (None, _) => NoteResult::NotReached,
        };
        outcomes.push(EventOutcome {
            index: e.index,
            measure: e.measure,
            result,
            performed: right.map(|x| x.index),
            played: right.map(|x| x.pitches.clone()).unwrap_or_default(),
            cents: right.and_then(|x| cents_error(x, &e.pitches, false)),
            timing_ms: None,
            duration_ratio: None,
            wrong_tries: tries,
        });
    }
    let extras: Vec<u32> = notes.iter().filter(|n| n.live == LiveClass::Extra).map(|n| n.index).collect();
    let summary = summarize(&outcomes.iter().collect::<Vec<_>>(), extras.len() as u32);
    let extra_measures: Vec<u32> = extras.iter().map(|_| expected.last().map(|e| e.measure).unwrap_or(0)).collect();
    let measures = measure_results(&outcomes, &extra_measures);
    PassResult {
        pass: p.pass,
        reason: p.reason,
        start_time: notes.first().map(|n| n.time),
        end_time: notes.last().map(|n| n.time + n.duration.unwrap_or(0.0)),
        first: first as u32,
        outcomes,
        extras,
        summary,
        measures,
    }
}

/// Signed cents from the nearest expected pitch (octave-folded if tolerant).
fn cents_error(n: &PerformedNote, exp: &[i32], octave_tolerant: bool) -> Option<f32> {
    let midi = n.midi?;
    if n.source != crate::perf::InputSource::Microphone {
        return None;
    }
    exp.iter()
        .map(|&e| {
            let mut d = midi - e as f32;
            if octave_tolerant {
                d -= 12.0 * (d / 12.0).round();
            }
            d * 100.0
        })
        .min_by(|a, b| a.abs().total_cmp(&b.abs()))
        .filter(|c| c.abs() < 100.0)
}

fn measure_results(outcomes: &[EventOutcome], extra_measures: &[u32]) -> Vec<MeasureResult> {
    let mut list: Vec<MeasureResult> = Vec::new();
    for o in outcomes {
        if o.result == NoteResult::NotReached {
            continue;
        }
        let m = match list.iter_mut().find(|m| m.measure == o.measure) {
            Some(m) => m,
            None => {
                list.push(MeasureResult {
                    measure: o.measure,
                    passes: 1,
                    expected: 0,
                    correct: 0,
                    wrong: 0,
                    missed: 0,
                    extra: 0,
                    wrong_tries: 0,
                    note_accuracy: None,
                    mean_abs_cents: None,
                    timing_median_abs_ms: None,
                });
                list.last_mut().expect("just pushed")
            }
        };
        m.expected += 1;
        m.wrong_tries += o.wrong_tries as u32;
        match o.result {
            NoteResult::Correct => m.correct += 1,
            NoteResult::Corrected | NoteResult::WrongPitch => m.wrong += 1,
            NoteResult::Missed => m.missed += 1,
            NoteResult::NotReached => {}
        }
    }
    for &em in extra_measures {
        if let Some(m) = list.iter_mut().find(|m| m.measure == em) {
            m.extra += 1;
        }
    }
    for m in &mut list {
        let outs: Vec<&EventOutcome> = outcomes.iter().filter(|o| o.measure == m.measure).collect();
        let s = summarize(&outs, m.extra);
        m.note_accuracy = s.note_accuracy;
        m.mean_abs_cents = s.mean_abs_cents;
        m.timing_median_abs_ms = s.timing_median_abs_ms;
    }
    list.sort_by_key(|m| m.measure);
    list
}

pub fn summarize(outcomes: &[&EventOutcome], extra: u32) -> Summary {
    let mut s = Summary { expected: outcomes.len() as u32, extra, ..Default::default() };
    let mut cents = Vec::new();
    let mut timing = Vec::new();
    let mut dur = Vec::new();
    for o in outcomes {
        s.wrong_tries += o.wrong_tries as u32;
        match o.result {
            NoteResult::Correct => s.correct += 1,
            NoteResult::Corrected => s.corrected += 1,
            NoteResult::WrongPitch => s.wrong += 1,
            NoteResult::Missed => s.missed += 1,
            NoteResult::NotReached => continue,
        }
        s.reached += 1;
        if let Some(c) = o.cents {
            cents.push(c);
        }
        if let Some(t) = o.timing_ms {
            timing.push(t.abs());
        }
        if let Some(r) = o.duration_ratio {
            dur.push(r);
        }
    }
    let denom = s.reached + s.extra;
    s.note_accuracy = (denom > 0 && s.reached > 0).then(|| 100.0 * s.correct as f32 / denom as f32);
    s.completion = (s.expected > 0).then(|| 100.0 * s.reached as f32 / s.expected as f32);
    if !cents.is_empty() {
        s.mean_abs_cents = Some(cents.iter().map(|c| c.abs()).sum::<f32>() / cents.len() as f32);
        s.cents_bias = Some(median(&cents));
    }
    if timing.len() >= 3 {
        s.timing_median_abs_ms = Some(median(&timing));
    }
    if dur.len() >= 3 {
        s.duration_ratio = Some(median(&dur));
    }
    s
}

/// Robust line through (x, y): slope = median of pairwise slopes (pairs at
/// most 16 apart, so cost stays linear), intercept = median residual.
fn theil_sen(pts: &[(f64, f64)]) -> Option<(f64, f64)> {
    if pts.len() < 2 {
        return None;
    }
    let mut slopes = Vec::new();
    for i in 0..pts.len() {
        for j in i + 1..pts.len().min(i + 17) {
            let dx = pts[j].0 - pts[i].0;
            if dx > 1e-3 {
                slopes.push(((pts[j].1 - pts[i].1) / dx) as f32);
            }
        }
    }
    if slopes.is_empty() {
        return None;
    }
    let b = median(&slopes) as f64;
    if !(b.is_finite() && b > 0.0) {
        return None;
    }
    let res: Vec<f32> = pts.iter().map(|&(x, y)| (y - b * x) as f32).collect();
    Some((median(&res) as f64, b))
}

/// Coefficient of variation of consecutive local tempo ratios (pauses excluded).
fn tempo_variation(pts: &[(f64, f64)], pause: f64) -> Option<f32> {
    let r: Vec<f64> = pts
        .windows(2)
        .filter_map(|w| {
            let dx = w[1].0 - w[0].0;
            let dy = w[1].1 - w[0].1;
            (dx > 0.05 && dy > 0.0 && dy < pause).then(|| dy / dx)
        })
        .collect();
    if r.len() < 4 {
        return None;
    }
    let mean = r.iter().sum::<f64>() / r.len() as f64;
    let var = r.iter().map(|x| (x - mean).powi(2)).sum::<f64>() / r.len() as f64;
    Some((var.sqrt() / mean) as f32)
}

fn median(v: &[f32]) -> f32 {
    crate::follow::median(v)
}
