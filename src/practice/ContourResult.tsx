// Sing it back result in the pitch-curve (contour) model: the Score by toggle,
// a one-line summary, the target-vs-you curve with residual shading, and the
// per-note-region table. The note-by-note view stays for the notes model.

import { useMemo } from "react";
import { Segmented } from "../components/ui/controls";
import { noteLabel } from "../lib/tuner";
import type { ContourReport } from "../models/domain";
import { ContourOverlay } from "./canvas";
import { evaluateAttempt } from "./contourScoring";
import { usePractice, usePracticeStore } from "./PracticeContext";
import { centsTone, cents as fmtCents } from "./text";
import type { AttemptRecord, ReferenceDetail, ScoringModel } from "./types";

const MODEL_OPTIONS: { value: ScoringModel; label: string }[] = [
  { value: "contour", label: "Pitch curve" },
  { value: "notes", label: "Note by note" },
];

/** Score by: pitch curve / note by note. Re-scores the open attempt (needs its take). */
export function ScoringModelToggle({ result }: { result: AttemptRecord }) {
  const store = usePracticeStore();
  const busy = usePractice((s) => s.busy);
  return (
    <Segmented<ScoringModel>
      label="Score by"
      help="Pitch curve compares your voice with the reference moment by moment, so sliding between notes is fine. Note by note judges each note's centre."
      value={result.report.model ?? "notes"}
      options={MODEL_OPTIONS}
      disabled={busy || !result.take}
      disabledReason={!result.take ? "This attempt is too old to re-score." : undefined}
      onChange={(m) => void store.setScoringModel(m)}
    />
  );
}

/** One line of plain facts from the contour report. */
export function contourSummary(c: ContourReport): string {
  if (c.uncertain) return "Too little clear singing to compare with the curve.";
  const parts = [`Sung for ${Math.round(c.coverage * 100)}% of the curve.`];
  if (c.medianAbsCents !== null) parts.push(`Typically ${Math.round(c.medianAbsCents)}¢ from it.`);
  if (c.transpositionSemitones !== 0) parts.push(`Compared ${Math.abs(c.transpositionSemitones)} semitone${Math.abs(c.transpositionSemitones) === 1 ? "" : "s"} ${c.transpositionSemitones > 0 ? "higher" : "lower"}.`);
  if (c.alignment === "dtw") {
    const pct = Math.round((c.tempoRatio - 1) * 100);
    parts.push(Math.abs(pct) >= 5 ? `Lined up with your timing (${pct > 0 ? `${pct}% slower` : `${-pct}% faster`}).` : "Lined up with your timing.");
  } else parts.push("Lined up by the click.");
  return parts.join(" ");
}

/** Note counts from the contour report's regions (the same notes the curve table lists). */
export function contourCounts(c: ContourReport): { total: number; sung: number; missed: number; leftOut: number; unclear: number } {
  const missed = c.regions.filter((g) => g.missed);
  const unclear = c.regions.filter((g) => g.uncertain && !g.missed).length;
  return {
    total: c.regions.length,
    sung: c.regions.length - missed.length - unclear,
    missed: missed.length,
    leftOut: missed.filter((g) => g.skipped).length,
    unclear,
  };
}

/** "N of M notes sung, …" from the contour report (curve mode). */
export function contourCountsLine(c: ContourReport): string {
  const n = contourCounts(c);
  let line = `${n.sung} of ${n.total} notes sung`;
  if (n.missed) line += `, ${n.missed} missed${n.leftOut ? ` (${n.leftOut} left out)` : ""}`;
  if (n.unclear) line += `, ${n.unclear} with unclear pitch (not scored)`;
  return `${line}.`;
}

function regionResult(g: ContourReport["regions"][number], tone: string): string {
  if (g.skipped) return "left out";
  if (g.missed) return "missed";
  if (g.uncertain) return "unclear";
  return tone === "good" ? "in tune" : tone === "close" ? "close" : "off";
}

/** The curve and the per-region table. */
export function ContourDetail({ result, detail }: { result: AttemptRecord; detail: ReferenceDetail }) {
  const rep = result.report;
  const c = rep.contour;
  const evaluation = useMemo(() => (result.take ? evaluateAttempt(detail.take, result.take, rep.config) : null), [result.take, detail.take, rep.config]);
  if (!c) return null;
  return (
    <>
      {evaluation ? (
        <ContourOverlay trace={evaluation.trace} config={rep.config} />
      ) : (
        <p className="hint">The curve of this attempt was not kept (only the newest attempts keep their recording).</p>
      )}
      <p className="legend">
        <span className="lg lg-target">Target curve</span>
        <span className="lg lg-good">Close to it</span>
        <span className="lg lg-close">A little off</span>
        <span className="lg lg-off">Further off</span>
      </p>
      <div className="pl-table-wrap">
        <table className="pl-table">
          <caption className="sr-only">Pitch curve, note by note</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Note</th>
              <th scope="col">Pitch</th>
              <th scope="col">Wobble</th>
              <th scope="col">Sung</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {c.regions.map((g) => {
              const tone = centsTone(g.medianCents, g.uncertain || g.missed, rep.config);
              return (
                <tr key={g.index} data-status={g.missed ? "missed" : "matched"}>
                  <td>{g.index + 1}</td>
                  <td>{noteLabel(g.targetMidi)}</td>
                  <td data-tone={tone}>{g.medianCents === null ? "—" : fmtCents(g.medianCents)}</td>
                  <td>{g.spreadCents === null ? "—" : `±${Math.round(g.spreadCents)}¢`}</td>
                  <td>{`${Math.round(g.coverage * 100)}%`}</td>
                  <td>{regionResult(g, tone)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {c.regions.length === 0 && <p className="hint">The reference has no notes.</p>}
      </div>
    </>
  );
}
