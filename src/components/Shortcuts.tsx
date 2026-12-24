// Global keyboard shortcuts (see lib/shortcuts.ts) and the shortcut sheet.

import { useEffect } from "react";
import { useEngineActions, useEngineStore } from "../engine/EngineContext";
import { mainAction, pauseCommand, playStopCommand, trackControls } from "../lib/looperControls";
import { SHORTCUTS, isTypingTarget, resolveShortcut, type ShortcutDef } from "../lib/shortcuts";
import { pageClaimsKey, usePageShortcutGroups } from "../lib/pageShortcuts";
import { PRODUCE_SHORTCUTS } from "../produce/shortcuts";
import { useNavStore } from "../nav/NavContext";
import type { NavStore } from "../nav/navStore";
import { getAppSetting } from "../settings/appSettings";
import { openEscDashboard } from "../widgets/escDashboard";
import { Kbd, Sheet } from "./ui/controls";
import { useUi } from "./UiContext";

/** Open things that own Escape but don't cancel it (Widgets' expanded view, AdvancedOptions, menus). */
const ESC_CLAIMERS = ".widget-backdrop, [role='dialog'], [role='menu'], [aria-modal='true'], .explain-panel, .popover";

/**
 * Esc with nothing open, when nothing else claims it: no overlay or menu
 * (checked by the caller), no nested handler that cancelled the key, not
 * typing, no fullscreen, and no open popover/expanded widget. On a page with
 * widgets it opens the page dashboard (`nav.escAction` = dashboard,
 * widgets/escDashboard.ts); otherwise it goes Back (`nav.escGoesBack`).
 * True when it did either.
 */
export function escGoesBack(e: KeyboardEvent, nav: NavStore): boolean {
  if (e.defaultPrevented) return false;
  if (typeof document !== "undefined" && (document.fullscreenElement || document.querySelector(ESC_CLAIMERS))) return false;
  if (openEscDashboard()) return true;
  if (!getAppSetting("nav.escGoesBack")) return false;
  if (!nav.current()) return false;
  nav.back();
  return true;
}

/**
 * "live": the looper keys (PLAY, PRACTICE, GAMES, LIBRARY). "app": only Escape, ?, D and ⌘[
 * (PRODUCE owns Space, S, Z and the rest; see useProduceShortcuts in src/produce/Produce.tsx).
 * ⌘[ goes Back in both; Esc goes Back only in "live" (PRODUCE has no pages, and its Esc deselects).
 * The listener runs in the bubble phase on window, so nested Escape handlers run first.
 */
