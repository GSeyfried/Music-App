//! Target contour model: a target is a time → pitch curve, and a sung attempt
//! is scored frame by frame as a cents residual against it.
//!
//! Pure data and arithmetic (no audio, no clocks, no threads). It replaces
//! "snap the reference to note centres and score note by note" for singing
//! that slides between notes (REQUESTS_2026-12-09 #1, #2; drift audit step 7).
//!
//! A target is one of:
//! - **steps**: notes at exact pitches ([`StepNote`]), optionally joined by
//!   **glides** of a given length and shape ([`GlideShape`]: step, linear,
//!   ease, or radius-rounded corners);
//! - a **recorded reference curve** (the reference singer's own pitch),
//!   lightly median-smoothed, with unvoiced gaps kept as gaps.
//!
//! Both are sampled on one hop (10 ms) into a [`TargetContour`]: target pitch,
//! frame kind (hold / glide / transition / gap) and the note region of every
//! frame. [`evaluate`] aligns the attempt to it (bounded DTW, or fixed time for
//! tempo-locked exercises), takes the cents residual per frame, and reports per
//! region median and spread, coverage, and an overall score:
//!
//! ```text
//! w_k      = 1 (hold), glideWeight (glide), transitionWeight (near a jump); gaps are not scored
//! r_k      = sung − target, cents (after any transposition / octave folding)
//! m_k      = mean of r over scored frames within ±residualSmoothMs/2 (cancels vibrato, keeps drift)
//! credit_k = clamp(1 − (|m_k| − full) / (zero − full), 0, 1)       full = 10¢, zero = 50¢
//! coverage   = Σ w_k·[sung_k] / Σ w_k
//! intonation = 100 · Σ w_k·credit_k·[sung_k] / Σ w_k·[sung_k]
//! overall    = 100 · Σ w_k·credit_k·[sung_k] / Σ w_k   (= intonation × coverage)
//! ```
//!
//! **Honesty** (as in [`crate::practice`]): only confident frames (clarity ≥
//! `min_clarity`) count as sung. A region with fewer than `min_frames` of them
//! is uncertain and has no pitch statistics. With fewer than
//! `max(min_frames, 10% of the scored target frames)` confident frames in all,
//! the whole evaluation is uncertain and `intonation`/`overall` are `None`.
//!
//! **Left-out notes** (DTW only): a region squeezed onto too few attempt
//! frames, or sung mostly at a neighbouring region's pitch, is `skipped` (and
//! `missed`) instead of reading as a badly-off note (`EvalParams::skip_*`).
//!
//! The TypeScript twin is `src/session/contour.ts`; both are checked against
//! the shared vectors in `testdata/contour_vectors.json` (written by this
//! module's tests).

use serde::{Deserialize, Serialize};

/// Shape of the pitch transition between two joined notes.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum GlideCurve {
    /// An instant jump (no glide).
    #[default]
    Step,
    /// Constant slope across the transition.
    Linear,
    /// Smoothstep: slow start, fast middle, slow arrival.
    Ease,
    /// Linear middle with rounded corners; `radius` sets how much of the
    /// transition the two rounded corners take (0 = linear, 1 = all corner).
    Radius,
}

/// How the transition length is given.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum GlideLengthMode {
    #[default]
    Ms,
    /// A fraction of the shorter of the two notes.
    Fraction,
}

/// Where the transition sits relative to the note change.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum GlidePlacement {
    /// Centred on the change (half before, half after).
    #[default]
    Centred,
    /// Ends on the next note's start: leave early, arrive on time.
    Arrive,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct GlideShape {
    pub curve: GlideCurve,
    pub length_mode: GlideLengthMode,
    pub length_ms: f32,
    pub length_fraction: f32,
    /// Corner rounding for [`GlideCurve::Radius`], 0..=1.
    pub radius: f32,
    pub placement: GlidePlacement,
    /// Notes separated by more silence than this are not joined (the silence stays a gap).
    pub max_join_gap_ms: f32,
}

impl Default for GlideShape {
    fn default() -> Self {
        Self {
            curve: GlideCurve::Step,
            length_mode: GlideLengthMode::Ms,
            length_ms: 150.0,
            length_fraction: 0.25,
            radius: 0.5,
            placement: GlidePlacement::Centred,
            max_join_gap_ms: 300.0,
        }
    }
}

