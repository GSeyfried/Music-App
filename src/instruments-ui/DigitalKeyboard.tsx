// The app's one onscreen piano: theory, score following, instrument previews
// and future playable tools. Callers supply musical state and optional
// interaction; appearance comes from the theme and the settings registry.
//
// Colours: each keyboard.colors.* setting left at its registry default means
// "follow the theme", so no inline value is set and digitalKeyboard.css falls
// back to the --kb-* tokens in src/styles.css (light and dark). A setting the
// user has changed is applied inline and wins in both themes.

import type { CSSProperties, KeyboardEvent } from "react";
import { BLACK_HEIGHT, keyName, layoutKeys, whiteCount } from "./keyboardGeometry";
import { useAppSetting } from "../settings/appSettings";
import { noteColor } from "../settings/noteColors";
import { APP_DEFAULTS, type AppSettingId } from "../settings/registry";
import "./digitalKeyboard.css";

export type DigitalKeyState = "pressed" | "target" | "next" | "correct" | "wrong" | "playback";

export interface DigitalKeyboardProps {
  low: number;
  high: number;
  states?: ReadonlyMap<number, DigitalKeyState>;
  /** "c" labels every C with its octave (C4); "white"/"all" show names without octave. */
  labels?: "off" | "c" | "white" | "all";
  /**
   * Per-note colours (notes.colorMap, or `palette`): true colours every marked
   * key; "played" only keys the player is pressing (pressed/correct/wrong).
   */
  useNoteColors?: boolean | "played";
  /** Overrides notes.colorMap for useNoteColors. */
  palette?: readonly string[] | null;
  /** Draw a dot on target and correct keys ("press here"). */
  dots?: boolean;
  /** Per-key colour for marked keys (e.g. which hand plays it); wins over note colours. */
  keyColors?: ReadonlyMap<number, string>;
  onPress?: (midi: number) => void;
  /** Accessible name. Display-only keyboards (no onPress) are one role="img". */
  label?: string;
  className?: string;
}

/**
 * Build a `states` map from lists per state. Later entries win, in this order:
 * next, playback, target, pressed, correct, wrong.
 */
export function keyStatesFrom(groups: Partial<Record<DigitalKeyState, readonly number[]>>): Map<number, DigitalKeyState> {
  const out = new Map<number, DigitalKeyState>();
  for (const state of ["next", "playback", "target", "pressed", "correct", "wrong"] as const) {
    for (const midi of groups[state] ?? []) out.set(midi, state);
  }
  return out;
}

const WHITE_HEIGHT = 4.6;
const PLAYED: ReadonlySet<DigitalKeyState> = new Set(["pressed", "correct", "wrong"]);

const COLOR_VARS = [
  ["keyboard.colors.whiteKey", "--dk-white"],
  ["keyboard.colors.blackKey", "--dk-black"],
  ["keyboard.colors.pressed", "--dk-pressed"],
  ["keyboard.colors.target", "--dk-target"],
  ["keyboard.colors.correct", "--dk-correct"],
  ["keyboard.colors.wrong", "--dk-wrong"],
  ["keyboard.colors.border", "--dk-border"],
  ["keyboard.colors.whiteLabel", "--dk-white-label"],
  ["keyboard.colors.blackLabel", "--dk-black-label"],
  ["keyboard.colors.activeLabel", "--dk-active-label"],
  ["keyboard.colors.background", "--dk-background"],
] as const satisfies readonly (readonly [AppSettingId, string])[];

/** Inline --dk-* overrides for settings the user changed; defaults follow the theme. */
function useColorOverrides(): CSSProperties {
  const values = [
    useAppSetting("keyboard.colors.whiteKey"),
    useAppSetting("keyboard.colors.blackKey"),
    useAppSetting("keyboard.colors.pressed"),
    useAppSetting("keyboard.colors.target"),
    useAppSetting("keyboard.colors.correct"),
    useAppSetting("keyboard.colors.wrong"),
    useAppSetting("keyboard.colors.border"),
    useAppSetting("keyboard.colors.whiteLabel"),
    useAppSetting("keyboard.colors.blackLabel"),
    useAppSetting("keyboard.colors.activeLabel"),
    useAppSetting("keyboard.colors.background"),
  ];
  const style: Record<string, string> = {};
  COLOR_VARS.forEach(([id, cssVar], i) => {
    const v = values[i];
    if (v && v.toLowerCase() !== String(APP_DEFAULTS[id]).toLowerCase()) style[cssVar] = v;
  });
  return style as CSSProperties;
}

export function DigitalKeyboard({
  low,
  high,
  states = new Map(),
  labels = "all",
  useNoteColors = false,
  palette,
  dots = false,
  keyColors,
  onPress,
  label = "Piano keyboard",
  className,
}: DigitalKeyboardProps) {
  const colorMap = useAppSetting("notes.colorMap");
  const colors = palette ?? colorMap;
  const style = useColorOverrides();
  const keys = layoutKeys(low, high);
  const whites = whiteCount(low, high);
  const interactive = !!onPress;
  const activate = (event: KeyboardEvent<SVGGElement>, midi: number) => {
    if (!onPress || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    onPress(midi);
  };
  return (
    <div
      className={className ? `digital-keyboard ${className}` : "digital-keyboard"}
      // --dk-aspect (width / height) lets a page size the keyboard by height without letterboxing.
      style={{ ...style, ["--dk-aspect" as string]: String((whites + 0.1) / (WHITE_HEIGHT + 0.1)) }}
    >
      <svg viewBox={`-0.05 -0.05 ${whites + 0.1} ${WHITE_HEIGHT + 0.1}`} role={interactive ? "group" : "img"} aria-label={label}>
        {keys.map((key) => {
          const state = states.get(key.midi) ?? "idle";
          const height = key.black ? WHITE_HEIGHT * BLACK_HEIGHT : WHITE_HEIGHT;
          const showLabel = labels === "all" || (!key.black && labels === "white") || (labels === "c" && key.midi % 12 === 0);
          const own = state !== "idle" ? keyColors?.get(key.midi) : undefined;
          const colored = !!own || (state !== "idle" && (useNoteColors === true || (useNoteColors === "played" && PLAYED.has(state))));
          const stateColor = own ?? (colored ? noteColor(colors, key.midi) : undefined);
          const dot = dots && (state === "target" || state === "correct");
          return (
            <g
              key={key.midi}
              role={interactive ? "button" : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={interactive ? keyName(key.midi) : undefined}
              aria-pressed={interactive ? state === "pressed" : undefined}
              className="digital-key"
              data-midi={key.midi}
              data-black={key.black}
              data-state={state}
              data-note-color={colored ? "on" : undefined}
              onClick={onPress ? () => onPress(key.midi) : undefined}
              onKeyDown={onPress ? (event) => activate(event, key.midi) : undefined}
              style={stateColor ? ({ "--dk-note": stateColor } as CSSProperties) : undefined}
            >
              <rect x={key.x} y={0} width={key.width} height={height} rx={key.black ? 0.05 : 0.08} />
              {dot && <circle cx={key.x + key.width / 2} cy={height - (key.black ? 0.45 : 0.6)} r={key.black ? 0.16 : 0.2} className="digital-key-dot" />}
              {showLabel && (
                <text className="digital-key-label" x={key.x + key.width / 2} y={height - (key.black ? 0.16 : 0.2)} textAnchor="middle">
                  {labels === "c" ? keyName(key.midi) : keyName(key.midi).replace(/-?\d+$/, "")}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
