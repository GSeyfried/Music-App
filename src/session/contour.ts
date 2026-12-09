// Target contour model, TypeScript twin of crates/voiceloop-analysis/src/contour.rs
// (read its module docs for the model and the score formula). Used for live,
// per-frame feedback (Scales, the Pitch Glider, the Practice live overlay) and
// to redraw a scored attempt's curve. Pure and tested: contour.test.ts checks
// it against the vectors the Rust tests write
// (crates/voiceloop-analysis/testdata/contour_vectors.json).
//
// Numerics follow Rust step by step: f32 values are rounded with Math.fround
// where Rust stores f32, and rounding is floor(x + 0.5) (Math.round differs
// from Rust's round at −0.5). Keep the two files in sync by hand.

import type {
  ContourAlignment,
  ContourEvaluation,
  ContourRegionResult,
  CurveSample,
  EvalParams,
  FrameKind,
  GlideCurve,
  GlideShape,
  StepNote,
  TargetContour,
  TraceFrame,
} from "../models/domain";

/** The live tracker's hop. */
export const CONTOUR_HOP_MS = 10;

export const DEFAULT_GLIDE: GlideShape = {
  curve: "step",
  lengthMode: "ms",
  lengthMs: 150,
  lengthFraction: 0.25,
  radius: 0.5,
  placement: "centred",
  maxJoinGapMs: 300,
};

export const DEFAULT_EVAL_PARAMS: EvalParams = {
  alignment: "dtw",
  offsetMs: 0,
  tempoRatio: 1,
  dtwBandMs: 300,
  glideWeight: 1,
  transitionWeight: 0,
  minClarity: 0.8,
  minFrames: 4,
  minCoverage: 0.3,
  fullCreditCents: 10,
  zeroCreditCents: 50,
  residualSmoothMs: 200,
  octaveInvariant: false,
  transposition: false,
  skipShare: 0.6,
  skipNeighbourCents: 50,
  skipMinSpan: 0.25,
};

const f32 = Math.fround;
const rnd = (x: number) => Math.floor(x + 0.5);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Progress 0..1 along a transition at `u` (0..1 of its length). */
export function glideProgress(curve: GlideCurve, u: number, radius: number): number {
  u = clamp(u, 0, 1);
  switch (curve) {
    case "step":
      return u < 0.5 ? 0 : 1;
    case "linear":
      return u;
    case "ease":
      return u * u * (3 - 2 * u);
    case "radius": {
      const k = clamp(radius, 0, 1) / 2;
      if (k <= 1e-6) return u;
      const v = 1 / (1 - k);
      if (u < k) return (v * u * u) / (2 * k);
      if (u <= 1 - k) return v * (u - k / 2);
      return 1 - (v * (1 - u) * (1 - u)) / (2 * k);
    }
  }
}

function markTransitions(kinds: FrameKind[], hop: number, edges: number[], windowMs: number): void {
  if (windowMs <= 0) return;
  const half = windowMs / 2;
  for (const e of edges) {
    const lo = Math.max(0, Math.ceil((e - half) / hop));
    const hi = Math.floor((e + half) / hop);
    if (hi < 0) continue;
    const top = Math.min(hi, Math.max(0, kinds.length - 1));
    for (let k = lo; k <= top; k++) if (k < kinds.length && kinds[k] === "hold") kinds[k] = "transition";
  }
}