/// Progress 0..=1 along a transition at `u` (0..=1 of its length).
pub fn glide_progress(curve: GlideCurve, u: f64, radius: f64) -> f64 {
    let u = u.clamp(0.0, 1.0);
    match curve {
        GlideCurve::Step => {
            if u < 0.5 {
                0.0
            } else {
                1.0
            }
        }
        GlideCurve::Linear => u,
        GlideCurve::Ease => u * u * (3.0 - 2.0 * u),
        GlideCurve::Radius => {
            // Linear segment with parabolic blends of length k at each end.
            let k = radius.clamp(0.0, 1.0) / 2.0;
            if k <= 1e-6 {
                return u;
            }
            let v = 1.0 / (1.0 - k);
            if u < k {
                v * u * u / (2.0 * k)
            } else if u <= 1.0 - k {
                v * (u - k / 2.0)
            } else {
                1.0 - v * (1.0 - u) * (1.0 - u) / (2.0 * k)
            }
        }
    }
}

/// One target note in ms on the target's own clock.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StepNote {
    pub start_ms: f64,
    pub end_ms: f64,
    /// Fractional MIDI.
    pub midi: f32,
}

/// One pitch reading (target curve or attempt), in ms.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CurveSample {
    pub t_ms: f64,
    pub midi: Option<f32>,
    pub clarity: f32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FrameKind {
    /// On a held note (full weight).
    Hold,
    /// On a target glide, scored against the curve (`glideWeight`).
    Glide,
    /// Within half the transition window of a jump or a voiced edge (`transitionWeight`).
    Transition,
    /// No target pitch here (silence); not scored.
    Gap,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TargetRegion {
    pub start_ms: f64,
    pub end_ms: f64,
    /// Nominal pitch of the region (the note), fractional MIDI.
    pub midi: f32,
}

/// A target sampled every `hop_ms` from time 0.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TargetContour {
    pub hop_ms: f64,
    pub points: Vec<Option<f32>>,
    pub kinds: Vec<FrameKind>,
    pub region_of: Vec<Option<u32>>,
    pub regions: Vec<TargetRegion>,
}

/// The default hop (the live tracker's 10 ms).
pub const CONTOUR_HOP_MS: f64 = 10.0;

/// `floor(x + 0.5)`: the same rounding in Rust and TypeScript (Math.round differs at −0.5).
fn rnd(x: f64) -> f64 {
    (x + 0.5).floor()
}

fn mark_transitions(kinds: &mut [FrameKind], hop: f64, edges: &[f64], window_ms: f64) {
    if window_ms <= 0.0 {
        return;
    }
    let half = window_ms / 2.0;
    for &e in edges {
        let lo = ((e - half) / hop).ceil().max(0.0) as usize;
        let hi = ((e + half) / hop).floor();
        if hi < 0.0 {
            continue;
        }
        for k in lo..=(hi as usize).min(kinds.len().saturating_sub(1)) {
            if k < kinds.len() && kinds[k] == FrameKind::Hold {
                kinds[k] = FrameKind::Transition;
            }
        }
    }
}

