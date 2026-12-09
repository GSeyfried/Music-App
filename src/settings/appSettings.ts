// Values for "app"-source settings (src/settings/registry.ts). Persisted in the
// webview's local storage, which survives app restarts. Storage can be
// unavailable (private mode, tests), so every access is guarded and the
// defaults always apply.
// PENDING (docs/projects/settings/README.md): move to a file next to
// audio-settings.json if these need to be shared with the engine.
//
// Only values that differ from their default are stored (schema 2), so a
// changed default reaches everyone who never changed that setting.

import { useSyncExternalStore } from "react";
import { APP_DEFAULTS, SETTINGS, type AppSettingId, type AppSettings } from "./registry";
import { migrateLegacyScores } from "../lib/scoreKeys";
import { migrateLegacyLayouts } from "../widgets/pageLayout";
import { migrateLegacyNav } from "../nav/navMigration";

const STORAGE_KEY = "voiceloop.appSettings.v1";
const SCHEMA_KEY = "$schema";
/** 1: every value stored (before 2026-12-09). 2: renames applied, only changed values stored. */
export const SETTINGS_SCHEMA = 2;

/**
 * Renamed or merged ids: old stored id → the id that now holds its value
 * (docs/projects/settings/README.md "Settings consolidation (2026-12-09)").
 * A stored value under the new id wins; otherwise the old value carries over.
 * Old ids are never written again.
 */
export const SETTING_RENAMES: Record<string, AppSettingId> = {
  "audio.previewTuningA4": "tuning.referenceA4",
  "practice.startNote.maxDriftCents": "practice.startNote.centerToleranceCents",
  "voice.rangeFinder.maxStabilityCents": "voice.rangeFinder.wobbleLimitCents",
  // They were always the kick and the snare, beside groove.midiHatNote.
  "groove.midiLowNote": "groove.midiKickNote",
  "groove.midiHighNote": "groove.midiSnareNote",
};

/**
 * Number settings that must stay in strictly increasing order, low first.
 * setAppSetting clamps an edited value between its neighbours (at least
 * `gap` apart), so Good can never sit above Great and a range never inverts.
 */
export const ORDERED_SETTINGS: { ids: AppSettingId[]; gap: number }[] = [
  { ids: ["scores.bandFair", "scores.bandGood", "scores.bandGreat"], gap: 1 },
  { ids: ["groove.failureThreshold", "groove.successThreshold"], gap: 1 },
  { ids: ["groove.beatLab.gradeD", "groove.beatLab.gradeC", "groove.beatLab.gradeB", "groove.beatLab.gradeA"], gap: 1 },
  { ids: ["games.rangeLowMidi", "games.rangeHighMidi"], gap: 1 },
  { ids: ["voice.rangeLowMidi", "voice.rangeHighMidi"], gap: 1 },
  { ids: ["practice.theory.rangeLowMidi", "practice.theory.rangeHighMidi"], gap: 1 },
  { ids: ["reading.rangeLowMidi", "reading.rangeHighMidi"], gap: 1 },
  { ids: ["practice.theory.keyboard.lowMidi", "practice.theory.keyboard.highMidi"], gap: 1 },
];

/** `value` for `id`, clamped between its ordered neighbours in `values`. */
export function clampOrdered(values: AppSettings, id: AppSettingId, value: unknown): unknown {
  if (typeof value !== "number") return value;
  for (const { ids, gap } of ORDERED_SETTINGS) {
    const i = ids.indexOf(id);
    if (i < 0) continue;
    const below = i > 0 ? (values[ids[i - 1]] as number) + gap : -Infinity;
    const above = i < ids.length - 1 ? (values[ids[i + 1]] as number) - gap : Infinity;
    return below > above ? value : Math.min(above, Math.max(below, value));
  }
  return value;
}

/**
 * Value changes applied once to schema-1 storage. Schema 1 stored every value,
 * so a stored value equal to the old default means "never changed": for ids
 * that now follow a shared setting (default null) it is dropped, so they follow.
 */
const V2_OLD_DEFAULTS: Partial<Record<AppSettingId, unknown>> = {
  "games.minClarity": 0.8,
  "practice.startNote.centerToleranceCents": 35,
  "practice.startNote.holdMs": 600,
  "practice.scale.waitToleranceCents": 25,
  "tuner.steady.toleranceCents": 25,
  "session.hold.centerToleranceCents": 35,
  "session.hold.wobbleLimitCents": 35,
  "score.keyboardLabels": "c",
  "score.keyboardNoteColors": false,
  "practice.theory.staff.noteColors": false,
};

/** Shared setting each per-tool override follows (registry `inherits`). */
const INHERITS: Partial<Record<AppSettingId, AppSettingId>> = Object.fromEntries(
  SETTINGS.flatMap((s) => (s.source === "app" && s.inherits ? [[s.id, s.inherits]] : [])),
);

