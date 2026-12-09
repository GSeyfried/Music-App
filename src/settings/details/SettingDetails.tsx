// Setting details (backlog #22, SETTING_EXPLAINERS.md 1.2–1.3): a small
// popover at the pointer with the setting's label and id, full description,
// value / default / range, the control itself (plus a slider for numbers),
// an optional explainer visual bound to the live value, where it is used,
// and Reset / Advanced settings / the enclosing card's menu.
// Lazy-loaded by SettingControl; explainers are lazy-loaded again from here.

import { lazy, Suspense, useContext, useEffect, useId, useState } from "react";
import { Button } from "../../components/ui/controls";
import { EnclosingMenuContext } from "../../components/ui/enclosingMenu";
import { Popover, type PopoverAnchor } from "../../components/ui/Popover";
import { useUiOptional } from "../../components/UiContext";
import { resolveAppSetting, setAppSetting, useAppSetting } from "../appSettings";
import { APP_DEFAULTS, type AppSettingId, type SettingDef } from "../registry";
import { formatStepped, SettingControl } from "../SettingControl";
import { SETTINGS_TABS } from "../settingsTabs";
import { detailsMeta } from "./detailsMeta";
import { connectedList, loadIndexRows, type IndexRow } from "./indexRows";
import { useOptionalNavStore } from "../../nav/NavContext";
import { flashSetting, whereUsedTarget } from "./whereUsed";
import "./details-more.css";

const Explainer = lazy(() => import("../explainers/Explainer"));

/** A stored value as text, with its unit. Pure, for tests. */
export function formatValue(def: SettingDef, value: unknown, unit?: string): string {
  const u = unit ? (unit === "¢" ? "¢" : ` ${unit}`) : "";
  switch (def.kind) {
    case "bool":
      return value ? "On" : "Off";
    case "choice":
      return def.options.find((o) => o.value === String(value))?.label ?? String(value);
    case "number":
      return `${formatStepped(Number(value), def.step)}${u}`;
    case "multi":
    case "pitchClasses":
      return Array.isArray(value) ? `${value.length} selected` : String(value);
    case "colors":
      return Array.isArray(value) ? `${value.length} colours` : "—";
    case "color":
      return String(value);
  }
}

/** Range or option text for the value block. Pure, for tests. */
export function rangeText(def: SettingDef, unit?: string): string | null {
  const u = unit ? (unit === "¢" ? "¢" : ` ${unit}`) : "";
  if (def.kind === "number") return `${formatStepped(def.min, def.step)}–${formatStepped(def.max, def.step)}${u}, step ${formatStepped(def.step, def.step)}`;
  return null;
}

