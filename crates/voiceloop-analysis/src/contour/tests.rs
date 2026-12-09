//! Contour model tests. The scenario inputs and outputs are also written to
//! `testdata/contour_vectors.json`, which the TypeScript twin
//! (`src/session/contour.test.ts`) checks itself against. Regenerate with
//! `UPDATE_CONTOUR_VECTORS=1 cargo test -p voiceloop-analysis contour`.

use super::*;
use serde_json::{json, Value};

const HOP: f64 = CONTOUR_HOP_MS;

fn notes3() -> Vec<StepNote> {
    vec![
        StepNote { start_ms: 0.0, end_ms: 500.0, midi: 60.0 },
        StepNote { start_ms: 500.0, end_ms: 1000.0, midi: 62.0 },
        StepNote { start_ms: 1100.0, end_ms: 1500.0, midi: 64.0 },
    ]
}

fn scale8() -> Vec<StepNote> {
    [60.0, 62.0, 64.0, 65.0, 67.0, 65.0, 64.0, 62.0]
        .iter()
        .enumerate()
        .map(|(i, &m)| StepNote { start_ms: i as f64 * 400.0, end_ms: i as f64 * 400.0 + 360.0, midi: m })
        .collect()
}

fn shape(curve: GlideCurve, length_ms: f32) -> GlideShape {
    GlideShape { curve, length_ms, ..GlideShape::default() }
}

/// Readings every 10 ms from `f(t)` over `[0, dur]` (None = silence).
fn sing(dur_ms: f64, f: impl Fn(f64) -> Option<f64>) -> Vec<CurveSample> {
    (0..=(dur_ms / HOP) as usize)
        .map(|k| {
            let t = k as f64 * HOP;
            let m = f(t);
            CurveSample { t_ms: t, midi: m.map(|m| m as f32), clarity: if m.is_some() { 0.95 } else { 0.1 } }
        })
        .collect()
}

/// A singer sliding between `notes` (linear, `slide_ms` centred on each change), with vibrato.
fn glider(notes: &[StepNote], slide_ms: f64, vib_cents: f64, offset_cents: f64) -> impl Fn(f64) -> Option<f64> + '_ {
    move |t: f64| {
        let i = notes.iter().position(|n| t >= n.start_ms && t < n.end_ms + 40.0)?;
        let n = &notes[i];
        let mut m = n.midi as f64;
        if let Some(next) = notes.get(i + 1) {
            let c = (n.end_ms + next.start_ms) / 2.0;
            if t > c - slide_ms / 2.0 {
                let u = ((t - (c - slide_ms / 2.0)) / slide_ms).clamp(0.0, 1.0);
                m += (next.midi - n.midi) as f64 * u;
            }
        }
        if i > 0 {
            let prev = &notes[i - 1];
            let c = (prev.end_ms + n.start_ms) / 2.0;
            if t < c + slide_ms / 2.0 && n.start_ms - prev.end_ms <= 100.0 {
                let u = ((t - (c - slide_ms / 2.0)) / slide_ms).clamp(0.0, 1.0);
                m = prev.midi as f64 + (n.midi - prev.midi) as f64 * u;
            }
        }
        Some(m + (vib_cents * (std::f64::consts::TAU * 5.5 * t / 1000.0).sin() + offset_cents) / 100.0)
    }
}

fn params(alignment: ContourAlignment) -> EvalParams {
    EvalParams { alignment, ..EvalParams::default() }
}

#[test]
fn glide_shapes_run_from_zero_to_one_monotonically() {
    for curve in [GlideCurve::Linear, GlideCurve::Ease, GlideCurve::Radius] {
        for radius in [0.0, 0.2, 0.5, 1.0] {
            let mut prev = -1.0;
            for i in 0..=100 {
                let p = glide_progress(curve, i as f64 / 100.0, radius);
                assert!(p >= prev - 1e-12, "{curve:?} r={radius} not monotonic at {i}");
                prev = p;
            }
            assert!(glide_progress(curve, 0.0, radius).abs() < 1e-12);
            assert!((glide_progress(curve, 1.0, radius) - 1.0).abs() < 1e-12);
            assert!((glide_progress(curve, 0.5, radius) - 0.5).abs() < 1e-9, "symmetric about the middle");
        }
    }
    // Radius 0 is linear; larger radius rounds the corners (slower start).
    assert!((glide_progress(GlideCurve::Radius, 0.1, 0.0) - 0.1).abs() < 1e-12);
    assert!(glide_progress(GlideCurve::Radius, 0.1, 0.8) < glide_progress(GlideCurve::Radius, 0.1, 0.2));
}

