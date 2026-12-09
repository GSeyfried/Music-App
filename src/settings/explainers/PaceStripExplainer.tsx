// E11 tempo and spacing strip: upcoming targets scroll toward the line the
// way the Pitch Glider's pipes (or Pitch Catcher's notes) do, spaced by the
// game's own rules (speedFor, courseSpeedFactorFor, rests every N notes), with
// "seconds between notes" for free flight and for a song written at 90 BPM.
// Pitch Catcher: notes travel to the catch line in the fall time.

import { useRef } from "react";
import { courseSpeedFactorFor, speedFor } from "../../games/logic";
import { GAME_GATE_SPACING, type GameCoursePacing, type GameDifficulty, type GameSpeed } from "../registry";
import { useExplainerFrame, type ExplainerProps } from "./shell";
import "./explainers-more.css";

/** Course tempo used for the song row. */
export const PACE_SONG_BPM = 90;
const WINDOW_S = 8;
const W = 300;
const ROW = 34;
const LINE_X = 30;

export interface PaceRow {
  label: string;
  /** Seconds from one note to the next. */
  noteSeconds: number;
  /** Seconds a rest takes (0 = no rests). */
  restSeconds: number;
  restEvery: number;
}

/** The rows for the edited setting (pure; tested). */
export function paceRows({ settingId, value, read }: Pick<ExplainerProps, "settingId" | "value" | "read">): PaceRow[] {
  const v = (id: Parameters<typeof read>[0]) => (settingId === id ? value : read(id)) as never;
  if (settingId === "pitchCatcher.fallSeconds") {
    const fall = Number(v("pitchCatcher.fallSeconds"));
    return [{ label: `Falls in ${fall} s`, noteSeconds: fall, restSeconds: 0, restEvery: 0 }];
  }
  const speed = v("games.speed") as GameSpeed;
  const restEvery = Math.round(Number(v("games.restEveryNotes")));
  const restBeats = Number(v("games.restBeats"));
  const free = GAME_GATE_SPACING / speedFor(speed);
  const factor = courseSpeedFactorFor(v("games.difficulty") as GameDifficulty, v("games.coursePacing") as GameCoursePacing, Number(v("games.courseSpeedFactor")));
  const beat = 60 / PACE_SONG_BPM / factor;
  return [
    { label: "Free flight", noteSeconds: free, restSeconds: restEvery > 0 ? free * restBeats : 0, restEvery },
    { label: `Song at ${PACE_SONG_BPM} BPM`, noteSeconds: beat, restSeconds: restEvery > 0 ? beat * restBeats : 0, restEvery },
  ];
}

/** Arrival times (s) of the targets and rests in a row, from 0 to `until`. */
export function paceEvents(row: PaceRow, until: number): { at: number; rest: boolean }[] {
  const out: { at: number; rest: boolean }[] = [];
  let t = 0;
  let since = 0;
  while (t <= until && out.length < 400) {
    if (row.restEvery > 0 && since >= row.restEvery) {
      out.push({ at: t, rest: true });
      t += row.restSeconds;
      since = 0;
    } else {
      out.push({ at: t, rest: false });
      t += Math.max(0.02, row.noteSeconds);
      since += 1;
    }
  }
  return out;
}

const fmt = (s: number) => (s >= 10 ? `${Math.round(s)} s` : `${s.toFixed(s < 1 ? 2 : 1)} s`);

export default function PaceStripExplainer(props: ExplainerProps) {
  const rows = paceRows(props);
  const groups = useRef<(SVGGElement | null)[]>([]);
  const catcher = props.settingId === "pitchCatcher.fallSeconds";
  // Each row loops over a long enough stretch of events.
  const loops = rows.map((r) => Math.max(WINDOW_S * 2, (r.noteSeconds * (r.restEvery || 4) + r.restSeconds) * 2));
  const events = rows.map((r, i) => paceEvents(r, loops[i] + WINDOW_S));
  // Pitch Catcher: crossing the strip takes the fall time; the Glider shows WINDOW_S seconds.
  const pxPerS = (W - LINE_X) / (catcher ? Math.max(0.5, rows[0].noteSeconds) : WINDOW_S);
  useExplainerFrame((t) => {
    rows.forEach((_, i) => {
      const shift = ((t / 1000) % loops[i]) * pxPerS;
      groups.current[i]?.setAttribute("transform", `translate(${-shift} 0)`);
    });
  });
  const H = rows.length * ROW + 12;
  return (
    <div className="explainer-pace">
      <svg viewBox={`0 0 ${W} ${H}`} className="explainer-pace-svg" role="img" aria-label={rows.map((r) => `${r.label}: ${fmt(r.noteSeconds)} between notes`).join("; ")}>
        <defs>
          <clipPath id="pace-clip">
            <rect x={LINE_X - 6} y={0} width={W - LINE_X + 6} height={H} />
          </clipPath>
        </defs>
        {rows.map((r, i) => {
          const y = i * ROW + 6;
          return (
            <g key={i}>
              <line className="explainer-pace-axis" x1={0} x2={W} y1={y + ROW - 8} y2={y + ROW - 8} />
              <text className="explainer-pace-axis-label" x={2} y={y + 9}>
                {r.label}
              </text>
              <g clipPath="url(#pace-clip)">
                <g ref={(el) => (groups.current[i] = el)}>
                  {events[i].map((e, k) => (
                    <rect
                      key={k}
                      className={e.rest ? "explainer-pace-rest" : "explainer-pace-target"}
                      x={LINE_X + e.at * pxPerS + (catcher ? W - LINE_X : 0) - 3}
                      y={y + 12}
                      width={6}
                      height={ROW - 22}
                      rx={2}
                      opacity={e.rest ? 0.5 : 1}
                    />
                  ))}
                </g>
              </g>
            </g>
          );
        })}
        <line className="explainer-pace-line" x1={LINE_X} x2={LINE_X} y1={0} y2={H} />
      </svg>
      <p className="explainer-caption">
        {catcher
          ? `Each note takes ${fmt(rows[0].noteSeconds)} from the right edge to the catch line, then waits there.`
          : rows.map((r) => `${r.label}: ${fmt(r.noteSeconds)} between notes${r.restSeconds ? `, a ${fmt(r.restSeconds)} rest every ${r.restEvery}` : ""}.`).join(" ")}
      </p>
    </div>
  );
}
