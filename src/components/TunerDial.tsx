// The tuner's cents dial as a pure drawing: an arc from −range to +range
// cents, coloured bands around 0, ticks and a needle. The live Tuner and the
// setting explainers (E1, cents tolerance) both draw with it. The needle is
// moved imperatively by the caller through `needleRef` (rotate transform,
// see `needleTransform`), so ~100 frames/s never re-render React.

import { useMemo, type Ref } from "react";
import { centsToAngle } from "../lib/tuner";

export const DIAL_SWEEP = 60;
export const DIAL_CX = 120;
export const DIAL_CY = 128;
export const DIAL_R = 100;

export function polar(deg: number, r = DIAL_R): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [DIAL_CX + r * Math.sin(a), DIAL_CY - r * Math.cos(a)];
}

export function arcPath(from: number, to: number, r = DIAL_R): string {
  const [x1, y1] = polar(from, r);
  const [x2, y2] = polar(to, r);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export const needleTransform = (deg: number) => `rotate(${deg.toFixed(2)} ${DIAL_CX} ${DIAL_CY})`;

/** A band from −cents to +cents; `tone` picks its CSS class (dial-zone, dial-zone-close…). */
export interface DialBand {
  cents: number;
  tone: "good" | "close" | "limit";
}

/** Tick spacing for a range: 5¢ marks on ±50, 25¢ on ±150. Pure. */
export function tickStep(rangeCents: number): { minor: number; major: number } {
  if (rangeCents <= 60) return { minor: 5, major: 25 };
  if (rangeCents <= 160) return { minor: 25, major: 50 };
  return { minor: 50, major: 100 };
}

export function TunerDial({
  rangeCents = 50,
  bands,
  needleRef,
  label = "Cents deviation from the nearest note",
  className,
}: {
  rangeCents?: number;
  /** Drawn widest first, so narrower bands sit on top. */
  bands: DialBand[];
  needleRef?: Ref<SVGGElement>;
  label?: string;
  className?: string;
}) {
  const ticks = useMemo(() => {
    const { minor, major } = tickStep(rangeCents);
    const out: { d: string; major: boolean }[] = [];
    for (let c = -rangeCents; c <= rangeCents + 1e-9; c += minor) {
      const deg = centsToAngle(c, DIAL_SWEEP, rangeCents);
      const isMajor = Math.abs(c % major) < 1e-9;
      const [x1, y1] = polar(deg, DIAL_R - 4);
      const [x2, y2] = polar(deg, DIAL_R - (isMajor ? 18 : 11));
      out.push({ d: `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`, major: isMajor });
    }
    return out;
  }, [rangeCents]);
  const sorted = [...bands].sort((a, b) => b.cents - a.cents);
  const edge = (sign: number) => polar(sign * DIAL_SWEEP, DIAL_R + 12);
  return (
    <svg viewBox="0 0 240 150" role="img" aria-label={label} className={className}>
      <path className="dial-track" d={arcPath(-DIAL_SWEEP, DIAL_SWEEP)} />
      {sorted.map((b, i) => {
        const deg = centsToAngle(b.cents, DIAL_SWEEP, rangeCents);
        return <path key={i} className={b.tone === "good" ? "dial-zone" : `dial-zone dial-zone-${b.tone}`} d={arcPath(-deg, deg)} />;
      })}
      {ticks.map((t, i) => (
        <path key={i} className={t.major ? "dial-tick major" : "dial-tick"} d={t.d} />
      ))}
      <text className="dial-label" x={edge(-1)[0]} y={edge(-1)[1]} textAnchor="middle">
        −{rangeCents}
      </text>
      <text className="dial-label" x={DIAL_CX} y={DIAL_CY - DIAL_R - 8} textAnchor="middle">
        0
      </text>
      <text className="dial-label" x={edge(1)[0]} y={edge(1)[1]} textAnchor="middle">
        +{rangeCents}
      </text>
      <g ref={needleRef} className="dial-needle">
        <line x1={DIAL_CX} y1={DIAL_CY} x2={DIAL_CX} y2={DIAL_CY - DIAL_R + 8} />
        <circle cx={DIAL_CX} cy={DIAL_CY} r={6} />
      </g>
    </svg>
  );
}