#[test]
fn steps_with_a_linear_glide_follow_the_curve() {
    let t = target_from_steps(&notes3(), &shape(GlideCurve::Linear, 100.0), HOP, 80.0);
    let at = |ms: f64| t.points[(ms / HOP) as usize];
    assert_eq!(at(200.0), Some(60.0));
    assert_eq!(t.kinds[20], FrameKind::Hold);
    // Glide 450..550 from 60 to 62: halfway at 500.
    assert!((at(500.0).unwrap() - 61.0).abs() < 1e-5);
    assert_eq!(t.kinds[50], FrameKind::Glide);
    assert!((at(470.0).unwrap() - 60.4).abs() < 1e-4);
    // 1000..1100 is a 100 ms gap: joined (≤ 300 ms), so the glide spans it.
    assert!((at(1050.0).unwrap() - 63.0).abs() < 1e-4);
    // The first note's start and the last note's end are jumps from silence.
    assert_eq!(t.kinds[0], FrameKind::Transition);
    assert_eq!(t.kinds[148], FrameKind::Transition);
    assert_eq!(t.region_of[48], Some(0));
    assert_eq!(t.region_of[52], Some(1));
}

#[test]
fn step_targets_mark_jumps_as_transitions_and_keep_gaps() {
    let t = target_from_steps(&notes3(), &GlideShape::default(), HOP, 80.0);
    assert_eq!(t.points[49], Some(60.0));
    assert_eq!(t.points[50], Some(62.0));
    assert_eq!(t.kinds[47], FrameKind::Transition);
    assert_eq!(t.kinds[53], FrameKind::Transition);
    assert_eq!(t.kinds[30], FrameKind::Hold);
    assert_eq!(t.points[105], None, "silence between notes stays a gap");
    assert_eq!(t.kinds[105], FrameKind::Gap);
}

#[test]
fn arrive_placement_and_fraction_length() {
    let g = GlideShape {
        curve: GlideCurve::Ease,
        length_mode: GlideLengthMode::Fraction,
        length_fraction: 0.2,
        placement: GlidePlacement::Arrive,
        ..GlideShape::default()
    };
    let t = target_from_steps(&notes3(), &g, HOP, 0.0);
    // 0.2 × 500 ms = 100 ms, ending at 500: 400..500.
    assert_eq!(t.points[39], Some(60.0));
    assert_eq!(t.kinds[40], FrameKind::Glide);
    assert_eq!(t.points[50], Some(62.0));
    assert!((t.points[45].unwrap() - 61.0).abs() < 1e-5);
}

#[test]
fn exact_singing_scores_full_marks() {
    let target = target_from_steps(&scale8(), &shape(GlideCurve::Linear, 120.0), HOP, 80.0);
    let attempt: Vec<CurveSample> = target
        .points
        .iter()
        .enumerate()
        .map(|(k, m)| CurveSample { t_ms: k as f64 * HOP, midi: *m, clarity: if m.is_some() { 1.0 } else { 0.0 } })
        .collect();
    for al in [ContourAlignment::Fixed, ContourAlignment::Dtw] {
        let r = evaluate(&target, &attempt, &params(al)).report;
        assert!(!r.uncertain);
        assert!(r.overall.unwrap() > 99.9, "{al:?}: {:?}", r.overall);
        assert!((r.coverage - 1.0).abs() < 1e-6);
        assert!(r.regions.iter().all(|g| g.median_cents.unwrap().abs() < 1e-3));
    }
}

