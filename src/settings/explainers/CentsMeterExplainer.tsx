// E1 cents tolerance meter: the tuner dial (shared TunerDial) with the
// accepted band around the note, following the demo voice. For difficulty
// ladders it shows every mode side by side on the same voice, so a wobble
// that passes Easy and fails Hard is visible (the user's first example).

import { useRef } from "react";
import { DIAL_SWEEP, needleTransform, TunerDial, type DialBand } from "../../components/TunerDial";
import { centsToAngle } from "../../lib/tuner";
import { setAttr, setText } from "../../lib/useFrame";
import { centsOff } from "./demoSignals";
import { centsVerdict, dialRange, gameDials, OnTargetShare, practiceDials, referenceOffsetCents, type Dial, type Verdict } from "./explainerLogic";
import { useDemoVoice, useExplainerFrame, usePitchStream, type ExplainerProps } from "./shell";

const VERDICT_TEXT: Record<Verdict, string> = { in: "counts", close: "close", out: "off", wobbly: "too wobbly" };

interface DialSlot {
  needle: SVGGElement | null;
  verdict: HTMLSpanElement | null;
  share: HTMLSpanElement | null;
  angle: number;
  meter: OnTargetShare;
}

/** Which dials to show, which is current, and the caption, for each setting. */
function dialsFor({ settingId, variant, value, read }: ExplainerProps): { dials: Dial[]; current: string | null; caption: string; stabilityLimit?: number; offsetCents?: number } {
  switch (variant) {
    case "referenceA4": {
      const ref = Number(value);
      const offset = referenceOffsetCents(ref);
      return {
        dials: [{ id: settingId, label: "Now", goodCents: read("tuner.inTuneCents") }],
        current: settingId,
        offsetCents: offset,
        caption: `The demo voice is tuned to A = 440 Hz. Measured against A = ${ref} Hz it reads ${offset >= 0 ? "+" : "−"}${Math.abs(Math.round(offset))}¢ on every note.`,
      };
    }
    case "gamesCompare":
      return {
        dials: gameDials(),
        current: String(value),
        caption: "The same demo voice in each mode. It counts while it is inside the green opening and steady enough; harder modes need a narrower opening and less wobble.",
      };
    case "practiceCompare":
      return {
        dials: practiceDials(),
        current: String(value),
        caption: "The same demo voice in each mode: green is in tune, yellow is close (still the right note), outside is a wrong note.",
      };
    case "stability": {
      const limit = Number(value);
      return {
        dials: [{ id: settingId, label: "Now", goodCents: 50, stabilityLimit: limit }],
        current: settingId,
        stabilityLimit: limit,
        caption: `The reading only counts while the voice wobbles less than ±${limit}¢ (standard deviation over the last quarter second).`,
      };
    }
    default: {
      const cents = Number(value);
      void read;
      return {
        dials: [{ id: settingId, label: "Now", goodCents: cents }],
        current: settingId,
        caption: `The voice counts as on the note within ±${cents}¢.`,
      };
    }
  }
}

export default function CentsMeterExplainer(props: ExplainerProps) {
  const { dials, current, caption, stabilityLimit, offsetCents = 0 } = dialsFor(props);
  const range = dialRange(dials);
  const voice = useDemoVoice();
  const stream = usePitchStream(voice);
  const slots = useRef<Record<string, DialSlot>>({});
  const wobble = useRef<HTMLSpanElement>(null);
  const key = dials.map((d) => `${d.id}:${d.goodCents}:${d.closeCents}:${d.stabilityLimit}`).join("|");
  const shownKey = useRef(key);
  if (shownKey.current !== key) {
    // Fresh tallies when the bands change (elements are kept).
    shownKey.current = key;
    for (const s of Object.values(slots.current)) s.meter = new OnTargetShare();
  }
  const slot = (id: string): DialSlot => (slots.current[id] ??= { needle: null, verdict: null, share: null, angle: 0, meter: new OnTargetShare() });

  useExplainerFrame((t) => {
    const frames = stream.pull(t);
    let last: { cents: number; stability: number | null } | null = null;
    for (const f of frames) {
      if (f.smoothed === null || f.target === null) continue;
      last = { cents: centsOff(f.smoothed, f.target) + offsetCents, stability: f.stabilityCents };
      for (const d of dials) slot(d.id).meter.push(centsVerdict(last.cents, last.stability, d) === "in");
    }
    for (const d of dials) {
      const s = slot(d.id);
      if (last) {
        s.angle += (centsToAngle(last.cents, DIAL_SWEEP, range) - s.angle) * 0.45;
        setText(s.verdict, VERDICT_TEXT[centsVerdict(last.cents, last.stability, d)]);
        setAttr(s.verdict as Element, "data-verdict", centsVerdict(last.cents, last.stability, d));
      }
      setAttr(s.needle as Element, "transform", needleTransform(s.angle));
      setText(s.share, `${Math.round(s.meter.share() * 100)}%`);
    }
    if (last && wobble.current) setText(wobble.current, last.stability === null ? "—" : `±${Math.round(last.stability)}¢`);
  });

  return (
    <div className="explainer-cents" data-count={dials.length}>
      <div className="explainer-dials">
        {dials.map((d) => {
          const bands: DialBand[] = [{ cents: d.goodCents, tone: "good" }];
          if (d.closeCents !== undefined) bands.push({ cents: d.closeCents, tone: "close" });
          return (
            <div key={d.id} className="explainer-dial" data-current={d.id === current || undefined}>
              <TunerDial
                rangeCents={range}
                bands={bands}
                label={`${d.label}: ±${d.goodCents}¢${d.closeCents !== undefined ? `, close to ±${d.closeCents}¢` : ""}`}
                needleRef={(el) => {
                  slot(d.id).needle = el;
                }}
              />
              {dials.length > 1 && <strong className="explainer-dial-label">{d.label}</strong>}
              <span className="explainer-dial-meta num">
                ±{d.goodCents}¢{d.stabilityLimit !== undefined && dials.length > 1 ? ` · wobble ≤${d.stabilityLimit}¢` : ""}
              </span>
              <span
                className="explainer-dial-verdict"
                ref={(el) => {
                  slot(d.id).verdict = el;
                }}
              />
              <span
                className="explainer-dial-share num"
                title="Share of the last 3 seconds that counted"
                ref={(el) => {
                  slot(d.id).share = el;
                }}
              />
            </div>
          );
        })}
      </div>
      <p className="explainer-caption">
        {caption} Wobble now: <span className="num" ref={wobble}>—</span>
        {stabilityLimit !== undefined ? ` (limit ±${stabilityLimit}¢)` : ""}.
      </p>
    </div>
  );
}
