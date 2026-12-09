// Values for "app"-source settings (src/settings/registry.ts). Persisted in the
// webview's local storage, which survives app restarts. Storage can be
// unavailable (private mode, tests), so every access is guarded and the
// defaults always apply.
// PENDING (docs/projects/settings/README.md): move to a file next to
// audio-settings.json if these need to be shared with the engine.

import { useSyncExternalStore } from "react";
import { APP_DEFAULTS, type AppSettingId, type AppSettings } from "./registry";

const STORAGE_KEY = "voiceloop.appSettings.v1";

/**
 * Renamed or merged ids: old stored id → the id that now holds its value
 * (docs/projects/settings/README.md "Settings consolidation (2026-12-09)").
 * A stored value under the new id wins; otherwise the old value carries over.
 * Old ids are never written again.
 */
export const SETTING_RENAMES: Record<string, AppSettingId> = {
  "audio.previewTuningA4": "tuning.referenceA4",
};

/** Applies SETTING_RENAMES to a parsed stored object (exported for tests). */
export function migrateStored(parsed: Record<string, unknown>): Partial<AppSettings> {
  const out: Record<string, unknown> = { ...parsed };
  for (const [from, to] of Object.entries(SETTING_RENAMES)) {
    if (from in out) {
      if (out[to] === undefined) out[to] = out[from];
      delete out[from];
    }
  }
  return out as Partial<AppSettings>;
}

function load(): AppSettings {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return { ...APP_DEFAULTS };
    const parsed = migrateStored(JSON.parse(raw) as Record<string, unknown>);
    const out = { ...APP_DEFAULTS };
    for (const k of Object.keys(APP_DEFAULTS) as AppSettingId[]) {
      const v = parsed[k];
      if (v !== undefined && typeof v === typeof APP_DEFAULTS[k]) (out as Record<string, unknown>)[k] = v;
    }
    return out;
  } catch {
    return { ...APP_DEFAULTS };
  }
}

let current: AppSettings = load();

/** Re-read storage (tests; also after an import replaces the stored object). */
export function reloadAppSettings() {
  current = load();
  listeners.forEach((l) => l());
}
const listeners = new Set<() => void>();

function save() {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Not persisted; the in-memory value still applies this session.
  }
}

export function getAppSetting<K extends AppSettingId>(id: K): AppSettings[K] {
  return current[id];
}

export function setAppSetting<K extends AppSettingId>(id: K, value: AppSettings[K]) {
  if (current[id] === value) return;
  current = { ...current, [id]: value };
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
