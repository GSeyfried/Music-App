// Keyboard shortcuts for live use. The table drives both the key handler and
// the on-screen shortcut sheet, so they cannot drift apart.

import { isInPopover, openPopoverCount } from "../components/ui/Popover";

export type ShortcutId =
  | "playStop"
  | "restart"
  | "pause"
  | "record"
  | "trackPlay"
  | "mute"
  | "solo"
  | "undo"
  | "redo"
  | "clearTrack"
  | "selectTrack"
  | "settings"
  | "search"
  | "report"
  | "help"
  | "close"
  | "back";

export interface ShortcutDef {
  id: ShortcutId;
  keys: string[];
  label: string;
  group: "Transport" | "Selected track" | "App";
}

export const SHORTCUTS: ShortcutDef[] = [
  { id: "playStop", keys: ["Space"], label: "Play / stop", group: "Transport" },
  { id: "restart", keys: ["Shift", "Space"], label: "Restart from the top", group: "Transport" },
  { id: "pause", keys: ["P"], label: "Pause / resume", group: "Transport" },
  { id: "selectTrack", keys: ["1–8"], label: "Select track", group: "Selected track" },
  { id: "record", keys: ["R"], label: "Record / overdub / stop take", group: "Selected track" },
  { id: "trackPlay", keys: ["T"], label: "Play / stop track", group: "Selected track" },
  { id: "mute", keys: ["M"], label: "Mute", group: "Selected track" },
  { id: "solo", keys: ["S"], label: "Solo", group: "Selected track" },
  { id: "undo", keys: ["Z"], label: "Undo overdub", group: "Selected track" },
  { id: "redo", keys: ["Shift", "Z"], label: "Redo overdub", group: "Selected track" },
  { id: "clearTrack", keys: ["Shift", "⌫"], label: "Clear track", group: "Selected track" },
  { id: "settings", keys: ["D"], label: "Settings (full window; ui.settingsShortcut)", group: "App" },
  { id: "search", keys: ["⌘", "K"], label: "Search tools and settings", group: "App" },
  { id: "report", keys: ["⌘", "B"], label: "Report a bug or note (saved with this page)", group: "App" },
  { id: "help", keys: ["?"], label: "Show shortcuts", group: "App" },
  { id: "close", keys: ["Esc"], label: "Close panel; with nothing open, the page dashboard (or Back)", group: "App" },
  { id: "back", keys: ["⌘", "["], label: "Back", group: "App" },
];

export const shortcutKeys = (id: ShortcutId): string[] => SHORTCUTS.find((s) => s.id === id)?.keys ?? [];

export interface KeyLike {
  key: string;
  code?: string;
  shiftKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
}

export type ResolvedShortcut = { id: Exclude<ShortcutId, "selectTrack"> } | { id: "selectTrack"; track: number };

/** Map a keydown to a shortcut, or null. Modifier chords (⌘, Ctrl, Alt) are left to the OS, except ⌘[. */
export function resolveShortcut(e: KeyLike): ResolvedShortcut | null {
  if (e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === "k") return { id: "search" };
  if (e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "b") return { id: "report" };
  // ⌘[ (Back) is the other modifier chord the app owns.
  if (e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "[" || e.code === "BracketLeft")) return { id: "back" };
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  if (e.key === "Escape") return { id: "close" };
  if (e.repeat) return null;
  if (e.key === "?") return { id: "help" };
  if (e.code === "Space" || e.key === " ") return { id: e.shiftKey ? "restart" : "playStop" };
  if (e.shiftKey && (e.key === "Backspace" || e.key === "Delete")) return { id: "clearTrack" };
  if (/^[1-8]$/.test(e.key) && !e.shiftKey) return { id: "selectTrack", track: Number(e.key) - 1 };
  switch (e.key.toLowerCase()) {
    case "p":
      return { id: "pause" };
    case "r":
      return e.shiftKey ? null : { id: "record" };
    case "t":
      return { id: "trackPlay" };
    case "m":
      return { id: "mute" };
    case "s":
      return { id: "solo" };
    case "z":
      return { id: e.shiftKey ? "redo" : "undo" };
    case "d":
      return { id: "settings" };
    default:
      return null;
  }
}

export interface PageKeyGuardOptions {
  /** Also ignore auto-repeated keydowns (default false). */
  repeat?: boolean;
  /** Let Shift pass (default true; Shift is part of many keys). Set false to ignore Shift+key too. */
  shift?: boolean;
  /**
   * Ignore keys another handler already cancelled (default true). Theory's
   * answer keys set this false: the looper's track keys (1–9) cancel them first.
   */
  handled?: boolean;
}

/**
 * The one guard for page key handlers (Theory, games, practice pages): true
 * when the key belongs to someone else, so the page must ignore it — the
 * event was already handled (defaultPrevented), ⌘/Ctrl/Alt is held, focus is
 * in a field, the key comes from inside a popover, or any popover is open
 * (an open popover owns the keyboard). Use it instead of re-listing the
 * checks in each handler.
 */
export function pageKeyBlocked(e: KeyboardEvent | { key: string; target: EventTarget | null; defaultPrevented: boolean; metaKey: boolean; ctrlKey: boolean; altKey: boolean; shiftKey?: boolean; repeat?: boolean }, options: PageKeyGuardOptions = {}): boolean {
  if ((options.handled !== false && e.defaultPrevented) || e.metaKey || e.ctrlKey || e.altKey) return true;
  if (options.repeat && e.repeat) return true;
  if (options.shift === false && e.shiftKey) return true;
  if (isTypingTarget(e.target)) return true;
  return isInPopover(e.target) || openPopoverCount() > 0;
}

/** Typing into a field must never trigger a shortcut. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== "string") return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["button", "checkbox", "radio", "range", "submit", "reset"].includes(type);
  }
  return false;
}