/// Steps joined by glides. `transition_window_ms` marks frames around jumps
/// (step joins, note starts/ends next to silence) as transitions; glides are
/// continuous, so a glided join has no transition frames, only glide frames.
pub fn target_from_steps(
    notes: &[StepNote],
    glide: &GlideShape,
    hop_ms: f64,
    transition_window_ms: f64,
) -> TargetContour {
    let n = notes.len();
    let mut hold: Vec<(f64, f64)> = notes.iter().map(|s| (s.start_ms, s.end_ms.max(s.start_ms))).collect();
    // Glide i joins note i and note i + 1: (start, end).
    let mut glides: Vec<Option<(f64, f64)>> = vec![None; n.saturating_sub(1)];
    for i in 0..n.saturating_sub(1) {
        let (a, b) = (&notes[i], &notes[i + 1]);
        let gap = b.start_ms - a.end_ms;
        if gap < -1e-9 || gap > glide.max_join_gap_ms as f64 || glide.curve == GlideCurve::Step {
            continue;
        }
        let (da, db) = (a.end_ms - a.start_ms, b.end_ms - b.start_ms);
        let len = match glide.length_mode {
            GlideLengthMode::Ms => glide.length_ms as f64,
            GlideLengthMode::Fraction => glide.length_fraction as f64 * da.min(db),
        }
        .max(0.0);
        if len <= 0.0 {
            continue;
        }
        let (mut g0, mut g1) = match glide.placement {
            GlidePlacement::Centred => {
                let c = (a.end_ms + b.start_ms) / 2.0;
                let half = len.max(gap) / 2.0;
                (c - half, c + half)
            }
            GlidePlacement::Arrive => (a.end_ms.min(b.start_ms - len), b.start_ms),
        };
        // Never take more than half of either note.
        g0 = g0.max(a.start_ms + da / 2.0);
        g1 = g1.min(b.start_ms + db / 2.0).max(g0);
        if g1 - g0 <= 1e-9 {
            continue;
        }
        hold[i].1 = hold[i].1.min(g0);
        hold[i + 1].0 = hold[i + 1].0.max(g1);
        glides[i] = Some((g0, g1));
    }
    let end = notes.iter().map(|s| s.end_ms).fold(0.0, f64::max);
    let frames = if n == 0 { 0 } else { (end / hop_ms).floor() as usize + 1 };
    let mut points = vec![None; frames];
    let mut kinds = vec![FrameKind::Gap; frames];
    let mut region_of = vec![None; frames];
    for k in 0..frames {
        let t = k as f64 * hop_ms;
        for i in 0..n {
            if t >= hold[i].0 && t < hold[i].1 {
                points[k] = Some(notes[i].midi);
                kinds[k] = FrameKind::Hold;
                region_of[k] = Some(i as u32);
                break;
            }
            if let Some((g0, g1)) = glides.get(i).copied().flatten() {
                if t >= g0 && t < g1 {
                    let u = (t - g0) / (g1 - g0);
                    let p = glide_progress(glide.curve, u, glide.radius as f64);
                    let (from, to) = (notes[i].midi as f64, notes[i + 1].midi as f64);
                    points[k] = Some((from + (to - from) * p) as f32);
                    kinds[k] = FrameKind::Glide;
                    region_of[k] = Some(if u < 0.5 { i as u32 } else { i as u32 + 1 });
                    break;
                }
            }
        }
    }
    let mut edges = Vec::new();
    for i in 0..n {
        let glided_before = i > 0 && glides[i - 1].is_some();
        let glided_after = glides.get(i).copied().flatten().is_some();
        if !glided_before {
            edges.push(hold[i].0);
        }
        if !glided_after {
            edges.push(hold[i].1);
        }
    }
    mark_transitions(&mut kinds, hop_ms, &edges, transition_window_ms);
    TargetContour {
        hop_ms,
        points,
        kinds,
        region_of,
        regions: notes.iter().map(|s| TargetRegion { start_ms: s.start_ms, end_ms: s.end_ms, midi: s.midi }).collect(),
    }
}

/// Resample readings onto the hop grid: the nearest reading within 0.75 hop,
/// if pitched and at least `min_clarity`; otherwise `None`.
pub fn resample(samples: &[CurveSample], hop_ms: f64, duration_ms: f64, min_clarity: f32) -> Vec<Option<f64>> {
    let frames = if duration_ms < 0.0 { 0 } else { (duration_ms / hop_ms).floor() as usize + 1 };
    let mut out = vec![None; frames];
    if samples.is_empty() {
        return out;
    }
    for (k, o) in out.iter_mut().enumerate() {
        let t = k as f64 * hop_ms;
        let i = samples.partition_point(|s| s.t_ms < t);
        let mut best: Option<&CurveSample> = None;
        for c in [i.checked_sub(1), Some(i)].into_iter().flatten() {
            if let Some(s) = samples.get(c) {
                if best.is_none_or(|b| (s.t_ms - t).abs() < (b.t_ms - t).abs()) {
                    best = Some(s);
                }
            }
        }
        if let Some(s) = best.filter(|s| (s.t_ms - t).abs() <= 0.75 * hop_ms) {
            if s.clarity >= min_clarity {
                *o = s.midi.map(|m| m as f64);
            }
        }
    }
    out
}

fn median(values: &mut [f64]) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    values.sort_by(f64::total_cmp);
    let n = values.len();
    Some(if n % 2 == 1 { values[n / 2] } else { 0.5 * (values[n / 2 - 1] + values[n / 2]) })
}

