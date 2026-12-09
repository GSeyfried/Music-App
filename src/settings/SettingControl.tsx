// Renders any registry setting with the shared controls, reading and writing
// its value from whichever source owns it. Every row is also the way into
// that setting's details (SETTING_EXPLAINERS.md): right-click, long-press,
// Shift+F10, or "More…" in its ? help.

import { lazy, Suspense, useCallback, useId, type CSSProperties, type ReactNode } from "react";
import { useEngineActions, useEngineState } from "../engine/EngineContext";
import type { TransportState } from "../models/domain";
import { HelpMoreContext, Segmented, Stepper } from "../components/ui/controls";
import { setAppSetting, useAppSetting } from "./appSettings";
import { closeSettingDetails, openSettingDetails, useOpenDetails } from "./details/detailsStore";
import { detailsMeta } from "./details/detailsMeta";
import { useDetailsTrigger } from "./details/useDetailsTrigger";
import { NOTE_NAMES, noteColor } from "./noteColors";
import type { AppSettingId, AppSettings, SettingDef } from "./registry";

const SettingDetails = lazy(() => import("./details/SettingDetails"));

interface Override {
  /** Show this value instead of the stored one (details "preview" mode). */
  value?: unknown;
  /** Called instead of writing the setting. */
  onChange?: (v: unknown) => void;
  /** Typing in an editable number, before it is committed. */
  onDraft?: (v: number | null) => void;
}

function AppControl({ def, value: shown, onChange, onDraft }: { def: Extract<SettingDef, { source: "app" }> } & Override) {
  const stored = useAppSetting(def.id as AppSettingId) as AppSettings[AppSettingId];
  const value = (shown === undefined ? stored : shown) as AppSettings[AppSettingId];
  const noteColors = useAppSetting("notes.colorMap");
  const set = (v: unknown) => (onChange ? onChange(v) : setAppSetting(def.id, v as never));
  switch (def.kind) {
    case "bool":
      return (
        <Segmented<string>
          label={def.label}
          help={def.description}
          value={value ? "on" : "off"}
          options={[
            { value: "on", label: "On" },
            { value: "off", label: "Off" },
          ]}
          onChange={(v) => set(v === "on")}
        />
      );
    case "choice":
      return (
        <Segmented<string> label={def.label} help={def.description} value={String(value)} options={def.options} onChange={set} />
      );
    case "number":
      return (
        <Stepper
          label={def.label}
          help={def.description}
          value={value as number}
          min={def.min}
          max={def.max}
          step={def.step}
          editable={def.editable}
          format={(v) => formatSettingNumber(v, def.step)}
          onChange={set}
          onDraft={onDraft}
        />
      );
    case "pitchClasses": {
      const selected = value as number[];
      return (
        <fieldset className="pitch-class-picker">
          <legend className="stepper-label" title={def.description}>{def.label}</legend>
          <div className="pitch-class-picker-grid">
            {NOTE_NAMES.map((name, pitchClass) => {
              const on = selected.includes(pitchClass);
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={on}
                  disabled={on && selected.length <= def.minSelected}
                  style={{ "--pitch-class-color": noteColor(noteColors, pitchClass) } as CSSProperties}
                  onClick={() => set(on ? selected.filter((value) => value !== pitchClass) : [...selected, pitchClass].sort((a, b) => a - b))}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </fieldset>
      );
    }
    case "multi": {
      const selected = value as string[];
      return (
        <fieldset className="pitch-class-picker multi-picker">
          <legend className="stepper-label" title={def.description}>{def.label}</legend>
          <div className="pitch-class-picker-grid">
            {def.options.map((option) => {
              const on = selected.includes(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={on}
                  disabled={on && selected.length <= def.minSelected}
                  onClick={() => {
                    const next = on ? selected.filter((v) => v !== option.value) : [...selected, option.value];
                    // Keep registry order so stored values are stable.
                    set(def.options.map((o) => o.value).filter((v) => next.includes(v)));
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      );
    }
    case "colors": {
      const colors = value as string[];
      return (
        <fieldset className="note-colors">
          <legend className="stepper-label" title={def.description}>
            {def.label}
          </legend>
          {colors.map((c, i) => (
            <label key={NOTE_NAMES[i]} className="note-color">
              <input
                type="color"
                value={toHex(c)}
                aria-label={`${NOTE_NAMES[i]} color`}
                onChange={(e) => {
                  const next = colors.slice();
                  next[i] = e.currentTarget.value;
                  set(next);
                }}
              />
              <span>{NOTE_NAMES[i]}</span>
            </label>
          ))}
        </fieldset>
      );
    }
    case "color":
      return (
        <label className="note-color single-color" title={def.description}>
          <input type="color" value={toHex(String(value))} aria-label={def.label} onChange={(event) => set(event.currentTarget.value)} />
          <span>{def.label}</span>
        </label>
      );
  }
}

function TransportControl({ def }: { def: Extract<SettingDef, { source: "transport" }> }) {
  const transport = useEngineState((s) => s.looper?.transport);
  const { patchTransport } = useEngineActions();
  if (!transport) return null;
  return (
    <Segmented<string>
      label={def.label}
      help={def.description}
      value={String(transport[def.key])}
      options={def.options}
      onChange={(v) => patchTransport({ [def.key]: v } as Partial<TransportState>)}
    />
  );
}

/** Number text for a setting: as many decimals as its step has (0.707 stays 0.707; 0.05 → 0.05). */
export function formatSettingNumber(v: number, step: number): string {
  if (step >= 1) return String(Math.round(v));
  const decimals = Math.min(4, Math.max(1, Math.ceil(-Math.log10(step) - 1e-9)));
  return v.toFixed(decimals);
}

/**
 * The row around a control: the details triggers, the "More…" link for its
 * help, and the details popover when this row opened it.
 */
function SettingRow({ def, details, children }: { def: SettingDef; details: boolean; children: ReactNode }) {
  const key = useId();
  const open = useOpenDetails();
  const meta = detailsMeta(def.id);
  const show = useCallback((anchor: Parameters<typeof openSettingDetails>[0]["anchor"]) => openSettingDetails({ key, settingId: def.id, anchor }), [key, def.id]);
  const more = useCallback((from: Element) => show({ element: from, placement: "below-start" }), [show]);
  const trigger = useDetailsTrigger(show, { longPressMs: meta.longPressMs, enabled: details });
  if (!details) return <>{children}</>;
  return (
    <div className="setting-row" data-setting-id={def.id} data-pressing={trigger.pressing || undefined} {...trigger.handlers}>
      <HelpMoreContext.Provider value={more}>{children}</HelpMoreContext.Provider>
      {open?.key === key && (
        <Suspense fallback={null}>
          <SettingDetails def={def} anchor={open.anchor} onClose={() => closeSettingDetails(key)} />
        </Suspense>
      )}
    </div>
  );
}

export function SettingControl({ def, details = true, ...override }: { def: SettingDef; /** Right-click/long-press opens details (default). */ details?: boolean } & Override) {
  return (
    <SettingRow def={def} details={details}>
      {def.source === "app" ? <AppControl def={def} {...override} /> : <TransportControl def={def} />}
    </SettingRow>
  );
}

/** `<input type=color>` needs #rrggbb; convert hsl()/named colors via a canvas when available. */
function toHex(color: string): string {
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  try {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.fillStyle = color;
      const v = ctx.fillStyle;
      if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    }
  } catch {
    // fall through
  }
  return "#888888";
}
