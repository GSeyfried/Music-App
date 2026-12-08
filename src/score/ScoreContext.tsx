// React binding for the ScoreStore: one store per engine client
// (kept across tab switches), connected while the sheet music view is mounted.

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { useEngineClient, useEngineStore } from "../engine/EngineContext";
import type { EngineClient } from "../engine/client";
import { ScoreStore, type ScoreSnapshot } from "./scoreStore";

// One store per engine client, kept across tab switches (as in
// produce/ProduceContext.tsx) so the score view state survives leaving the tab.
// A new client (each test's fresh MockEngine) gets a fresh store.
const stores = new WeakMap<EngineClient, ScoreStore>();

/** The store already made for this client (tests and debugging). */
export const scoreStoreFor = (client: EngineClient): ScoreStore | undefined => stores.get(client);

const Ctx = createContext<ScoreStore | null>(null);

export function ScoreProvider({ children, store: given }: { children: ReactNode; store?: ScoreStore }) {
  const client = useEngineClient();
  const engineStore = useEngineStore();
  const store = useMemo(() => {
    if (given) return given;
    let s = stores.get(client);
    if (!s) {
      s = new ScoreStore(client, engineStore);
      stores.set(client, s);
    }
    return s;
  }, [given, client, engineStore]);
  useEffect(() => {
    let off: (() => void) | undefined;
    let disposed = false;
    store
      .connect()
      .then((fn) => (disposed ? fn() : (off = fn)))
      .catch(() => {});
    return () => {
      disposed = true;
      off?.();
    };
  }, [store]);
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useScoreStore(): ScoreStore {
  const s = useContext(Ctx);
  if (!s) throw new Error("score hooks must be used inside <ScoreProvider>");
  return s;
}

/** Subscribe to one slice of the score snapshot (return existing references). */
export function useScore<T>(selector: (s: ScoreSnapshot) => T): T {
  const store = useScoreStore();
  return useSyncExternalStore(store.subscribe, () => selector(store.getSnapshot()));
}