#[test]
fn sliding_singer_is_not_penalised_against_steps() {
    let notes = scale8();
    let attempt = sing(3200.0, glider(&notes, 120.0, 0.0, 0.0));
    let target = target_from_steps(&notes, &GlideShape::default(), HOP, 160.0);
    let lenient = evaluate(&target, &attempt, &params(ContourAlignment::Fixed)).report;
    let strict = evaluate(
        &target_from_steps(&notes, &GlideShape::default(), HOP, 0.0),
        &attempt,
        &EvalParams { transition_weight: 1.0, residual_smooth_ms: 0.0, ..params(ContourAlignment::Fixed) },
    )
    .report;
    assert!(lenient.overall.unwrap() > 97.0, "lenient {:?}", lenient.overall);
    assert!(strict.overall.unwrap() < lenient.overall.unwrap() - 3.0, "strict {:?}", strict.overall);
    // Against a glide target of the same shape, glide frames count and still score.
    let glided = target_from_steps(&notes, &shape(GlideCurve::Linear, 120.0), HOP, 160.0);
    let r = evaluate(&glided, &attempt, &params(ContourAlignment::Fixed)).report;
    assert!(r.overall.unwrap() > 97.0, "glided {:?}", r.overall);
}

#[test]
fn constant_flatness_is_measured_per_region() {
    let notes = scale8();
    let target = target_from_steps(&notes, &GlideShape::default(), HOP, 120.0);
    let attempt = sing(3200.0, glider(&notes, 0.0, 0.0, -30.0));
    let r = evaluate(&target, &attempt, &params(ContourAlignment::Fixed)).report;
    for g in &r.regions {
        assert!((g.median_cents.unwrap() + 30.0).abs() < 0.5, "{g:?}");
        assert!(g.spread_cents.unwrap() < 1.0);
    }
    // credit(30) = 1 − 20/40 = 0.5
    assert!((r.intonation.unwrap() - 50.0).abs() < 1.0, "{:?}", r.intonation);
}

#[test]
fn dtw_absorbs_a_late_slow_attempt() {
    let notes = scale8();
    let target = target_from_steps(&notes, &shape(GlideCurve::Linear, 100.0), HOP, 120.0);
    // 20% slower and 400 ms late, with ±30-cent vibrato.
    let attempt = sing(4400.0, |t| {
        let u = (t - 400.0) / 1.2;
        if u < 0.0 {
            None
        } else {
            glider(&notes, 100.0, 30.0, 0.0)(u)
        }
    });
    let dtw = evaluate(&target, &attempt, &params(ContourAlignment::Dtw)).report;
    let fixed = evaluate(&target, &attempt, &params(ContourAlignment::Fixed)).report;
    assert_eq!(dtw.alignment, ContourAlignment::Dtw);
    assert!((dtw.tempo_ratio - 1.2).abs() < 0.05, "ratio {}", dtw.tempo_ratio);
    assert!((dtw.offset_ms - 400.0).abs() < 30.0, "offset {}", dtw.offset_ms);
    assert!(dtw.overall.unwrap() > 85.0, "dtw {:?}", dtw.overall);
    assert!(fixed.overall.unwrap() < 40.0, "fixed {:?}", fixed.overall);
    assert!(dtw.regions.iter().all(|g| g.median_cents.unwrap().abs() < 12.0), "{:?}", dtw.regions);
}

#[test]
fn silence_is_uncertain_not_zero() {
    let target = target_from_steps(&notes3(), &GlideShape::default(), HOP, 80.0);
    let r = evaluate(&target, &sing(1500.0, |_| None), &params(ContourAlignment::Dtw)).report;
    assert!(r.uncertain);
    assert_eq!(r.overall, None);
    assert_eq!(r.intonation, None);
    assert!(r.regions.iter().all(|g| g.uncertain && g.missed));
}

#[test]
fn partial_singing_lowers_coverage_and_marks_missed_regions() {
    let notes = scale8();
    let target = target_from_steps(&notes, &GlideShape::default(), HOP, 120.0);
    let attempt = sing(3200.0, |t| if t < 1600.0 { glider(&notes, 0.0, 0.0, 0.0)(t) } else { None });
    let r = evaluate(&target, &attempt, &params(ContourAlignment::Fixed)).report;
    assert!((r.coverage - 0.5).abs() < 0.05, "{}", r.coverage);
    assert!((r.overall.unwrap() - 50.0).abs() < 5.0);
    assert!(r.intonation.unwrap() > 99.0);
    assert!(r.regions[..4].iter().all(|g| !g.missed));
    assert!(r.regions[4..].iter().all(|g| g.missed && g.uncertain));
}

