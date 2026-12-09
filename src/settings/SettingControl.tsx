// Renders any registry setting with the shared controls, reading and writing
// its value from whichever source owns it. Every row is also the way into
// that setting's details (SETTING_EXPLAINERS.md): right-click, long-press,
// Shift+F10, or "More…" in its ? help.

import { lazy, Suspense, useCallback, useId, type CSSProperties, type ReactNode } from "react";
import { useEngineActions, useEngineState } from "../engine/EngineContext";
import type { TransportState } from "../models/domain";
import { Button, HelpMoreContext, Segmented, Stepper } from "../components/ui/controls";
import { setAppSetting, useAppSetting, useResolvedSetting } from "./appSettings";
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

/** Decimal places a step needs (0.25 → 2, 0.001 → 3, 5 → 0). */
export function stepDecimals(step: number): number {
  if (!Number.isFinite(step) || Number.isInteger(step)) return 0;
  const text = String(step);
  const exp = /e-(\d+)$/.exec(text);
  if (exp) return Number(exp[1]);
  return text.split(".")[1]?.length ?? 0;
}

/** Shows a number with the precision its step allows, without trailing zeros past it. */
export function formatStepped(value: number, step: number): string {
  const d = stepDecimals(step);
  return d === 0 ? String(Math.round(value)) : value.toFixed(d);
}

/** Value of the "follow the shared setting" choice in per-tool overrides. */
const SHARED = "__shared";

function AppControl({ def, value: shown, onChange, onDraft }: { def: Extract<SettingDef, { source: "app" }> } & Override) {
  const stored = useAppSetting(def.id as AppSettingId) as AppSettings[AppSettingId];
  // A per-tool override (registry `inherits`) shows its effective value; null follows the shared setting.
  const resolved = useResolvedSetting(def.id as AppSettingId) as AppSettings[AppSettingId];
  const inherits = def.inherits;
  // The shared setting's value, shown on the "Shared (…)" choice even while this tool overrides it.
  const shared = useResolvedSetting((inherits ?? def.id) as AppSettingId) as AppSettings[AppSettingId];
  // A details-popover draft (preview mode) replaces the stored value.
  const value = (shown === undefined ? stored : shown) as AppSettings[AppSettingId];
  const following = Boolean(inherits) && value === null;
  const effective = (shown === undefined ? resolved : following ? shared : shown) as AppSettings[AppSettingId];
  const noteColors = useAppSetting("notes.colorMap");
  const set = (v: unknown) => (onChange ? onChange(v) : setAppSetting(def.id, v as never));
  switch (def.kind) {
    case "bool": {
      const options = [
        { value: "on", label: "On" },
        { value: "off", label: "Off" },
      ];
      return (
        <Segmented<string>
          label={def.label}
          help={def.description}
          value={following ? SHARED : effective ? "on" : "off"}
          options={inherits ? [{ value: SHARED, label: `Shared (${shared ? "On" : "Off"})` }, ...options] : options}
          onChange={(v) => set(v === SHARED ? null : v === "on")}
        />
      );
    }
    case "choice": {
      const sharedLabel = def.options.find((o) => o.value === String(shared))?.label ?? String(shared);
      return (
        <Segmented<string>
          label={def.label}
          help={def.description}
          value={following ? SHARED : String(effective)}
          options={inherits ? [{ value: SHARED, label: `Shared (${sharedLabel})` }, ...def.options] : def.options}
          onChange={(v) => set(v === SHARED ? null : v)}
        />
      );
    }
    case "number": {
      const stepper = (
        <Stepper
          label={following ? `${def.label} (shared)` : def.label}
          help={def.description}
          value={effective as number}
          min={def.min}
          max={def.max}
          step={def.step}
          editable={def.editable}
          format={(v) => formatStepped(v, def.step)}
          onChange={set}
          onDraft={onDraft}
        />
      );
      if (!inherits || following) return stepper;
      return (
        <div className="setting-override">
          {stepper}
          <Button variant="ghost" size="sm" onPress={() => set(null)}>
            Use shared value ({formatStepped(shared as number, def.step)})
          </Button>
        </div>
      );
    }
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
  // Without a running looper there is no transport to change: keep the row
  // visible (disabled, with the reason) instead of hiding it.
  const reason = "Available while audio is running (start input from the Settings sheet or any Record button).";
  return (
    <Segmented<string>
      label={def.label}
      help={transport ? def.description : `${def.description} ${reason}`}
      value={transport ? String(transport[def.key]) : ""}
      options={def.options}
      disabled={!transport}
      disabledReason={transport ? undefined : reason}
      onChange={(v) => patchTransport({ [def.key]: v } as Partial<TransportState>)}
    />
  );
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
