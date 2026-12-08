// Input on demand (docs/projects/navigation/COHESION.md "Mic-off").
//
// Pages always render in full; nothing asks you to start input before you can
// see a page. A page that needs the microphone shows at most one compact strip
// above its content while capture is off, and its actions start input
// themselves (useEnsureInput, `input.autoStartOnAction`). The top-bar
// InputCluster stays the one persistent Start/Stop input control.
//
//   <InputGate purpose="follow your singing" action="Follow" needs={{ mic: true, midiOk: true }}>
//     <ScorePractice />
//   </InputGate>
//
//   const ensureInput = useEnsureInput();
//   const onRecord = async () => { if (await ensureInput()) send(record) };

import { useCallback, type ReactNode } from "react";
import { useEngineActions, useEngineState, useEngineStore } from "../engine/EngineContext";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import { DeviceSelect, OutputDeviceSelect } from "./InputControls";
import "./InputGate.css";

export interface InputGateNeeds {
  /** The page uses the microphone. */
  mic: boolean;
  /** An open MIDI input also works, so don't prompt while one is connected. */
  midiOk?: boolean;
}

export interface InputGateProps {
  needs: InputGateNeeds;
  /** What the microphone is for, e.g. "follow your singing". */
  purpose: string;
  /**
   * The page's button that starts input by itself (e.g. "Record", "Start").
   * With it (and `input.autoStartOnAction` on) the strip only says so; without
   * it the strip carries its own Start input button.
   */
  action?: string;
  children?: ReactNode;
}

/** True when the strip would show (exported for pages that place it themselves). */
export function useInputPrompt(needs: InputGateNeeds): boolean {
  const capturing = useEngineState((s) => s.status.capturing);
  const midiOpen = useEngineState((s) => s.midiPorts.some((p) => p.open));
  const kind = useEngineState((s) => s.transportKind);
  return needs.mic && !capturing && kind !== "unavailable" && !(needs.midiOk && midiOpen);
}

export function InputGate({ needs, purpose, action, children }: InputGateProps) {
  const show = useInputPrompt(needs);
  return (
    <>
      {show && <InputStrip purpose={purpose} action={action} />}
      {children}
    </>
  );
}

/**
 * The one-line "microphone off" strip. "Choose input" opens the same device
 * choices as before (input and output); nothing is simplified away.
 */
export function InputStrip({ purpose, action }: { purpose: string; action?: string }) {
  const auto = useAppSetting("input.autoStartOnAction");
  const autoText = auto && action;
  return (
    <section className="input-gate" role="status" aria-label="Audio input is off">
      <span className="input-gate-text">
        <strong>Microphone off</strong>
        <span>{autoText ? ` — starts when you press ${action} to ${purpose}.` : ` — press Start input at the top to ${purpose}.`}</span>
      </span>
      <details className="input-gate-choose">
        <summary>Choose input</summary>
        <div className="input-gate-devices">
          <DeviceSelect />
          <OutputDeviceSelect />
        </div>
      </details>
      {/* No Start button here: the top bar's input control is the one place to start input (COHESION.md input rule). */}
    </section>
  );
}

type EngineStoreLike = ReturnType<typeof useEngineStore>;

/** Resolves once the engine store is not busy (or after `timeoutMs`). */
function idle(store: EngineStoreLike, timeoutMs = 5000): Promise<void> {
  if (!store.getSnapshot().busy) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      off();
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    const off = store.subscribe(() => {
      if (!store.getSnapshot().busy) done();
    });
  });
}

/**
 * For a page action that needs the microphone: resolves true once capture is
 * running, starting input first when `input.autoStartOnAction` is on. Resolves
 * false when input is off and may not (or could not) start; the page's
 * InputGate strip then explains.
 */
export function useEnsureInput(): () => Promise<boolean> {
  const store = useEngineStore();
  const actions = useEngineActions();
  return useCallback(async () => {
    if (store.getSnapshot().status.capturing) return true;
    if (!getAppSetting("input.autoStartOnAction") || store.getSnapshot().transportKind === "unavailable") return false;
    // Another engine call (listing devices, or a start already under way) finishes first.
    await idle(store);
    if (!store.getSnapshot().status.capturing) await actions.startInput();
    return store.getSnapshot().status.capturing;
  }, [store, actions]);
}