#[test]
fn transposition_is_measured_not_penalised() {
    let notes = scale8();
    let target = target_from_steps(&notes, &GlideShape::default(), HOP, 120.0);
    let attempt = sing(3200.0, glider(&notes, 0.0, 0.0, 300.0));
    let p = EvalParams { transposition: true, ..params(ContourAlignment::Dtw) };
    let r = evaluate(&target, &attempt, &p).report;
    assert_eq!(r.transposition_semitones, 3);
    assert!(r.overall.unwrap() > 95.0);
    let octave = sing(3200.0, glider(&notes, 0.0, 0.0, -1200.0));
    let r = evaluate(&target, &octave, &EvalParams { octave_invariant: true, ..params(ContourAlignment::Dtw) }).report;
    assert!(r.overall.unwrap() > 95.0);
}

/// `scale8` sung through without its third note (64), legato at the same pace,
/// sliding `slide_ms` between notes (a 62 → 65 slide passes through 64).
fn skip_third(slide_ms: f64) -> Vec<CurveSample> {
    let mut kept = scale8();
    kept.remove(2);
    let kept: Vec<StepNote> = kept
        .iter()
        .enumerate()
        .map(|(i, n)| StepNote { start_ms: i as f64 * 400.0, end_ms: i as f64 * 400.0 + 360.0, midi: n.midi })
        .collect();
    let len = kept.len() as f64 * 400.0;
    sing(len, move |t| glider(&kept, slide_ms, 20.0, 0.0)(t))
}

#[test]
fn a_note_left_out_while_singing_through_is_skipped_not_off() {
    let notes = scale8();
    let target = target_from_steps(&notes, &GlideShape::default(), HOP, 120.0);
    let only =
        |share: f64, span: f64| EvalParams { skip_share: share, skip_min_span: span, ..params(ContourAlignment::Dtw) };
    for slide in [60.0, 0.0] {
        let r = evaluate(&target, &skip_third(slide), &params(ContourAlignment::Dtw)).report;
        let g = &r.regions[2];
        assert!(g.skipped && g.missed, "slide {slide}: left-out note {g:?}");
        for (i, g) in r.regions.iter().enumerate().filter(|(i, _)| *i != 2) {
            assert!(!g.skipped && !g.missed, "slide {slide}: region {i}: {g:?}");
        }
        // With the checks off it is not missed (the old behaviour).
        let off = evaluate(&target, &skip_third(slide), &only(0.0, 0.0)).report;
        assert!(!off.regions[2].missed && !off.regions[2].skipped, "{:?}", off.regions[2]);
    }
    // Sliding through, DTW squeezes the note onto the passing pitch (the span check finds it);
    // jumping, it lands on a neighbour's pitch (the neighbour check finds it).
    assert!(evaluate(&target, &skip_third(60.0), &only(0.0, 0.25)).report.regions[2].skipped);
    let g = evaluate(&target, &skip_third(0.0), &only(0.6, 0.0)).report.regions[2];
    assert!(g.skipped, "{g:?}");
}

#[test]
fn off_late_and_vibrato_notes_are_not_skipped() {
    let notes = scale8();
    let target = target_from_steps(&notes, &shape(GlideCurve::Linear, 100.0), HOP, 120.0);
    // Late and slow with vibrato (DTW): every note is there.
    let late = sing(4400.0, |t| {
        let u = (t - 400.0) / 1.2;
        if u < 0.0 {
            None
        } else {
            glider(&notes, 100.0, 30.0, 0.0)(u)
        }
    });
    let r = evaluate(&target, &late, &params(ContourAlignment::Dtw)).report;
    assert!(r.regions.iter().all(|g| !g.skipped), "{:?}", r.regions);
    // A note sung a semitone flat into a gap between its neighbours (64 → 63: 62 and 65 are
    // further away) is off, not skipped.
    let mut wrong = notes.clone();
    wrong[2].midi = 63.0;
    let r = evaluate(&target, &sing(3200.0, glider(&wrong, 0.0, 0.0, 0.0)), &params(ContourAlignment::Dtw)).report;
    assert!(!r.regions[2].skipped && !r.regions[2].missed, "{:?}", r.regions[2]);
    assert!(r.regions[2].median_cents.unwrap() < -60.0, "{:?}", r.regions[2]);
}

