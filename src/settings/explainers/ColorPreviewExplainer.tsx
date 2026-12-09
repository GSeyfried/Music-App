// E9 note colour and accuracy preview. Encoding: one note from accuracy 0 to
// 1 in each encoding (saturation / opacity / brightness) on light and dark,
// the current one marked. Palette: the 12 swatches and a keyboard in them.
// Keyboard colours: one keyboard in every key state with the current colours.
// Pitch-reactive tint: the demo voice glides across notes and the accent
// tint follows it at the chosen strength (the same mix useThemeEffects uses).
// All colour maths is settings/noteColors.ts.

import { useRef, useState, type CSSProperties } from "react";
import { DigitalKeyboard, keyStatesFrom } from "../../instruments-ui/DigitalKeyboard";
import { noteLabel } from "../../lib/tuner";
import { NOTE_NAMES, noteColor, pitchClass } from "../noteColors";
import type { AccuracyEncoding } from "../registry";
import { usePitchStream, useDemoVoice, useExplainerFrame, type ExplainerProps } from "./shell";
import "./explainers-more.css";

const ENCODINGS: { id: AccuracyEncoding; label: string }[] = [
  { id: "saturation", label: "Saturation" },
  { id: "opacity", label: "Opacity" },
  { id: "brightness", label: "Brightness" },
];
/** Accuracy steps shown in the strip. */
export const QUALITY_STEPS = [0, 0.2, 0.4, 0.6, 0.8, 1];

/** The strip of one note's colour at each accuracy, for an encoding (pure; tested). */
export function qualityStrip(colors: readonly string[], midi: number, encoding: AccuracyEncoding): string[] {
  return QUALITY_STEPS.map((q) => noteColor(colors, midi, q, encoding));
}

function EncodingView({ colors, encoding }: { colors: readonly string[]; encoding: AccuracyEncoding }) {
  const midi = 64;
  return (
    <>
      {(["dark", "light"] as const).map((bg) => (
        <div key={bg} className="explainer-quality-bg" data-bg={bg}>
          <div className="explainer-quality">
            {ENCODINGS.map((e) => (
              <div key={e.id} style={{ display: "contents" }}>
                <span style={{ fontWeight: e.id === encoding ? 700 : 400 }}>{e.id === encoding ? `▸ ${e.label}` : e.label}</span>
                {qualityStrip(colors, midi, e.id).map((c, i) => (
                  <span key={i} className="explainer-quality-cell" style={{ background: c }} title={`${Math.round(QUALITY_STEPS[i] * 100)}% accurate`} />
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="explainer-caption">
        {noteLabel(midi)} drawn from 0% (left) to 100% accurate (right). {ENCODINGS.find((e) => e.id === encoding)?.label} fades the colour; even 0% keeps 35% so the note stays readable.
      </p>
    </>
  );
}

function Swatches({ colors, current }: { colors: readonly string[]; current?: number | null }) {
  return (
    <div className="explainer-swatches" aria-hidden="true">
      {NOTE_NAMES.map((n, i) => (
        <span key={n} className="explainer-swatch" data-current={current === i || undefined} style={{ background: colors[i] }}>
          {n}
        </span>
      ))}
    </div>
  );
}

function ReactiveView({ colors, on, strength }: { colors: readonly string[]; on: boolean; strength: number }) {
  const voice = useDemoVoice();
  const stream = usePitchStream(voice);
  const [pc, setPc] = useState<number | null>(null);
  const last = useRef<number | null>(null);
  useExplainerFrame((t) => {
    const frames = stream.pull(t);
    for (const f of frames) if (f.midi !== null && f.clarity >= 0.6) last.current = pitchClass(f.midi);
    if (last.current !== pc) setPc(last.current);
  });
  const pct = on ? Math.round(strength * 100) : 0;
  const tint = pc === null ? "var(--accent-base)" : `color-mix(in srgb, ${colors[pc]} ${pct}%, var(--accent-base))`;
  return (
    <>
      <Swatches colors={colors} current={pc} />
      <div className="explainer-tint" style={{ background: tint }} aria-hidden="true" />
      <p className="explainer-caption">
        {on
          ? `The accent colour takes ${pct}% of the note being sung (${pc === null ? "–" : NOTE_NAMES[pc]}). Text colours never change.`
          : "Off: the accent colour stays as it is while you sing."}
      </p>
    </>
  );
}

/** The --dk-* variable each keyboard colour sets (DigitalKeyboard COLOR_VARS). */
const KEY_COLOR_VARS: Record<string, string> = {
  "keyboard.colors.whiteKey": "--dk-white",
  "keyboard.colors.blackKey": "--dk-black",
  "keyboard.colors.pressed": "--dk-pressed",
  "keyboard.colors.target": "--dk-target",
  "keyboard.colors.correct": "--dk-correct",
  "keyboard.colors.wrong": "--dk-wrong",
  "keyboard.colors.border": "--dk-border",
  "keyboard.colors.whiteLabel": "--dk-white-label",
  "keyboard.colors.blackLabel": "--dk-black-label",
  "keyboard.colors.activeLabel": "--dk-active-label",
  "keyboard.colors.background": "--dk-background",
};

const STATE_KEYS = { pressed: [60], target: [62], correct: [64], wrong: [65], playback: [67], next: [69] };

export default function ColorPreviewExplainer({ settingId, variant, value, read }: ExplainerProps) {
  const colors = (settingId === "notes.colorMap" ? value : read("notes.colorMap")) as string[];
  switch (variant) {
    case "encoding":
      return (
        <div className="explainer-colors">
          <EncodingView colors={colors} encoding={(settingId === "notes.accuracyEncoding" ? value : read("notes.accuracyEncoding")) as AccuracyEncoding} />
        </div>
      );
    case "reactive":
      return (
        <div className="explainer-colors">
          <ReactiveView
            colors={colors}
            on={Boolean(settingId === "theme.pitchReactive" ? value : read("theme.pitchReactive"))}
            strength={Number(settingId === "theme.pitchReactiveStrength" ? value : read("theme.pitchReactiveStrength"))}
          />
        </div>
      );
    case "keys":
    case "keyNoteColors": {
      const noteColors = variant === "keyNoteColors" ? Boolean(value) : false;
      // The edited keyboard colour as a draft override (live mode already applied it).
      const cssVar = KEY_COLOR_VARS[settingId] ?? null;
      return (
        <div className="explainer-colors" style={cssVar && typeof value === "string" ? ({ [cssVar]: value } as CSSProperties) : undefined}>
          <DigitalKeyboard low={60} high={71} states={keyStatesFrom(STATE_KEYS)} labels="white" useNoteColors={noteColors} palette={colors} label="Keys in every state" />
          <p className="explainer-caption">
            {variant === "keyNoteColors"
              ? noteColors
                ? "Marked keys take their note's colour."
                : "Marked keys use the keyboard's state colours (note colours off)."
              : "C pressed · D target · E correct · F wrong · G playback · A next."}
          </p>
        </div>
      );
    }
    default:
      return (
        <div className="explainer-colors">
          <Swatches colors={colors} />
          <DigitalKeyboard low={60} high={71} states={keyStatesFrom({ pressed: [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71] })} labels="all" useNoteColors palette={colors} label="The 12 note colours on a keyboard" />
          <p className="explainer-caption">Each of the 12 notes keeps its colour in every octave, on keys, pitch curves, piano rolls and the staff (when note colours are on).</p>
        </div>
      );
  }
}