/** Steps joined by glides (see contour.rs `target_from_steps`). */
export function targetFromSteps(notes: readonly StepNote[], glide: GlideShape, hopMs = CONTOUR_HOP_MS, transitionWindowMs = 120): TargetContour {
  const n = notes.length;
  const g = {
    lengthMs: f32(glide.lengthMs),
    lengthFraction: f32(glide.lengthFraction),
    radius: f32(glide.radius),
    maxJoinGapMs: f32(glide.maxJoinGapMs),
  };
  const hold = notes.map((s) => [s.startMs, Math.max(s.endMs, s.startMs)] as [number, number]);
  const glides: ([number, number] | null)[] = Array.from({ length: Math.max(0, n - 1) }, () => null);
  for (let i = 0; i + 1 < n; i++) {
    const a = notes[i];
    const b = notes[i + 1];
    const gap = b.startMs - a.endMs;
    if (gap < -1e-9 || gap > g.maxJoinGapMs || glide.curve === "step") continue;
    const da = a.endMs - a.startMs;
    const db = b.endMs - b.startMs;
    const len = Math.max(0, glide.lengthMode === "ms" ? g.lengthMs : g.lengthFraction * Math.min(da, db));
    if (len <= 0) continue;
    let g0: number;
    let g1: number;
    if (glide.placement === "centred") {
      const c = (a.endMs + b.startMs) / 2;
      const half = Math.max(len, gap) / 2;
      g0 = c - half;
      g1 = c + half;
    } else {
      g0 = Math.min(a.endMs, b.startMs - len);
      g1 = b.startMs;
    }
    g0 = Math.max(g0, a.startMs + da / 2);
    g1 = Math.max(Math.min(g1, b.startMs + db / 2), g0);
    if (g1 - g0 <= 1e-9) continue;
    hold[i][1] = Math.min(hold[i][1], g0);
    hold[i + 1][0] = Math.max(hold[i + 1][0], g1);
    glides[i] = [g0, g1];
  }
  const end = notes.reduce((m, s) => Math.max(m, s.endMs), 0);
  const frames = n === 0 ? 0 : Math.floor(end / hopMs) + 1;
  const points: (number | null)[] = new Array(frames).fill(null);
  const kinds: FrameKind[] = new Array(frames).fill("gap");
  const regionOf: (number | null)[] = new Array(frames).fill(null);
  for (let k = 0; k < frames; k++) {
    const t = k * hopMs;
    for (let i = 0; i < n; i++) {
      if (t >= hold[i][0] && t < hold[i][1]) {
        points[k] = f32(notes[i].midi);
        kinds[k] = "hold";
        regionOf[k] = i;
        break;
      }
      const gl = glides[i];
      if (gl && t >= gl[0] && t < gl[1]) {
        const u = (t - gl[0]) / (gl[1] - gl[0]);
        const p = glideProgress(glide.curve, u, g.radius);
        const from = f32(notes[i].midi);
        const to = f32(notes[i + 1].midi);
        points[k] = f32(from + (to - from) * p);
        kinds[k] = "glide";
        regionOf[k] = u < 0.5 ? i : i + 1;
        break;
      }
    }
  }
  const edges: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!(i > 0 && glides[i - 1])) edges.push(hold[i][0]);
    if (!glides[i]) edges.push(hold[i][1]);
  }
  markTransitions(kinds, hopMs, edges, transitionWindowMs);
  return { hopMs, points, kinds, regionOf, regions: notes.map((s) => ({ startMs: s.startMs, endMs: s.endMs, midi: f32(s.midi) })) };
}

/** Readings resampled onto the hop grid (nearest within 0.75 hop, pitched and clear enough). */
export function resample(samples: readonly CurveSample[], hopMs: number, durationMs: number, minClarity: number): (number | null)[] {
  const frames = durationMs < 0 ? 0 : Math.floor(durationMs / hopMs) + 1;
  const out: (number | null)[] = new Array(frames).fill(null);
  if (samples.length === 0) return out;
  const minC = f32(minClarity);
  let i = 0;
  for (let k = 0; k < frames; k++) {
    const t = k * hopMs;
    while (i < samples.length && samples[i].tMs < t) i++;
    let best: CurveSample | null = null;
    for (const c of [i - 1, i]) {
      const s = samples[c];
      if (c < 0 || !s) continue;
      if (best === null || Math.abs(s.tMs - t) < Math.abs(best.tMs - t)) best = s;
    }
    if (best && Math.abs(best.tMs - t) <= 0.75 * hopMs && f32(best.clarity) >= minC && best.midi !== null) out[k] = f32(best.midi);
  }
  return out;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const n = v.length;
  return n % 2 === 1 ? v[(n - 1) / 2] : 0.5 * (v[n / 2 - 1] + v[n / 2]);
}