export function useLiveShortcuts(scope: "live" | "app" = "live"): void {
  const store = useEngineStore();
  const actions = useEngineActions();
  const ui = useUi();
  // D opens the full settings window by default (ui.settingsShortcut), or the quick sheet.
  const toggleSettings = () => {
    const target = getAppSetting("ui.settingsShortcut") === "sheet" ? "settings" : "advancedSettings";
    if (ui.overlay === "settings" || ui.overlay === "advancedSettings") ui.setOverlay(null);
    else if (target === "advancedSettings") ui.openAdvancedSettings();
    else ui.setOverlay("settings");
  };
  const nav = useNavStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const chord = resolveShortcut(e);
      if (chord?.id === "search" && nav.getSnapshot().active === "study") return;
      if (chord?.id === "search" || chord?.id === "report") {
        e.preventDefault();
        ui.setOverlay(ui.overlay === chord.id ? null : chord.id);
        return;
      }
      if (isTypingTarget(e.target)) return;
      // Keys the current page registered (usePageShortcuts) belong to the page: the looper
      // keys, D and Space step aside, and nothing here may preventDefault them first.
      if (pageClaimsKey(e)) return;
      if (scope === "app") {
        if (ui.menu) return;
        const appHit = resolveShortcut(e);
        if (appHit?.id === "back") {
          e.preventDefault();
          if (!ui.overlay) nav.back();
        } else if (appHit?.id === "close") {
          if (ui.overlay) ui.setOverlay(null);
        } else if (appHit?.id === "help") {
          e.preventDefault();
          ui.setOverlay(ui.overlay === "help" ? null : "help");
        } else if (appHit?.id === "settings") {
          e.preventDefault();
          toggleSettings();
        }
        return;
      }
      // Space belongs to play/stop. Cancel its default on every keydown, auto-repeats
      // included: holding Space on a focused button (e.g. "Stop input") must not let
      // the browser activate that button.
      if (!ui.overlay && !ui.menu && (e.code === "Space" || e.key === " ")) e.preventDefault();
      if (ui.menu) return; // the open context menu owns the keyboard
      const hit = resolveShortcut(e);
      if (!hit) return;
      const view = store.getSnapshot().looper;
      const ti = ui.selectedTrack;
      const track = view?.tracks[ti];
      const send = actions.sendLooper;

      if (hit.id === "close") {
        if (ui.overlay) ui.setOverlay(null);
        else if (escGoesBack(e, nav)) e.preventDefault();
        return;
      }
      if (hit.id === "back") {
        e.preventDefault();
        if (!ui.overlay) nav.back();
        return;
      }
      // Shift+F10 / the context-menu key are handled by the focused track card.
      // While a sheet is open, only Escape and the sheet toggles apply.
      if (ui.overlay && hit.id !== "help" && hit.id !== "settings") return;
      e.preventDefault();
      switch (hit.id) {
        case "help":
          ui.setOverlay(ui.overlay === "help" ? null : "help");
          return;
        case "settings":
          toggleSettings();
          return;
        case "selectTrack":
          if (view && hit.track < view.tracks.length) ui.selectTrack(hit.track);
          return;
      }
      if (!view) return;
      switch (hit.id) {
        case "playStop":
          send(playStopCommand(view.run));
          return;
        case "restart":
          send({ type: "restart" });
          return;
        case "pause": {
          const cmd = pauseCommand(view.run);
          if (cmd) send(cmd);
          return;
        }
      }
      if (!track) return;
      const can = trackControls(track);
      switch (hit.id) {
        case "record": {
          const main = mainAction(view, ti);
          if (main.enabled) send(main.command);
          return;
        }
        case "trackPlay":
          if (can.canTogglePlay) send({ type: "setTrackPlaying", track: ti, playing: !track.playing });
          return;
        case "mute":
          send({ type: "setMute", track: ti, muted: !track.muted });
          return;
        case "solo":
          send({ type: "setSolo", track: ti, solo: !track.solo });
          return;
        case "undo":
          if (can.canUndo) send({ type: "undo", track: ti });
          return;
        case "redo":
          if (can.canRedo) send({ type: "redo", track: ti });
          return;
        case "clearTrack":
          if (can.canClear) send({ type: "clear", track: ti });
          return;
      }
    };
    // Space is the live play/stop key, even when a button has focus. The keydown
    // handler above already calls preventDefault (Chromium/WebKit start a button's
    // Space activation from keydown); Firefox activates on keyup, so cancel that too.
    // Otherwise Space would both toggle play/stop and press the focused button.
    const onKeyUp = (e: KeyboardEvent) => {
      if (scope === "app") return;
      if (ui.overlay || ui.menu || isTypingTarget(e.target)) return;
      if (e.code === "Space" || e.key === " ") e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [store, actions, ui, scope, nav]);
}

export function ShortcutSheet() {
  const { overlay, setOverlay } = useUi();
  const pageGroups = usePageShortcutGroups();
  const groups = SHORTCUTS.reduce<Record<string, ShortcutDef[]>>((acc, s) => {
    (acc[s.group] ??= []).push(s);
    return acc;
  }, {});
  return (
    <Sheet title="Keyboard shortcuts" open={overlay === "help"} onClose={() => setOverlay(null)} side="center">
      {pageGroups.map((g) => (
        <section key={`page:${g.title}`} className="sheet-section" data-page-shortcuts>
          <h3>{g.title} (this page)</h3>
          <ul className="shortcut-list">
            {g.list.map((s) => (
              <li key={s.label}>
                <span>{s.label}</span>
                <Kbd keys={s.keys} announce />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {Object.entries(groups).map(([group, list]) => (
        <section key={group} className="sheet-section">
          <h3>{group}</h3>
          <ul className="shortcut-list">
            {list.map((s) => (
              <li key={s.id}>
                <span>{s.label}</span>
                <Kbd keys={s.keys} announce />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="sheet-section">
        <h3>PRODUCE (arrangement)</h3>
        <ul className="shortcut-list">
          {PRODUCE_SHORTCUTS.map((s) => (
            <li key={s.id}>
              <span>{s.label}</span>
              <Kbd keys={s.keys} announce />
            </li>
          ))}
        </ul>
      </section>
      <p className="hint">On PRODUCE, the PRODUCE keys replace the looper keys.</p>
      <p className="hint">Shortcuts act on the selected track. They are ignored while typing in a field.</p>
    </Sheet>
  );
}