/// A recorded reference curve as a target. `notes` are the reference's notes
/// (regions); `smooth_ms` is a running-median window over voiced frames (gaps
/// stay gaps); `centre_notes` shifts each note region so its median lands on
/// its semitone (`note_midi`), keeping the shape.
#[allow(clippy::too_many_arguments)]
pub fn target_from_curve(
    samples: &[CurveSample],
    notes: &[StepNote],
    duration_ms: f64,
    hop_ms: f64,
    min_clarity: f32,
    smooth_ms: f64,
    centre_notes: bool,
    transition_window_ms: f64,
) -> TargetContour {
    let raw = resample(samples, hop_ms, duration_ms, min_clarity);
    let frames = raw.len();
    let mut w = rnd(smooth_ms / hop_ms).max(0.0) as usize;
    if w.is_multiple_of(2) {
        w += 1;
    }
    let half = w / 2;
    let mut smooth: Vec<Option<f64>> = vec![None; frames];
    for k in 0..frames {
        if raw[k].is_none() {
            continue;
        }
        let mut window: Vec<f64> =
            raw[k.saturating_sub(half)..(k + half + 1).min(frames)].iter().filter_map(|v| *v).collect();
        smooth[k] = median(&mut window);
    }
    let mut region_of: Vec<Option<u32>> = vec![None; frames];
    for (k, r) in region_of.iter_mut().enumerate() {
        let t = k as f64 * hop_ms;
        *r = notes.iter().position(|s| t >= s.start_ms && t < s.end_ms).map(|i| i as u32);
    }
    if centre_notes {
        for (i, s) in notes.iter().enumerate() {
            let mut vals: Vec<f64> =
                (0..frames).filter(|&k| region_of[k] == Some(i as u32)).filter_map(|k| smooth[k]).collect();
            if let Some(m) = median(&mut vals) {
                let off = s.midi as f64 - m;
                for k in 0..frames {
                    if region_of[k] == Some(i as u32) {
                        if let Some(v) = smooth[k].as_mut() {
                            *v += off;
                        }
                    }
                }
            }
        }
    }
    let mut kinds: Vec<FrameKind> =
        smooth.iter().map(|v| if v.is_some() { FrameKind::Hold } else { FrameKind::Gap }).collect();
    let mut edges: Vec<f64> = notes.iter().flat_map(|s| [s.start_ms, s.end_ms]).collect();
    for k in 1..frames {
        if smooth[k].is_some() != smooth[k - 1].is_some() {
            edges.push((k as f64 - 0.5) * hop_ms);
        }
    }
    mark_transitions(&mut kinds, hop_ms, &edges, transition_window_ms);
    TargetContour {
        hop_ms,
        points: smooth.iter().map(|v| v.map(|m| m as f32)).collect(),
        kinds,
        region_of,
        regions: notes.iter().map(|s| TargetRegion { start_ms: s.start_ms, end_ms: s.end_ms, midi: s.midi }).collect(),
    }
}

// ---- evaluation ----------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub enum ContourAlignment {
    /// Fixed time when both takes share a trusted, start-aligned grid; DTW otherwise.
    #[default]
    Auto,
    /// Bounded dynamic time warping (free tempo, free start).
    Dtw,
    /// Target time × `tempo_ratio` + `offset_ms` (tempo-locked exercises).
    Fixed,
}

/// Evaluation parameters (the scoring config supplies them).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct EvalParams {
    /// `Dtw` or `Fixed` (`Auto` is treated as `Dtw`).
    pub alignment: ContourAlignment,
    /// Fixed mode: attempt ms = target ms × `tempo_ratio` + `offset_ms`.
    pub offset_ms: f64,
    pub tempo_ratio: f64,
    /// DTW: how far (ms) the path may stray from the straight line between the
    /// first and last voiced frames of target and attempt.
    pub dtw_band_ms: f64,
    pub glide_weight: f64,
    pub transition_weight: f64,
    pub min_clarity: f32,
    /// Fewer confident frames than this: the region is uncertain.
    pub min_frames: u32,
    /// Regions sung less than this fraction are "missed".
    pub min_coverage: f64,
    pub full_credit_cents: f64,
    pub zero_credit_cents: f64,
    /// Credit is taken on a running mean of the residual over this window
    /// (about one vibrato cycle), so vibrato around the target is not
    /// penalised; 0 scores every frame raw.
    pub residual_smooth_ms: f64,
    pub octave_invariant: bool,
    /// Measure a constant key change (nearest semitone) and score relative to it.
    pub transposition: bool,
    /// DTW only: a region whose sung frames sit on a neighbouring note's pitch
    /// for at least this share was left out and absorbed by the warp; it is
    /// reported as skipped (and missed). 0 turns the check off.
    pub skip_share: f64,
    /// ... "on a neighbouring note's pitch": within this many cents of it and
    /// closer to it than to the region's own note.
    pub skip_neighbour_cents: f64,
    /// DTW only: a region whose sung frames were matched to fewer distinct
    /// attempt frames than this share of its expected length (frames × tempo
    /// ratio) was squeezed onto a passing pitch; it is skipped too. 0 = off.
    pub skip_min_span: f64,
}