/** A recorded reference curve as a target (see contour.rs `target_from_curve`). */
export function targetFromCurve(
  samples: readonly CurveSample[],
  notes: readonly StepNote[],
  durationMs: number,
  opts: { hopMs?: number; minClarity?: number; smoothMs?: number; centreNotes?: boolean; transitionWindowMs?: number } = {},
): TargetContour {
  const hop = opts.hopMs ?? CONTOUR_HOP_MS;
  const raw = resample(samples, hop, durationMs, opts.minClarity ?? 0.8);
  const frames = raw.length;
  let w = Math.max(0, rnd((opts.smoothMs ?? 50) / hop));
  if (w % 2 === 0) w += 1;
  const half = Math.floor(w / 2);
  const smooth: (number | null)[] = new Array(frames).fill(null);
  for (let k = 0; k < frames; k++) {
    if (raw[k] === null) continue;
    const window: number[] = [];
    for (let i = Math.max(0, k - half); i < Math.min(frames, k + half + 1); i++) if (raw[i] !== null) window.push(raw[i] as number);
    smooth[k] = median(window);
  }
  const regionOf: (number | null)[] = new Array(frames).fill(null);
  for (let k = 0; k < frames; k++) {
    const t = k * hop;
    const i = notes.findIndex((s) => t >= s.startMs && t < s.endMs);
    regionOf[k] = i < 0 ? null : i;
  }
  if (opts.centreNotes) {
    notes.forEach((s, i) => {
      const vals: number[] = [];
      for (let k = 0; k < frames; k++) if (regionOf[k] === i && smooth[k] !== null) vals.push(smooth[k] as number);
      const m = median(vals);
      if (m === null) return;
      const off = f32(s.midi) - m;
      for (let k = 0; k < frames; k++) if (regionOf[k] === i && smooth[k] !== null) smooth[k] = (smooth[k] as number) + off;
    });
  }
  const kinds: FrameKind[] = smooth.map((v) => (v === null ? "gap" : "hold"));
  const edges = notes.flatMap((s) => [s.startMs, s.endMs]);
  for (let k = 1; k < frames; k++) if ((smooth[k] === null) !== (smooth[k - 1] === null)) edges.push((k - 0.5) * hop);
  markTransitions(kinds, hop, edges, opts.transitionWindowMs ?? 120);
  return {
    hopMs: hop,
    points: smooth.map((v) => (v === null ? null : f32(v))),
    kinds,
    regionOf,
    regions: notes.map((s) => ({ startMs: s.startMs, endMs: s.endMs, midi: f32(s.midi) })),
  };
}

// ---- evaluation ----------------------------------------------------------------------

const DTW_SLOPE_PENALTY = 0.05;
const DTW_MISMATCH_COST = 0.5;

function fold(d: number, octaveInvariant: boolean): number {
  if (!octaveInvariant) return d;
  const x = (d + 6) % 12;
  return (x < 0 ? x + 12 : x) - 6;
}

function credit(cents: number, full: number, zero: number): number {
  return clamp(1 - (Math.abs(cents) - full) / (zero - full), 0, 1);
}

function dtwCost(t: number | null, a: number | null, shift: number, oct: boolean): number {
  if (t !== null && a !== null) return Math.min(Math.abs(fold(a - shift - t, oct)), 2) / 2;
  if (t === null && a === null) return 0;
  return DTW_MISMATCH_COST;
}

