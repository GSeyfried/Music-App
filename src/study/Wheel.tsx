import { base, classes, fifths, names, pc, point, type Scene } from "./music";
import { intervalName } from "../music/spelling";
import { intervals } from "./music";
import { STUDY_LIMITS } from "../settings/registry";

function lines(ns: number[], r: number, s: Scene) {
  const points = classes(ns)
    .sort((a, b) => pc(a * (s.view === "Fifths" ? 7 : 1)) - pc(b * (s.view === "Fifths" ? 7 : 1)))
    .map((n) => point(n, r, s.view === "Fifths").join(","));
  if (s.links === "Web")
    return points
      .map((p, i) =>
        points
          .slice(i + 1)
          .map((q) => "M" + p + "L" + q)
          .join(""),
      )
      .join("");
  if (s.links === "Spokes") return points.map((p) => "M250,250L" + p).join("");
  return points.length ? "M" + points.join("L") + "Z" : "";
}
export function Wheel({
  s,
  notes,
  voices,
  preview,
  flow,
  pattern,
  trails,
  toggle,
  svg,
  scale,
  spelling,
}: {
  s: Scene;
  notes: number[];
  voices: Map<number, number>;
  preview: number[];
  flow: boolean;
  pattern: number[][][];
  trails: { id: number; notes: number[] }[];
  toggle: (n: number) => void;
  svg: React.RefObject<SVGSVGElement>;
  scale: number[];
  spelling: Map<number, string>;
}) {
  const by = s.view === "Fifths",
    active = classes(notes),
    ghost = classes(preview);
  const scheme = s.color === "Violet" ? "--sim" : s.color === "Sky" ? "--info" : "--accent-base";

  return (
    <svg
      ref={svg}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 500 500"
      aria-label="Harmonic mandala"
      style={{ color: "var(" + scheme + ")" }}
    >
      <g fill="none" stroke="currentColor" strokeWidth=".7">
        {[70, 125, 190, 215].map((r) => (
          <circle key={r} cx="250" cy="250" r={r} opacity=".23" />
        ))}
        {names.map((_, i) => (
          <path key={i} d={"M" + point(i, 70) + "L" + point(i, 215)} opacity=".18" />
        ))}
      </g>
      <g fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth={s.weight}>
        {trails.map((t) => (
          <path key={t.id} d={lines(t.notes, 190, s)} style={{ animation: "studyFade " + s.trails + "s forwards" }} />
        ))}
        <g transform={"rotate(" + s.rotation + " 250 250)"}>
          <g
            className={flow && s.spin ? "study-spin" : ""}
            style={{ animationDuration: STUDY_LIMITS.spinSeconds + "s" }}
          >
            {pattern.map((branch, i) =>
              branch.map((ns, j) => (
                <g
                  key={i + "-" + j}
                  opacity={s.opacity}
                  stroke={s.color === "Pitch" ? "hsl(" + pc(ns[0] ?? 0) * 30 + ",65%,62%)" : undefined}
                >
                  <path d={lines(ns, (190 * (s.rings - j)) / s.rings, s)} />
                  {s.mirror && (
                    <path transform="translate(500 0) scale(-1 1)" d={lines(ns, (190 * (s.rings - j)) / s.rings, s)} />
                  )}
                </g>
              )),
            )}
          </g>
        </g>
        {s.octaves &&
          notes.map((n) => (
            <circle
              key={n}
              cx={point(n, 60 + Math.floor(n / 12) * 12, by)[0]}
              cy={point(n, 60 + Math.floor(n / 12) * 12, by)[1]}
              r="4"
              fill="currentColor"
            />
          ))}
        {preview.length > 0 && <path d={lines(preview, 190, s)} strokeDasharray="4 5" />}
      </g>
      {names.map((_, i) => {
        const [x, y] = point(i, 190, by),
          [tx, ty] = point(i, 232, by);
        const on = active.includes(i),
          add = !on && ghost.includes(i);
        const label = spelling.get(i) ?? (by ? fifths : names)[i];
        const d = pc(i - base(s.key));
        const intensity = Math.max(...notes.filter((n) => pc(n) === i).map((n) => voices.get(n) ?? 127), 0);
        return (
          <g
            key={i}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={on}
            style={{ cursor: "pointer" }}
            onClick={() => toggle(i)}
            onKeyDown={(e) => {
              if (["Enter", " "].includes(e.key)) {
                e.preventDefault();
                toggle(i);
              }
            }}
          >
            <title>{label + " · " + intervalName(intervals[d])}</title>
            <circle cx={x} cy={y} r="23" fill="transparent" />
            <circle
              cx={x}
              cy={y}
              r={on ? 11 : 7}
              stroke="currentColor"
              strokeDasharray={add ? "3 2" : undefined}
              strokeWidth={add ? 3 : 1}
              fill={on ? "currentColor" : "var(--surface)"}
              opacity={on ? 0.35 + (0.65 * intensity) / 127 : add || scale.includes(i) ? 1 : 0.38}
            />
            {on && s.particles && flow && (
              <circle className="study-pulse" cx={x} cy={y} r="17" fill="none" stroke="currentColor" />
            )}
            {(pc(notes[0]) === i || (!flow && d === 0)) && (
              <circle
                cx={x}
                cy={y}
                r={d === 0 ? 19 : 15}
                fill="none"
                stroke="currentColor"
                strokeDasharray={d === 0 ? "2 3" : undefined}
              />
            )}
            {s.labels !== "Hidden" && (
              <text
                x={tx}
                y={ty}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="15"
                fill={on ? "currentColor" : "var(--text)"}
              >
                {s.labels === "Degrees"
                  ? scale.indexOf(i) + 1 || "·"
                  : s.labels === "Semitones"
                    ? d
                    : s.labels === "Intervals"
                      ? intervals[d]
                      : label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