/** Applies renames and value migrations to a parsed stored object (exported for tests). */
export function migrateStored(parsed: Record<string, unknown>): Partial<AppSettings> {
  // The four legacy best-score maps fold into scores.best (lib/scoreKeys.ts).
  // Theory's layout and the dashboard's hidden list fold into widgets.layouts (widgets/pageLayout.ts).
  // A saved Games Continue page folds into Practice's (nav/navMigration.ts, REQUESTS #20).
  const out: Record<string, unknown> = migrateLegacyNav(migrateLegacyLayouts(migrateLegacyScores({ ...parsed })));
  const schema = typeof out[SCHEMA_KEY] === "number" ? (out[SCHEMA_KEY] as number) : 1;
  delete out[SCHEMA_KEY];
  // The old shared id drove two different measurements. Copy an explicit
  // value to both replacements so centring and wobble behave as before.
  const oldSteady = out["session.hold.steadyCents"];
  if (oldSteady !== undefined) {
    if (out["session.hold.centerToleranceCents"] === undefined) out["session.hold.centerToleranceCents"] = oldSteady;
    if (out["session.hold.wobbleLimitCents"] === undefined) out["session.hold.wobbleLimitCents"] = oldSteady;
    delete out["session.hold.steadyCents"];
  }
  for (const [from, to] of Object.entries(SETTING_RENAMES)) {
    if (from in out) {
      if (out[to] === undefined) out[to] = out[from];
      delete out[from];
    }
  }
  if (schema < 2) {
    for (const [id, old] of Object.entries(V2_OLD_DEFAULTS)) if (out[id] === old) delete out[id];
    // Sheet music's "All white keys" is the shared enum's "white".
    if (out["score.keyboardLabels"] === "all") out["score.keyboardLabels"] = "white";
  }
  return out as Partial<AppSettings>;
}

/** Whether a stored value fits a setting's type (an override may also be null or its shared setting's type). */
function fits(id: AppSettingId, v: unknown): boolean {
  if (v === undefined) return false;
  const def = APP_DEFAULTS[id];
  const shared = INHERITS[id];
  if (shared) return v === null || typeof v === typeof APP_DEFAULTS[shared];
  return typeof v === typeof def;
}

function load(): AppSettings {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return { ...APP_DEFAULTS };
    const parsed = migrateStored(JSON.parse(raw) as Record<string, unknown>);
    const out = { ...APP_DEFAULTS };
    for (const k of Object.keys(APP_DEFAULTS) as AppSettingId[]) {
      const v = parsed[k];
      if (fits(k, v)) (out as Record<string, unknown>)[k] = v;
    }
    return out;
  } catch {
    return { ...APP_DEFAULTS };
  }
}

const listeners = new Set<() => void>();
let current: AppSettings = load();

/** Re-read storage (tests; also after an import replaces the stored object). */
export function reloadAppSettings() {
  current = load();
  listeners.forEach((l) => l());
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** What is written to storage: the schema and the values that differ from their default. */
export function storedForm(values: AppSettings): Record<string, unknown> {
  const out: Record<string, unknown> = { [SCHEMA_KEY]: SETTINGS_SCHEMA };
  for (const k of Object.keys(values) as AppSettingId[]) if (!same(values[k], APP_DEFAULTS[k])) out[k] = values[k];
  return out;
}

function save() {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(storedForm(current)));
  } catch {
    // Not persisted; the in-memory value still applies this session.
  }
}

export function getAppSetting<K extends AppSettingId>(id: K): AppSettings[K] {
  return current[id];
}

/** A per-tool override's effective value: its own, or (when null) its shared setting's. */
export type Resolved<K extends AppSettingId> = Exclude<AppSettings[K], null>;

function resolve<K extends AppSettingId>(values: AppSettings, id: K): Resolved<K> {
  let k: AppSettingId = id;
  for (let i = 0; i < 4; i++) {
    const v = values[k];
    const next = INHERITS[k];
    if (v !== null || !next) return v as Resolved<K>;
    k = next;
  }
  return values[k] as Resolved<K>;
}

export function resolveAppSetting<K extends AppSettingId>(id: K): Resolved<K> {
  return resolve(current, id);
}

export function setAppSetting<K extends AppSettingId>(id: K, value: AppSettings[K]) {
  value = clampOrdered(current, id, value) as AppSettings[K];
  if (current[id] === value) return;
  current = { ...current, [id]: value };
  save();
  listeners.forEach((l) => l());
}

/**
 * Set several values at once. Ordered pairs (a range's low and high) are
 * checked against each other's new value, so a range can jump past its old
 * bounds in one step.
 */
export function setAppSettings(patch: Partial<AppSettings>) {
  const merged = { ...current, ...patch } as AppSettings;
  for (const k of Object.keys(patch) as AppSettingId[]) (merged as unknown as Record<string, unknown>)[k] = clampOrdered(merged, k, merged[k]);
  if ((Object.keys(patch) as AppSettingId[]).every((k) => current[k] === merged[k])) return;
  current = merged;
  save();
  listeners.forEach((l) => l());
}

/** A copy of every app setting (for debug exports). */
export function allAppSettings(): AppSettings {
  return { ...current };
}

export function resetAppSettings() {
  current = { ...APP_DEFAULTS };
  save();
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useAppSetting<K extends AppSettingId>(id: K): AppSettings[K] {
  return useSyncExternalStore(subscribe, () => current[id], () => current[id]);
}

/** useAppSetting for a per-tool override: re-renders when it or its shared setting changes. */
export function useResolvedSetting<K extends AppSettingId>(id: K): Resolved<K> {
  return useSyncExternalStore(subscribe, () => resolve(current, id), () => resolve(current, id));
}
