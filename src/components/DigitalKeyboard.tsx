// Reusable onscreen piano for theory, score following, instrument previews and
// future playable tools. Appearance comes from the global settings registry;
// callers supply only musical state and optional interaction.

import type { CSSProperties, KeyboardEvent } from "react";
import { keyName, layoutKeys, whiteCount } from "../score/keyboard";
import { useAppSetting } from "../settings/appSettings";
import { noteColor } from "../settings/noteColors";
import "./digitalKeyboard.css";

export type DigitalKeyState = "pressed" | "target" | "correct" | "wrong" | "playback";

export interface DigitalKeyboardProps {
  low: number;
  high: number;
  states?: ReadonlyMap<number, DigitalKeyState>;
  labels?: "off" | "c" | "white" | "all";
  useNoteColors?: boolean;
  onPress?: (midi: number) => void;
  label?: string;
}

const WHITE_HEIGHT = 4.6;

export function DigitalKeyboard({ low, high, states = new Map(), labels = "all", useNoteColors = false, onPress, label = "Piano keyboard" }: DigitalKeyboardProps) {
  const colors = useAppSetting("notes.colorMap");
  const white = useAppSetting("keyboard.colors.whiteKey");
  const black = useAppSetting("keyboard.colors.blackKey");
  const pressed = useAppSetting("keyboard.colors.pressed");
  const target = useAppSetting("keyboard.colors.target");
  const correct = useAppSetting("keyboard.colors.correct");
  const wrong = useAppSetting("keyboard.colors.wrong");
  const border = useAppSetting("keyboard.colors.border");
  const whiteLabel = useAppSetting("keyboard.colors.whiteLabel");
  const blackLabel = useAppSetting("keyboard.colors.blackLabel");
  const activeLabel = useAppSetting("keyboard.colors.activeLabel");
  const background = useAppSetting("keyboard.colors.background");
  const keys = layoutKeys(low, high);
  const whites = whiteCount(low, high);
  const style = {
    "--dk-white": white,
    "--dk-black": black,
    "--dk-pressed": pressed,
    "--dk-target": target,
    "--dk-correct": correct,
    "--dk-wrong": wrong,
    "--dk-border": border,
    "--dk-white-label": whiteLabel,
    "--dk-black-label": blackLabel,
    "--dk-active-label": activeLabel,
    "--dk-background": background,
  } as CSSProperties;
  const activate = (event: KeyboardEvent<SVGGElement>, midi: number) => {
    if (!onPress || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onPress(midi);
  };
  return (
    <div className="digital-keyboard" style={style}>
      <svg viewBox={`0 0 ${whites} ${WHITE_HEIGHT}`} role="group" aria-label={label}>
        {keys.map((key) => {
          const state = states.get(key.midi) ?? "idle";
          const height = key.black ? WHITE_HEIGHT * 0.62 : WHITE_HEIGHT;
          const showLabel = labels === "all" || (!key.black && labels === "white") || (labels === "c" && key.midi % 12 === 0);
          const stateColor = useNoteColors && state !== "idle" ? noteColor(colors, key.midi) : undefined;
          return (
            <g
              key={key.midi}
              role={onPress ? "button" : undefined}
              tabIndex={onPress ? 0 : undefined}
              aria-label={keyName(key.midi)}
              aria-pressed={onPress ? state === "pressed" : undefined}
              className="digital-key"
              data-black={key.black}
              data-state={state}
              onClick={onPress ? () => onPress(key.midi) : undefined}
              onKeyDown={onPress ? (event) => activate(event, key.midi) : undefined}
              style={{ "--dk-note": stateColor } as CSSProperties}
            >
              <rect x={key.x} y={0} width={key.width} height={height} rx={key.black ? 0.05 : 0.08} />
              {showLabel && (
                <text x={key.x + key.width / 2} y={height - (key.black ? 0.16 : 0.2)} textAnchor="middle">
                  {keyName(key.midi).replace(/\d+$/, "")}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