export default function SettingDetails({ def, anchor, onClose }: { def: SettingDef; anchor: PopoverAnchor; onClose: () => void }) {
  const titleId = useId();
  const meta = detailsMeta(def.id);
  const isApp = def.source === "app";
  const id = def.id as AppSettingId;
  const stored = useAppSetting(isApp ? id : "settings.details.applyMode");
  const applyMode = useAppSetting("settings.details.applyMode");
  const showVisual = useAppSetting("settings.details.showVisual");
  const width = useAppSetting("settings.details.width");
  const height = useAppSetting("settings.details.height");
  const preview = isApp && applyMode === "preview";
  const [draft, setDraft] = useState<unknown>(stored);
  const [typing, setTyping] = useState<number | null>(null);
  const [row, setRow] = useState<IndexRow | null>(null);
  const enclosing = useContext(EnclosingMenuContext);
  const ui = useUiOptional();
  const nav = useOptionalNavStore();

  useEffect(() => {
    let live = true;
    void loadIndexRows().then((rows) => live && setRow(rows.get(def.id) ?? null));
    return () => {
      live = false;
    };
  }, [def.id]);

  const value = preview ? draft : isApp ? stored : null;
  const shown = typing ?? value;
  const defaultValue = isApp ? APP_DEFAULTS[id] : undefined;
  const isDefault = isApp && JSON.stringify(value) === JSON.stringify(defaultValue);
  const set = (v: unknown) => (preview ? setDraft(v) : setAppSetting(id, v as never));
  const tab = SETTINGS_TABS.find((t) => t.categories.includes(def.category))?.id ?? "general";
  const usedIn = connectedList(row?.connected);

  return (
    <Popover
      label={def.label}
      labelledBy={titleId}
      anchor={anchor}
      onClose={onClose}
      className="setting-details"
      width={width}
      height={height > 0 ? height : undefined}
      resizable
      onResized={(s) => {
        setAppSetting("settings.details.width", Math.round(s.width));
        setAppSetting("settings.details.height", Math.round(s.height));
      }}
    >
      <div className="popover-panel">
        <div className="popover-head" data-popover-drag>
          <strong id={titleId}>{def.label}</strong>
          <Button size="sm" variant="ghost" icon="close" aria-label="Close details" onPress={onClose} />
        </div>
        <code className="setting-details-id" title="Setting id">
          {def.id}
        </code>
        <p className="setting-details-desc">{def.description}</p>

        <dl className="setting-details-values">
          {isApp && (
            <>
              <dt>Now</dt>
              <dd className="num">{formatValue(def, value, meta.unit)}</dd>
              <dt>Default</dt>
              <dd className="num">{formatValue(def, defaultValue, meta.unit)}</dd>
            </>
          )}
          {!isApp && row?.default && (
            <>
              <dt>Default</dt>
              <dd>{row.default}</dd>
            </>
          )}
          {rangeText(def, meta.unit) && (
            <>
              <dt>Range</dt>
              <dd className="num">{rangeText(def, meta.unit)}</dd>
            </>
          )}
          {(def.kind === "choice" || def.kind === "multi") && (
            <>
              <dt>Options</dt>
              <dd>
                <ul className="setting-details-options">
                  {def.options.map((o) => (
                    <li key={o.value} data-current={(def.kind === "choice" ? String(value) === o.value : Array.isArray(value) && value.includes(o.value)) || undefined}>
                      {o.label}
                      {isApp && String(defaultValue) === o.value && <span className="setting-details-tag">default</span>}
                    </li>
                  ))}
                </ul>
              </dd>
            </>
          )}
        </dl>

        <SettingControl def={def} details={false} value={preview ? draft : undefined} onChange={preview ? set : undefined} onDraft={setTyping} />
        {def.kind === "number" && (
          <input
            type="range"
            className="setting-details-slider"
            aria-label={`${def.label} slider`}
            min={def.min}
            max={def.max}
            step={def.step}
            value={Number(value)}
            onChange={(e) => set(Number(e.currentTarget.value))}
          />
        )}

        {meta.explainer && showVisual && (
          <Suspense fallback={<div className="explainer explainer-loading" aria-hidden="true" />}>
            <Explainer explainer={meta.explainer} settingId={id} variant={meta.variant} value={shown} read={(other) => (other === id ? (shown as never) : (resolveAppSetting(other) as never))} />
          </Suspense>
        )}

        {usedIn.length > 0 && (
          <div className="setting-details-used">
            <span className="stepper-label">Where it is used</span>
            <ul>
              {usedIn.map((u) => {
                const target = nav ? whereUsedTarget(u) : null;
                if (!target || !nav) return <li key={u}>{u}</li>;
                return (
                  <li key={u}>
                    <button
                      type="button"
                      className="setting-details-used-link"
                      title="Open it and highlight the control"
                      onClick={() => {
                        onClose();
                        // Already on that tool (perhaps deeper in it): stay, just flash.
                        const snap = nav.getSnapshot();
                        const here = snap.active === target.tab && snap.stacks[target.tab][0]?.id === target.pages[0]?.id;
                        if (!here) nav.navigate(target.tab, target.pages);
                        flashSetting(def.id);
                      }}
                    >
                      {u}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="popover-foot">
          {preview ? (
            <>
              <Button
                size="sm"
                variant="solid"
                onPress={() => {
                  setAppSetting(id, draft as never);
                  onClose();
                }}
              >
                Apply
              </Button>
              <Button size="sm" variant="ghost" onPress={onClose}>
                Cancel
              </Button>
            </>
          ) : null}
          {isApp && (
            <Button size="sm" variant="ghost" disabled={isDefault} onPress={() => set(defaultValue)}>
              Reset to default
            </Button>
          )}
          {ui && def.tier !== "internal" && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                onClose();
                ui.openAdvancedSettings(tab);
              }}
            >
              Advanced settings ›
            </Button>
          )}
          {enclosing && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                const r = document.activeElement?.getBoundingClientRect();
                onClose();
                enclosing.open(r ? r.left : 0, r ? r.bottom : 0);
              }}
            >
              {enclosing.label.replace(/ menu$/, "")} menu…
            </Button>
          )}
        </div>
      </div>
    </Popover>
  );
}