#[test]
fn skip_check_is_dtw_only() {
    let notes = scale8();
    let target = target_from_steps(&notes, &GlideShape::default(), HOP, 120.0);
    let r = evaluate(&target, &skip_third(60.0), &params(ContourAlignment::Fixed)).report;
    assert!(r.regions.iter().all(|g| !g.skipped));
}

fn reference_curve() -> (Vec<CurveSample>, Vec<StepNote>) {
    let notes = vec![
        StepNote { start_ms: 100.0, end_ms: 600.0, midi: 57.0 },
        StepNote { start_ms: 600.0, end_ms: 1100.0, midi: 60.0 },
        StepNote { start_ms: 1400.0, end_ms: 1900.0, midi: 59.0 },
    ];
    // A slightly sharp singer (+12¢) gliding up into note 2, breath before note 3, vibrato.
    let samples = sing(2000.0, |t| {
        let base = if t < 100.0 || (1100.0..1400.0).contains(&t) || t >= 1900.0 {
            return None;
        } else if t < 540.0 {
            57.0
        } else if t < 660.0 {
            57.0 + 3.0 * (t - 540.0) / 120.0
        } else if t < 1100.0 {
            60.0
        } else {
            59.0
        };
        Some(base + 0.12 + 0.2 * (std::f64::consts::TAU * 5.0 * t / 1000.0).sin())
    });
    (samples, notes)
}

#[test]
fn recorded_curves_keep_gaps_and_can_be_centred() {
    let (samples, notes) = reference_curve();
    let raw = target_from_curve(&samples, &notes, 2000.0, HOP, 0.8, 50.0, false, 80.0);
    assert_eq!(raw.points[125], None, "the breath stays a gap");
    assert_eq!(raw.kinds[125], FrameKind::Gap);
    assert!(raw.points[60].is_some());
    assert_eq!(raw.region_of[30], Some(0));
    let centred = target_from_curve(&samples, &notes, 2000.0, HOP, 0.8, 50.0, true, 80.0);
    let mut vals: Vec<f64> = (0..centred.points.len())
        .filter(|&k| centred.region_of[k] == Some(1))
        .filter_map(|k| centred.points[k].map(f64::from))
        .collect();
    assert!((median(&mut vals).unwrap() - 60.0).abs() < 1e-4);
    // Singing the same curve back scores fully against the raw curve.
    let r = evaluate(&raw, &samples, &params(ContourAlignment::Dtw)).report;
    assert!(r.overall.unwrap() > 97.0, "{:?}", r.overall);
}

// ---- shared vectors ---------------------------------------------------------------------

fn steps_case(name: &str, notes: &[StepNote], glide: GlideShape, window: f64) -> (Value, TargetContour) {
    let t = target_from_steps(notes, &glide, HOP, window);
    (
        json!({ "name": name, "source": "steps", "notes": notes, "glide": glide, "hopMs": HOP, "transitionWindowMs": window }),
        t,
    )
}