function dtw(target: (number | null)[], attempt: (number | null)[], k0: number, k1: number, j0: number, j1: number, bandFrames: number, shift: number, oct: boolean): number[] | null {
  const n = k1 - k0 + 1;
  const m = j1 - j0 + 1;
  const s = n > 1 ? (m - 1) / (n - 1) : 0;
  let band = Math.max(bandFrames, Math.ceil(s) + 1);
  if (s > 0) band = Math.max(band, Math.ceil(1 / s) + 1);
  band = Math.min(band, m + 1);
  const lo: number[] = [];
  const hi: number[] = [];
  for (let r = 0; r < n; r++) {
    lo.push(Math.max(Math.floor(j0 + s * r - band), j0));
    hi.push(Math.min(Math.ceil(j0 + s * r + band), j1));
  }
  const d: Float64Array[] = [];
  const mv: Uint8Array[] = []; // 0 diag, 1 up, 2 left, 3 start
  const get = (r: number, j: number) => (j < lo[r] || j > hi[r] ? Infinity : d[r][j - lo[r]]);
  for (let r = 0; r < n; r++) {
    const width = hi[r] + 1 - lo[r];
    const row = new Float64Array(width).fill(Infinity);
    const mrow = new Uint8Array(width).fill(3);
    d.push(row);
    mv.push(mrow);
    for (let j = lo[r]; j <= hi[r]; j++) {
      const c = dtwCost(target[k0 + r], attempt[j], shift, oct);
      if (r === 0 && j === j0) {
        row[0] = c;
        continue;
      }
      let best = Infinity;
      let how = 3;
      if (r > 0 && j > j0) {
        const v = get(r - 1, j - 1);
        if (v < best) {
          best = v;
          how = 0;
        }
      }
      if (r > 0) {
        const v = get(r - 1, j) + DTW_SLOPE_PENALTY;
        if (v < best) {
          best = v;
          how = 1;
        }
      }
      if (j > lo[r]) {
        const v = row[j - 1 - lo[r]] + DTW_SLOPE_PENALTY;
        if (v < best) {
          best = v;
          how = 2;
        }
      }
      row[j - lo[r]] = c + best;
      mrow[j - lo[r]] = how;
    }
  }
  if (!Number.isFinite(get(n - 1, j1))) return null;
  const matched: number[][] = Array.from({ length: n }, () => []);
  let r = n - 1;
  let j = j1;
  for (;;) {
    matched[r].push(j);
    const how = mv[r][j - lo[r]];
    if (how === 0) {
      r -= 1;
      j -= 1;
    } else if (how === 1) r -= 1;
    else if (how === 2) j -= 1;
    else break;
  }
  return matched.map((js, row) => {
    let best = js[0];
    let bc = Infinity;
    for (let i = js.length - 1; i >= 0; i--) {
      const c = dtwCost(target[k0 + row], attempt[js[i]], shift, oct);
      if (c < bc) {
        bc = c;
        best = js[i];
      }
    }
    return best;
  });
}

// A note left out while singing through (contour.rs `squeezed`, `on_neighbour`):
// DTW squeezes its frames onto a few attempt frames, or lets them land on a
// neighbouring note's pitch. Either way the region is skipped (DTW only).

function squeezed(js: number[], ratio: number, p: EvalParams): boolean {
  const span = p.skipMinSpan ?? 0;
  if (span <= 0 || js.length === 0) return false;
  return new Set(js).size < span * js.length * ratio;
}

function onNeighbour(regions: TargetContour["regions"], r: number, sung: number[], p: EvalParams): boolean {
  const share = p.skipShare ?? 0;
  if (share <= 0 || sung.length === 0) return false;
  const own = f32(regions[r].midi);
  const tol = (p.skipNeighbourCents ?? 50) / 100;
  const neighbours = [regions[r - 1], regions[r + 1]]
    .filter((g): g is TargetContour["regions"][number] => !!g)
    .map((g) => f32(g.midi))
    .filter((m) => Math.abs(fold(m - own, p.octaveInvariant)) > tol);
  if (neighbours.length === 0) return false;
  let hits = 0;
  for (const a of sung) {
    const dOwn = Math.abs(fold(a - own, p.octaveInvariant));
    if (
      neighbours.some((m) => {
        const d = Math.abs(fold(a - m, p.octaveInvariant));
        return d <= tol && d < dOwn;
      })
    )
      hits += 1;
  }
  return hits >= share * sung.length;
}

