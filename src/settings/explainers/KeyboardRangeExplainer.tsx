// E8 range on a keyboard: the app's one DigitalKeyboard with the selected
// range marked, its ends named, and (where it helps) the saved voice range
// and the Glider's zoomed viewport for comparison. Static: no clock.

import { DigitalKeyboard, keyStatesFrom } from "../../instruments-ui/DigitalKeyboard";
import { noteLabel } from "../../lib/tuner";
import { keyboardWindow, span } from "./explainerLogic";
import type { ExplainerProps } from "./shell";

type Pair = [low: number, high: number];

/** The range this setting edits (with its new value), and what to compare it with. */
export function rangeFor({ settingId, variant, value, read }: ExplainerProps): { range: Pair; voice?: Pair; viewport?: number; what: string } {
  const pick = (lowId: string, highId: string, low: number, high: number): Pair => [
    settingId === lowId ? Number(value) : low,
    settingId === highId ? Number(value) : high,
  ];
  const voice: Pair = pick("voice.rangeLowMidi", "voice.rangeHighMidi", read("voice.rangeLowMidi"), read("voice.rangeHighMidi"));
  switch (variant) {
    case "games": {
      const range = pick("games.rangeLowMidi", "games.rangeHighMidi", read("games.rangeLowMidi"), read("games.rangeHighMidi"));
      const viewport = settingId === "games.viewportSemitones" ? Number(value) : read("games.viewportSemitones");
      return { range, voice, viewport, what: "Game range" };
    }
    case "theory":
      return { range: pick("practice.theory.rangeLowMidi", "practice.theory.rangeHighMidi", read("practice.theory.rangeLowMidi"), read("practice.theory.rangeHighMidi")), voice, what: "Notes asked in Theory" };
    case "theoryKeys":
      return {
        range: pick("practice.theory.keyboard.lowMidi", "practice.theory.keyboard.highMidi", read("practice.theory.keyboard.lowMidi"), read("practice.theory.keyboard.highMidi")),
        what: "Keys always shown on the Theory piano",
      };
    default:
      return { range: voice, what: "Your voice range" };
  }
}

export default function KeyboardRangeExplainer(props: ExplainerProps) {
  const { range, voice, viewport, what } = rangeFor(props);
  const [low, high] = [Math.min(...range), Math.max(...range)];
  const all = [low, high, ...(voice ?? [])];
  const win = keyboardWindow(Math.min(...all), Math.max(...all));
  // Viewport: a window of N semitones centred in the range (where the Glider starts).
  const vp = viewport && viewport < high - low ? [Math.round((low + high - viewport) / 2), Math.round((low + high + viewport) / 2)] : null;
  const states = keyStatesFrom({
    next: span(low, high),
    playback: vp ? span(vp[0], vp[1]) : [],
    target: [low, high],
  });
  return (
    <div className="explainer-keys">
      <DigitalKeyboard low={win.low} high={win.high} states={states} labels="c" label={`${what}: ${noteLabel(low)} to ${noteLabel(high)}`} />
      <p className="explainer-caption">
        {what}: <strong>{noteLabel(low)}</strong> to <strong>{noteLabel(high)}</strong> ({high - low + 1} keys).
        {voice && props.variant !== "voice" && ` Your saved voice range is ${noteLabel(Math.min(...voice))}–${noteLabel(Math.max(...voice))}.`}
        {vp && ` The game shows ${viewport} semitones at a time (lighter keys), and scrolls with you.`}
      </p>
    </div>
  );
}