fn vectors() -> Value {
    let progress: Vec<Value> = [
        (GlideCurve::Step, 0.5),
        (GlideCurve::Linear, 0.5),
        (GlideCurve::Ease, 0.5),
        (GlideCurve::Radius, 0.2),
        (GlideCurve::Radius, 0.5),
        (GlideCurve::Radius, 1.0),
    ]
    .iter()
    .map(|&(c, r)| {
        let values: Vec<f64> = (0..=10).map(|i| glide_progress(c, i as f64 / 10.0, r)).collect();
        json!({ "curve": c, "radius": r, "values": values })
    })
    .collect();

    let mut targets = Vec::new();
    let cases = [
        steps_case("steps", &notes3(), GlideShape::default(), 80.0),
        steps_case("linear centred", &notes3(), shape(GlideCurve::Linear, 100.0), 80.0),
        steps_case(
            "ease arrive fraction",
            &notes3(),
            GlideShape {
                curve: GlideCurve::Ease,
                length_mode: GlideLengthMode::Fraction,
                length_fraction: 0.3,
                placement: GlidePlacement::Arrive,
                ..GlideShape::default()
            },
            60.0,
        ),
        steps_case("radius", &scale8(), GlideShape { radius: 0.7, ..shape(GlideCurve::Radius, 140.0) }, 100.0),
    ];
    for (input, t) in &cases {
        targets.push(json!({ "input": input, "expected": t }));
    }
    let (samples, notes) = reference_curve();
    for centre in [false, true] {
        let t = target_from_curve(&samples, &notes, 2000.0, HOP, 0.8, 50.0, centre, 80.0);
        targets.push(json!({
            "input": { "name": format!("curve centre={centre}"), "source": "curve", "samples": samples, "notes": notes,
                       "durationMs": 2000.0, "hopMs": HOP, "minClarity": 0.8, "smoothMs": 50.0, "centreNotes": centre,
                       "transitionWindowMs": 80.0 },
            "expected": t,
        }));
    }

    let notes = scale8();
    let late_slow = sing(4400.0, |t| {
        let u = (t - 400.0) / 1.2;
        if u < 0.0 {
            None
        } else {
            glider(&notes, 100.0, 30.0, 0.0)(u)
        }
    });
    let flat = sing(3200.0, glider(&notes, 120.0, 20.0, -30.0));
    let half = sing(3200.0, |t| if t < 1600.0 { glider(&notes, 0.0, 0.0, 0.0)(t) } else { None });
    let up3 = sing(3200.0, glider(&notes, 60.0, 0.0, 300.0));
    let evals: Vec<(&str, usize, Vec<CurveSample>, EvalParams)> = vec![
        ("fixed flat sliding vs steps", 0, flat.clone(), params(ContourAlignment::Fixed)),
        ("dtw late slow vs linear", 1, late_slow, params(ContourAlignment::Dtw)),
        ("fixed half sung", 0, half, params(ContourAlignment::Fixed)),
        (
            "dtw transposed",
            0,
            up3,
            EvalParams {
                transposition: true,
                glide_weight: 0.5,
                transition_weight: 0.25,
                ..params(ContourAlignment::Dtw)
            },
        ),
        ("dtw recorded curve", 2, samples.clone(), params(ContourAlignment::Dtw)),
        ("dtw skipped note", 0, skip_third(60.0), params(ContourAlignment::Dtw)),
        ("dtw skipped note jumping", 0, skip_third(0.0), params(ContourAlignment::Dtw)),
        (
            "fixed offset ratio",
            1,
            flat,
            EvalParams { offset_ms: -50.0, tempo_ratio: 1.05, ..params(ContourAlignment::Fixed) },
        ),
    ];
    let eval_targets = [
        steps_case("scale steps", &notes, GlideShape::default(), 120.0),
        steps_case("scale linear", &notes, shape(GlideCurve::Linear, 100.0), 120.0),
    ];
    let curve_input = json!({ "name": "curve", "source": "curve", "samples": samples, "notes": reference_curve().1,
        "durationMs": 2000.0, "hopMs": HOP, "minClarity": 0.8, "smoothMs": 50.0, "centreNotes": false, "transitionWindowMs": 80.0 });
    let curve_target = target_from_curve(&samples, &reference_curve().1, 2000.0, HOP, 0.8, 50.0, false, 80.0);
    let mut evaluations = Vec::new();
    for (name, which, attempt, p) in evals {
        let (input, target) = match which {
            0 => (eval_targets[0].0.clone(), eval_targets[0].1.clone()),
            1 => (eval_targets[1].0.clone(), eval_targets[1].1.clone()),
            _ => (curve_input.clone(), curve_target.clone()),
        };
        let out = evaluate(&target, &attempt, &p);
        evaluations.push(json!({ "name": name, "target": input, "attempt": attempt, "params": p, "expected": out }));
    }
    json!({
        "_doc": "Generated by crates/voiceloop-analysis/src/contour/tests.rs (UPDATE_CONTOUR_VECTORS=1). Checked by src/session/contour.test.ts.",
        "progress": progress,
        "targets": targets,
        "evaluations": evaluations,
    })
}

#[test]
fn shared_vectors_are_current() {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/testdata/contour_vectors.json");
    let text = serde_json::to_string(&vectors()).unwrap() + "\n";
    if std::env::var_os("UPDATE_CONTOUR_VECTORS").is_some() {
        std::fs::write(path, &text).unwrap();
    }
    let on_disk = std::fs::read_to_string(path).expect("run with UPDATE_CONTOUR_VECTORS=1 to create the vectors");
    assert!(on_disk == text, "contour_vectors.json is stale: rerun with UPDATE_CONTOUR_VECTORS=1");
}