/** Score `attempt` against `target` (see contour.rs `evaluate` and its module docs). */
export function evaluateContour(target: TargetContour, attempt: readonly CurveSample[], p: EvalParams = DEFAULT_EVAL_PARAMS): ContourEvaluation {
  const hop = target.hopMs;
  const attemptEnd = attempt.length ? attempt[attempt.length - 1].tMs : 0;
  const sung = resample(attempt, hop, attemptEnd, p.minClarity);
  const tgt = target.points.map((v) => (v === null ? null : f32(v)));
  const nk = tgt.length;
  const oct = p.octaveInvariant;
  let shift = 0;
  if (p.transposition) {
    const a = median(sung.filter((v): v is number => v !== null));
    const t = median(tgt.filter((v): v is number => v !== null));
    if (a !== null && t !== null) shift = rnd(fold(a - t, oct));
  }
  const aligned: (number | null)[] = new Array(nk).fill(null);
  let alignment: ContourAlignment = "fixed";
  let ratio = p.tempoRatio;
  let offset = p.offsetMs;
  if (p.alignment === "fixed") {
    for (let k = 0; k < nk; k++) {
      const j = rnd((k * hop * ratio + offset) / hop);
      if (j >= 0 && j < sung.length) aligned[k] = j;
    }
  } else {
    alignment = "dtw";
    const k0 = tgt.findIndex((v) => v !== null);
    const j0 = sung.findIndex((v) => v !== null);
    let k1 = -1;
    let j1 = -1;
    for (let k = nk - 1; k >= 0; k--) if (tgt[k] !== null) { k1 = k; break; }
    for (let j = sung.length - 1; j >= 0; j--) if (sung[j] !== null) { j1 = j; break; }
    if (k0 >= 0 && j0 >= 0) {
      ratio = k1 > k0 ? (j1 - j0) / (k1 - k0) : 1;
      const js = dtw(tgt, sung, k0, k1, j0, j1, p.dtwBandMs / hop, shift, oct);
      if (js) js.forEach((j, r) => (aligned[k0 + r] = j));
      else for (let r = 0; r <= k1 - k0; r++) aligned[k0 + r] = rnd(j0 + r * ratio);
      offset = j0 * hop - k0 * hop * ratio;
    }
  }

  const weightOf = (kind: FrameKind) => (kind === "hold" ? 1 : kind === "glide" ? p.glideWeight : kind === "transition" ? p.transitionWeight : 0);
  const nr = target.regions.length;
  const wOf = new Array<number>(nk).fill(0);
  const resOf: (number | null)[] = new Array(nk).fill(null);
  const trace: TraceFrame[] = [];
  for (let k = 0; k < nk; k++) {
    const t = tgt[k];
    wOf[k] = t !== null ? weightOf(target.kinds[k]) : 0;
    const j = aligned[k];
    const a = j === null ? null : sung[j];
    resOf[k] = t !== null && a !== null ? fold(a - shift - t, oct) * 100 : null;
    trace.push({
      tMs: f32(k * hop),
      target: target.points[k] === null ? null : f32(target.points[k] as number),
      sung: a === null ? null : f32(a - shift),
      residualCents: resOf[k] === null ? null : f32(resOf[k] as number),
      smoothedCents: null,
      weight: f32(wOf[k]),
    });
  }
  const half = Math.max(0, Math.floor(p.residualSmoothMs / hop / 2));
  const smoothed: (number | null)[] = new Array(nk).fill(null);
  for (let k = 0; k < nk; k++) {
    if (resOf[k] === null || !(wOf[k] > 0)) continue;
    let sum = 0;
    let cnt = 0;
    for (let i = Math.max(0, k - half); i <= Math.min(nk - 1, k + half); i++) {
      if (target.regionOf[i] !== target.regionOf[k]) continue;
      const r = resOf[i];
      if (r !== null && wOf[i] > 0) {
        sum += r;
        cnt += 1;
      }
    }
    smoothed[k] = sum / cnt;
  }
  let wAll = 0;
  let wSung = 0;
  let wCredit = 0;
  let frames = 0;
  let sungFrames = 0;
  const residuals: number[] = [];
  const regRes: number[][] = Array.from({ length: nr }, () => []);
  const regSmooth: number[][] = Array.from({ length: nr }, () => []);
  const regW = Array.from({ length: nr }, () => ({ wa: 0, ws: 0, f: 0, sf: 0 }));
  const regSung: number[][] = Array.from({ length: nr }, () => []);
  const regJs: number[][] = Array.from({ length: nr }, () => []);
  for (let k = 0; k < nk; k++) {
    const w = wOf[k];
    trace[k].smoothedCents = smoothed[k] === null ? null : f32(smoothed[k] as number);
    if (w <= 0) continue;
    frames += 1;
    wAll += w;
    const ro = target.regionOf[k];
    const region = ro !== null && ro < nr ? ro : null;
    if (region !== null) {
      regW[region].wa += w;
      regW[region].f += 1;
    }
    const res = resOf[k];
    const sm = smoothed[k];
    if (res !== null && sm !== null) {
      sungFrames += 1;
      wSung += w;
      wCredit += w * credit(sm, p.fullCreditCents, p.zeroCreditCents);
      residuals.push(sm);
      if (region !== null) {
        regW[region].ws += w;
        regW[region].sf += 1;
        regRes[region].push(res);
        regSmooth[region].push(sm);
        const j = aligned[k];
        if (j !== null) {
          regJs[region].push(j);
          const a = sung[j];
          if (a !== null) regSung[region].push(a - shift);
        }
      }
    }
  }
  const minTotal = Math.max(p.minFrames, Math.ceil(0.1 * frames));
  const uncertain = sungFrames < minTotal || frames === 0;
  const coverage = wAll > 0 ? wSung / wAll : 0;
  const intonation = !uncertain && wSung > 0 ? (100 * wCredit) / wSung : null;
  const overall = !uncertain && wAll > 0 ? (100 * wCredit) / wAll : null;
  const medianCents = median(residuals);
  const medianAbs = median(residuals.map(Math.abs));
  const opt = (v: number | null) => (v === null ? null : f32(v));
  const regions: ContourRegionResult[] = target.regions.map((g, r) => {
    const { wa, ws, f, sf } = regW[r];
    const regUncertain = sf < Math.max(p.minFrames, 1);
    const med = regUncertain ? null : median(regSmooth[r]);
    const raw = regUncertain ? null : median(regRes[r]);
    const spread = raw === null ? null : median(regRes[r].map((x) => Math.abs(x - raw)));
    const cov = wa > 0 ? ws / wa : 0;
    const skipped = alignment === "dtw" && !regUncertain && (squeezed(regJs[r], ratio, p) || onNeighbour(target.regions, r, regSung[r], p));
    return {
      index: r,
      startMs: f32(g.startMs),
      endMs: f32(g.endMs),
      targetMidi: f32(g.midi),
      frames: f,
      sungFrames: sf,
      coverage: f32(cov),
      medianCents: opt(med),
      spreadCents: opt(spread),
      uncertain: regUncertain,
      missed: skipped || (f > 0 && cov < p.minCoverage),
      skipped,
    };
  });
  return {
    report: {
      alignment,
      tempoRatio: f32(ratio),
      offsetMs: f32(offset),
      transpositionSemitones: shift,
      frames,
      sungFrames,
      coverage: f32(coverage),
      intonation: opt(intonation),
      overall: opt(overall),
      medianCents: uncertain ? null : opt(medianCents),
      medianAbsCents: uncertain ? null : opt(medianAbs),
      regions,
      uncertain,
    },
    trace,
  };
}