impl Default for EvalParams {
    fn default() -> Self {
        Self {
            alignment: ContourAlignment::Dtw,
            offset_ms: 0.0,
            tempo_ratio: 1.0,
            dtw_band_ms: 300.0,
            glide_weight: 1.0,
            transition_weight: 0.0,
            min_clarity: 0.8,
            min_frames: 4,
            min_coverage: 0.3,
            full_credit_cents: 10.0,
            zero_credit_cents: 50.0,
            residual_smooth_ms: 200.0,
            octave_invariant: false,
            transposition: false,
            skip_share: 0.6,
            skip_neighbour_cents: 50.0,
            skip_min_span: 0.25,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContourRegionResult {
    pub index: u32,
    pub start_ms: f32,
    pub end_ms: f32,
    pub target_midi: f32,
    /// Scored target frames (weight > 0) in the region.
    pub frames: u32,
    /// ... of which were sung confidently.
    pub sung_frames: u32,
    /// Weighted sung fraction, 0..=1.
    pub coverage: f32,
    /// Median of the smoothed residual (cents, positive = sharp) over sung
    /// frames: the region's intonation with vibrato averaged out.
    pub median_cents: Option<f32>,
    /// Median absolute deviation of the raw residual around its median (cents):
    /// vibrato and wobble (≈ 0.7 × vibrato extent).
    pub spread_cents: Option<f32>,
    /// Fewer than `min_frames` sung frames: no pitch statistics.
    pub uncertain: bool,
    /// Coverage below `min_coverage`, or skipped.
    pub missed: bool,
    /// Left out while singing through: DTW matched the region to a
    /// neighbouring note's pitch (see [`EvalParams::skip_share`]). Implies `missed`.
    #[serde(default)]
    pub skipped: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContourReport {
    /// `dtw` or `fixed`: how the attempt was aligned.
    pub alignment: ContourAlignment,
    /// Attempt ms per target ms (DTW: from the voiced spans; fixed: as given).
    pub tempo_ratio: f32,
    /// Attempt start minus target start, ms.
    pub offset_ms: f32,
    pub transposition_semitones: i32,
    pub frames: u32,
    pub sung_frames: u32,
    pub coverage: f32,
    pub intonation: Option<f32>,
    pub overall: Option<f32>,
    pub median_cents: Option<f32>,
    pub median_abs_cents: Option<f32>,
    pub regions: Vec<ContourRegionResult>,
    /// Too few confident frames to score.
    pub uncertain: bool,
}

/// One target frame after alignment (for drawing; not stored in reports).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TraceFrame {
    pub t_ms: f32,
    pub target: Option<f32>,
    /// The aligned sung pitch, minus any transposition.
    pub sung: Option<f32>,
    pub residual_cents: Option<f32>,
    /// The running mean of the residual that the credit is taken on.
    pub smoothed_cents: Option<f32>,
    pub weight: f32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContourEvaluation {
    pub report: ContourReport,
    pub trace: Vec<TraceFrame>,
}

fn fold_semitones(d: f64, octave_invariant: bool) -> f64 {
    if octave_invariant {
        (d + 6.0).rem_euclid(12.0) - 6.0
    } else {
        d
    }
}

/// Matches `practice::credit`.
fn credit(cents: f64, full: f64, zero: f64) -> f64 {
    (1.0 - (cents.abs() - full) / (zero - full)).clamp(0.0, 1.0)
}

const DTW_SLOPE_PENALTY: f64 = 0.05;
const DTW_MISMATCH_COST: f64 = 0.5;

fn dtw_cost(t: Option<f64>, a: Option<f64>, shift: f64, oct: bool) -> f64 {
    match (t, a) {
        (Some(t), Some(a)) => fold_semitones(a - shift - t, oct).abs().min(2.0) / 2.0,
        (None, None) => 0.0,
        _ => DTW_MISMATCH_COST,
    }
}

/// Bounded DTW between target frames k0..=k1 and attempt frames j0..=j1.
/// Returns the matched attempt frame for each target frame in range.
#[allow(clippy::too_many_arguments)]
fn dtw(
    target: &[Option<f64>],
    attempt: &[Option<f64>],
    (k0, k1): (usize, usize),
    (j0, j1): (usize, usize),
    band_frames: f64,
    shift: f64,
    oct: bool,
) -> Option<Vec<usize>> {
    let n = k1 - k0 + 1;
    let m = j1 - j0 + 1;
    let s = if n > 1 { (m - 1) as f64 / (n - 1) as f64 } else { 0.0 };
    let mut band = band_frames.max(s.ceil() + 1.0);
    if s > 0.0 {
        band = band.max((1.0 / s).ceil() + 1.0);
    }
    band = band.min(m as f64 + 1.0);
    let lo: Vec<usize> = (0..n).map(|r| ((j0 as f64 + s * r as f64 - band).floor().max(j0 as f64)) as usize).collect();
    let hi: Vec<usize> = (0..n).map(|r| ((j0 as f64 + s * r as f64 + band).ceil().min(j1 as f64)) as usize).collect();
    let inf = f64::INFINITY;
    let mut d: Vec<Vec<f64>> = Vec::with_capacity(n);
    let mut mv: Vec<Vec<u8>> = Vec::with_capacity(n); // 0 diag, 1 up (k-1, j), 2 left (k, j-1), 3 start
    let get = |d: &Vec<Vec<f64>>, lo: &[usize], hi: &[usize], r: usize, j: usize| -> f64 {
        if j < lo[r] || j > hi[r] {
            inf
        } else {
            d[r][j - lo[r]]
        }
    };
    for r in 0..n {
        let width = hi[r] + 1 - lo[r];
        let mut row = vec![inf; width];
        let mut mrow = vec![3u8; width];
        for j in lo[r]..=hi[r] {
            let c = dtw_cost(target[k0 + r], attempt[j], shift, oct);
            if r == 0 && j == j0 {
                row[0] = c;
                mrow[0] = 3;
                continue;
            }
            let mut best = inf;
            let mut how = 3u8;
            if r > 0 && j > j0 {
                let v = get(&d, &lo, &hi, r - 1, j - 1);
                if v < best {
                    best = v;
                    how = 0;
                }
            }
            if r > 0 {
                let v = get(&d, &lo, &hi, r - 1, j) + DTW_SLOPE_PENALTY;
                if v < best {
                    best = v;
                    how = 1;
                }
            }
            if j > lo[r] {
                let v = row[j - 1 - lo[r]] + DTW_SLOPE_PENALTY;
                if v < best {
                    best = v;
                    how = 2;
                }
            }
            row[j - lo[r]] = c + best;
            mrow[j - lo[r]] = how;
        }
        d.push(row);
        mv.push(mrow);
    }
    if !get(&d, &lo, &hi, n - 1, j1).is_finite() {
        return None;
    }
    let mut matched: Vec<Vec<usize>> = vec![Vec::new(); n];
    let (mut r, mut j) = (n - 1, j1);
    loop {
        matched[r].push(j);
        match mv[r][j - lo[r]] {
            0 => {
                r -= 1;
                j -= 1;
            }
            1 => r -= 1,
            2 => j -= 1,
            _ => break,
        }
    }
    Some(
        matched
            .iter()
            .enumerate()
            .map(|(r, js)| {
                let mut best = js[0];
                let mut bc = inf;
                for &j in js.iter().rev() {
                    // ascending j order
                    let c = dtw_cost(target[k0 + r], attempt[j], shift, oct);
                    if c < bc {
                        bc = c;
                        best = j;
                    }
                }
                best
            })
            .collect(),
    )
}

// A note left out while singing through: DTW has to map its frames to
// something. It either squeezes them onto a few attempt frames (often the
// passing pitch of the slide from the note before to the note after; vertical
// steps only cost the slope penalty) or lets them land on the end of the note
// before or the start of the note after. Either way the region is skipped.

/// The region's sung frames use fewer distinct attempt frames than
/// `skip_min_span` × (its frames × the tempo ratio).
fn squeezed(js: &[usize], ratio: f64, p: &EvalParams) -> bool {
    if p.skip_min_span <= 0.0 || js.is_empty() {
        return false;
    }
    let mut distinct = js.to_vec();
    distinct.sort_unstable();
    distinct.dedup();
    (distinct.len() as f64) < p.skip_min_span * js.len() as f64 * ratio
}

/// At least `skip_share` of the region's sung frames sit within
/// `skip_neighbour_cents` of a neighbouring region's pitch (and closer to it
/// than to its own). Neighbours within that tolerance of the
/// region's own pitch (repeated notes) cannot tell.
fn on_neighbour(regions: &[TargetRegion], r: usize, sung: &[f64], p: &EvalParams) -> bool {
    if p.skip_share <= 0.0 || sung.is_empty() {
        return false;
    }
    let own = regions[r].midi as f64;
    let tol = p.skip_neighbour_cents / 100.0;
    let neighbours: Vec<f64> = [r.checked_sub(1), Some(r + 1)]
        .into_iter()
        .flatten()
        .filter_map(|i| regions.get(i))
        .map(|g| g.midi as f64)
        .filter(|&m| fold_semitones(m - own, p.octave_invariant).abs() > tol)
        .collect();
    if neighbours.is_empty() {
        return false;
    }
    let hits = sung
        .iter()
        .filter(|&&a| {
            let d_own = fold_semitones(a - own, p.octave_invariant).abs();
            neighbours.iter().any(|&m| {
                let d = fold_semitones(a - m, p.octave_invariant).abs();
                d <= tol && d < d_own
            })
        })
        .count();
    hits as f64 >= p.skip_share * sung.len() as f64
}

/// Score `attempt` against `target`. See the module docs for the formula.
pub fn evaluate(target: &TargetContour, attempt: &[CurveSample], p: &EvalParams) -> ContourEvaluation {
    let hop = target.hop_ms;
    let attempt_end = attempt.last().map_or(0.0, |s| s.t_ms);
    let sung = resample(attempt, hop, attempt_end, p.min_clarity);
    let tgt: Vec<Option<f64>> = target.points.iter().map(|v| v.map(|m| m as f64)).collect();
    let nk = tgt.len();
    let oct = p.octave_invariant;

    let tv: Vec<f64> = tgt.iter().filter_map(|v| *v).collect();
    let av: Vec<f64> = sung.iter().filter_map(|v| *v).collect();
    let shift = if p.transposition {
        match (median(&mut av.clone()), median(&mut tv.clone())) {
            (Some(a), Some(t)) => rnd(fold_semitones(a - t, oct)),
            _ => 0.0,
        }
    } else {
        0.0
    };

    // Aligned attempt frame per target frame.
    let mut aligned: Vec<Option<usize>> = vec![None; nk];
    let mut alignment = ContourAlignment::Fixed;
    let (mut ratio, mut offset) = (p.tempo_ratio, p.offset_ms);
    let fixed = |aligned: &mut Vec<Option<usize>>, ratio: f64, offset: f64| {
        for (k, a) in aligned.iter_mut().enumerate() {
            let j = rnd((k as f64 * hop * ratio + offset) / hop);
            if j >= 0.0 && (j as usize) < sung.len() {
                *a = Some(j as usize);
            }
        }
    };
    if p.alignment == ContourAlignment::Fixed {
        fixed(&mut aligned, ratio, offset);
    } else {
        alignment = ContourAlignment::Dtw;
        let first = |v: &[Option<f64>]| v.iter().position(|x| x.is_some());
        let last = |v: &[Option<f64>]| v.iter().rposition(|x| x.is_some());
        if let (Some(k0), Some(k1), Some(j0), Some(j1)) = (first(&tgt), last(&tgt), first(&sung), last(&sung)) {
            ratio = if k1 > k0 { (j1 - j0) as f64 / (k1 - k0) as f64 } else { 1.0 };
            match dtw(&tgt, &sung, (k0, k1), (j0, j1), p.dtw_band_ms / hop, shift, oct) {
                Some(js) => {
                    for (r, j) in js.into_iter().enumerate() {
                        aligned[k0 + r] = Some(j);
                    }
                }
                None => {
                    // Cannot happen with the band widening; fall back to the straight line.
                    for (r, a) in aligned[k0..=k1].iter_mut().enumerate() {
                        *a = Some(rnd(j0 as f64 + r as f64 * ratio) as usize);
                    }
                }
            }
            // Report the straight-line fit in ms terms.
            offset = j0 as f64 * hop - k0 as f64 * hop * ratio;
        }
    }

    let weight_of = |kind: FrameKind| match kind {
        FrameKind::Hold => 1.0,
        FrameKind::Glide => p.glide_weight,
        FrameKind::Transition => p.transition_weight,
        FrameKind::Gap => 0.0,
    };
    let nr = target.regions.len();
    // Pass 1: weight and raw residual per target frame.
    let mut w_of = vec![0.0f64; nk];
    let mut res_of: Vec<Option<f64>> = vec![None; nk];
    let mut trace = Vec::with_capacity(nk);
    for k in 0..nk {
        let t = tgt[k];
        w_of[k] = if t.is_some() { weight_of(target.kinds[k]) } else { 0.0 };
        let a = aligned[k].and_then(|j| sung[j]);
        res_of[k] = match (t, a) {
            (Some(t), Some(a)) => Some(fold_semitones(a - shift - t, oct) * 100.0),
            _ => None,
        };
        trace.push(TraceFrame {
            t_ms: (k as f64 * hop) as f32,
            target: target.points[k],
            sung: a.map(|a| (a - shift) as f32),
            residual_cents: res_of[k].map(|r| r as f32),
            smoothed_cents: None,
            weight: w_of[k] as f32,
        });
    }
    // Pass 2: the residual credit is taken on a running mean of the residual
    // (scored frames of the same region only), so vibrato around the curve averages out while a
    // drift away from it does not. Statistics use the raw residual.
    let half = (p.residual_smooth_ms / hop / 2.0).floor().max(0.0) as usize;
    let smoothed: Vec<Option<f64>> = (0..nk)
        .map(|k| {
            res_of[k].filter(|_| w_of[k] > 0.0)?;
            let (lo, hi) = (k.saturating_sub(half), (k + half).min(nk - 1));
            let (mut sum, mut n) = (0.0, 0.0);
            for i in lo..=hi {
                if target.region_of[i] != target.region_of[k] {
                    continue;
                }
                if let Some(r) = res_of[i].filter(|_| w_of[i] > 0.0) {
                    sum += r;
                    n += 1.0;
                }
            }
            Some(sum / n)
        })
        .collect();
    let (mut w_all, mut w_sung, mut w_credit) = (0.0f64, 0.0f64, 0.0f64);
    let (mut frames, mut sung_frames) = (0u32, 0u32);
    let mut residuals: Vec<f64> = Vec::new();
    let mut reg_res: Vec<Vec<f64>> = vec![Vec::new(); nr];
    let mut reg_smooth: Vec<Vec<f64>> = vec![Vec::new(); nr];
    let mut reg_w: Vec<(f64, f64, u32, u32)> = vec![(0.0, 0.0, 0, 0); nr];
    // Sung pitch (after transposition) of each sung frame, per region, for the skip check.
    let mut reg_sung: Vec<Vec<f64>> = vec![Vec::new(); nr];
    let mut reg_js: Vec<Vec<usize>> = vec![Vec::new(); nr];
    for k in 0..nk {
        let w = w_of[k];
        trace[k].smoothed_cents = smoothed[k].map(|r| r as f32);
        if w <= 0.0 {
            continue;
        }
        frames += 1;
        w_all += w;
        let region = target.region_of[k].map(|r| r as usize).filter(|&r| r < nr);
        if let Some(r) = region {
            reg_w[r].0 += w;
            reg_w[r].2 += 1;
        }
        if let (Some(res), Some(sm)) = (res_of[k], smoothed[k]) {
            sung_frames += 1;
            w_sung += w;
            w_credit += w * credit(sm, p.full_credit_cents, p.zero_credit_cents);
            residuals.push(sm);
            if let Some(r) = region {
                reg_w[r].1 += w;
                reg_w[r].3 += 1;
                reg_res[r].push(res);
                reg_smooth[r].push(sm);
                if let Some(j) = aligned[k] {
                    reg_js[r].push(j);
                    if let Some(a) = sung[j] {
                        reg_sung[r].push(a - shift);
                    }
                }
            }
        }
    }

    let min_total = (p.min_frames as f64).max((0.1 * frames as f64).ceil());
    let uncertain = (sung_frames as f64) < min_total || frames == 0;
    let coverage = if w_all > 0.0 { w_sung / w_all } else { 0.0 };
    let intonation = (!uncertain && w_sung > 0.0).then(|| 100.0 * w_credit / w_sung);
    let overall = (!uncertain && w_all > 0.0).then(|| 100.0 * w_credit / w_all);
    let median_cents = median(&mut residuals.clone());
    let median_abs = median(&mut residuals.iter().map(|r| r.abs()).collect::<Vec<_>>());
    let regions = (0..nr)
        .map(|r| {
            let (wa, ws, f, sf) = reg_w[r];
            let reg_uncertain = sf < p.min_frames.max(1);
            let med = if reg_uncertain { None } else { median(&mut reg_smooth[r].clone()) };
            let spread = if reg_uncertain {
                None
            } else {
                median(&mut reg_res[r].clone())
                    .and_then(|m| median(&mut reg_res[r].iter().map(|x| (x - m).abs()).collect::<Vec<_>>()))
            };
            let cov = if wa > 0.0 { ws / wa } else { 0.0 };
            let skipped = alignment == ContourAlignment::Dtw
                && !reg_uncertain
                && (squeezed(&reg_js[r], ratio, p) || on_neighbour(&target.regions, r, &reg_sung[r], p));
            let g = &target.regions[r];
            ContourRegionResult {
                index: r as u32,
                start_ms: g.start_ms as f32,
                end_ms: g.end_ms as f32,
                target_midi: g.midi,
                frames: f,
                sung_frames: sf,
                coverage: cov as f32,
                median_cents: med.map(|v| v as f32),
                spread_cents: spread.map(|v| v as f32),
                uncertain: reg_uncertain,
                missed: skipped || (f > 0 && cov < p.min_coverage),
                skipped,
            }
        })
        .collect();
    ContourEvaluation {
        report: ContourReport {
            alignment,
            tempo_ratio: ratio as f32,
            offset_ms: offset as f32,
            transposition_semitones: shift as i32,
            frames,
            sung_frames,
            coverage: coverage as f32,
            intonation: intonation.map(|v| v as f32),
            overall: overall.map(|v| v as f32),
            median_cents: (!uncertain).then_some(median_cents).flatten().map(|v| v as f32),
            median_abs_cents: (!uncertain).then_some(median_abs).flatten().map(|v| v as f32),
            regions,
            uncertain,
        },
        trace,
    }
}

#[cfg(test)]
mod tests;
