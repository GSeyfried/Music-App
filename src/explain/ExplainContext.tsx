// App-wide explanation panel state: any page calls useExplain().open(doc).

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { ExplainDoc } from "./types";

interface ExplainState {
  doc: ExplainDoc | null;
  fullscreen: boolean;
  /** `focus`: move keyboard focus into the panel (when the learner asked for it, not on auto-open). */
  open(doc: ExplainDoc, options?: { focus?: boolean }): void;
  /** Bumped by open({ focus: true }); the panel focuses its heading when it changes. */
  focusRequest: number;
  close(): void;
  setFullscreen(on: boolean): void;
}

const Ctx = createContext<ExplainState | null>(null);

export function ExplainProvider({ children }: { children: ReactNode }) {
  const [doc, setDoc] = useState<ExplainDoc | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const open = useCallback((d: ExplainDoc, options?: { focus?: boolean }) => {
    setDoc(d);
    if (options?.focus) setFocusRequest((n) => n + 1);
  }, []);
  const close = useCallback(() => {
    setDoc(null);
    setFullscreen(false);
  }, []);
  const value = useMemo(() => ({ doc, fullscreen, open, close, setFullscreen, focusRequest }), [doc, fullscreen, open, close, focusRequest]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Outside a provider (isolated component tests) the panel is simply unavailable. */
const NONE: ExplainState = { doc: null, fullscreen: false, open: () => undefined, close: () => undefined, setFullscreen: () => undefined, focusRequest: 0 };
export const useExplain = (): ExplainState => useContext(Ctx) ?? NONE;
export const useHasExplainPanel = (): boolean => useContext(Ctx) !== null;