// ---- live use ----------------------------------------------------------------------

/** The target at `tMs` (nearest hop frame), or nulls outside the target. */
export function targetAt(target: TargetContour, tMs: number): { midi: number | null; kind: FrameKind; region: number | null } {
  const k = rnd(tMs / target.hopMs);
  if (k < 0 || k >= target.points.length) return { midi: null, kind: "gap", region: null };
  return { midi: target.points[k], kind: target.kinds[k], region: target.regionOf[k] };
}

/** Signed cents of a sung pitch from the target at `tMs`, or null where there is no target. */
export function residualAt(target: TargetContour, tMs: number, sungMidi: number, octaveInvariant = false): number | null {
  const t = targetAt(target, tMs).midi;
  return t === null ? null : fold(sungMidi - t, octaveInvariant) * 100;
}

/**
 * A target that is only known as it happens (the Pitch Glider: the note of the
 * pipe the glider is in). `step` records the current target note (or null)
 * and the sung pitch each frame; `finish` turns the notes into a step target
 * and scores the run with the shared evaluator (fixed time).
 */
export class StepRun {
  readonly notes: StepNote[] = [];
  readonly samples: CurveSample[] = [];
  private open: { midi: number; startMs: number } | null = null;

  constructor(
    readonly params: EvalParams = { ...DEFAULT_EVAL_PARAMS, alignment: "fixed" },
    readonly transitionWindowMs = 120,
  ) {}

  /** Record one frame; returns the sung pitch's cents from the target, or null. */
  step(tMs: number, targetMidi: number | null, sungMidi: number | null, clarity: number): number | null {
    if (this.open && this.open.midi !== targetMidi) {
      this.notes.push({ startMs: this.open.startMs, endMs: tMs, midi: this.open.midi });
      this.open = null;
    }
    if (targetMidi !== null && !this.open) this.open = { midi: targetMidi, startMs: tMs };
    const last = this.samples[this.samples.length - 1];
    if (!last || tMs > last.tMs) this.samples.push({ tMs, midi: sungMidi, clarity });
    if (targetMidi === null || sungMidi === null || clarity < this.params.minClarity) return null;
    return fold(sungMidi - targetMidi, this.params.octaveInvariant) * 100;
  }

  /** Close the run at `tMs` and score it (null when nothing was targeted). */
  finish(tMs: number): ContourEvaluation | null {
    if (this.open) {
      this.notes.push({ startMs: this.open.startMs, endMs: tMs, midi: this.open.midi });
      this.open = null;
    }
    if (this.notes.length === 0) return null;
    const target = targetFromSteps(this.notes, DEFAULT_GLIDE, CONTOUR_HOP_MS, this.transitionWindowMs);
    return evaluateContour(target, this.samples, { ...this.params, alignment: "fixed", offsetMs: 0, tempoRatio: 1 });
  }
}

/**
 * Collects live readings on the target's clock (fixed time) and scores them
 * with the same evaluator on demand. `push` returns the frame's residual for
 * immediate feedback.
 */
export class LiveContour {
  readonly samples: CurveSample[] = [];
  constructor(
    readonly target: TargetContour,
    readonly params: EvalParams = { ...DEFAULT_EVAL_PARAMS, alignment: "fixed" },
  ) {}

  push(tMs: number, midi: number | null, clarity: number): number | null {
    const last = this.samples[this.samples.length - 1];
    if (last && tMs <= last.tMs) return null;
    this.samples.push({ tMs, midi, clarity });
    if (midi === null || clarity < this.params.minClarity) return null;
    return residualAt(this.target, tMs, midi, this.params.octaveInvariant);
  }

  evaluate(): ContourEvaluation {
    return evaluateContour(this.target, this.samples, { ...this.params, alignment: "fixed", offsetMs: 0, tempoRatio: 1 });
  }
}
