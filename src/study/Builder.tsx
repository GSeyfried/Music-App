import { useState } from "react";
import { useEngineClient, useEngineState } from "../engine/EngineContext";
import { getAppSetting } from "../settings/appSettings";
import { STUDY_LIMITS } from "../settings/registry";

import { arrangementStoreFor } from "../produce/ProduceContext";
import { useNavStore } from "../nav/NavContext";
import { matches, fifths, pc, type Scene } from "./music";

export function schedule(steps: Scene["steps"], bpm: number) {
  let seconds = 0;
  const notes = steps.flatMap((step) => {
    const start = seconds,
      span = (step.beats * 60) / bpm;
    seconds += span;
    return step.notes.map((midi) => ({ midi, start, duration: span * STUDY_LIMITS.gate }));
  });
  return { seconds, notes };
}
export function Builder({
  s,
  notes,
  change,
  stop,
  play,
}: {
  stop: () => void;
  play: (sequence: ReturnType<typeof schedule>) => void;
  s: Scene;
  notes: number[];
  change: (p: Partial<Scene>) => void;
}) {
  const client = useEngineClient(),
    nav = useNavStore();
  const bpm = useEngineState((state) => state.looper?.transport.bpm);
  const [busy, setBusy] = useState(false),
    [error, E] = useState("");
  const { steps, beats } = s;
  const sequence = schedule(steps.length ? steps : [{ notes, beats }], s.bpm);
  const ready = sequence.notes.length > 0 && sequence.seconds <= STUDY_LIMITS.seconds && sequence.notes.length <= 4096;
  const edit = (i: number, p: Partial<Scene["steps"][number]>) =>
    change({ steps: steps.map((step, j) => (j === i ? { ...step, ...p } : step)) });
  async function send(loop: boolean) {
    setBusy(true);
    E("");
    let created = false;
    try {
      const store = arrangementStoreFor(client);
      await store?.flush();
      if (store?.getSnapshot().dirty) throw Error("Save the current Produce edits before sending.");
      const doc = await client.call("arrangement_study", {
        request: {
          notes: sequence.notes,
          gain: getAppSetting("audio.previewVolume"),
          tuningA4: getAppSetting("tuning.referenceA4"),
        },
        seconds: sequence.seconds,
      });
      created = true;
      const region = doc.arrangement.tracks[doc.arrangement.tracks.length - 1].regions[0];
      store?.acceptStudyRegion(doc);
      if (loop) await client.call("arrangement_send_to_looper", { regionId: region.id, looperTrack: null });
      nav.selectTab(loop ? "studio" : "produce");
    } catch (e) {
      E((created ? "Region added to Produce. Looper transfer failed. " : "") + ((e as Error)?.message ?? String(e)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="study-builder">
      <label>
        Click action
        <select value={s.action} onChange={(e) => change({ action: e.target.value })}>
          <option>Build chord</option>
          <option>Play live</option>
          <option>Write in order</option>
        </select>
      </label>
      <label>
        Note length
        <select
          value={s.length}
          onChange={(e) => {
            const length = e.target.value;
            change({ length, beats: STUDY_LIMITS.lengths[length as keyof typeof STUDY_LIMITS.lengths] ?? beats });
          }}
        >
          {Object.keys(STUDY_LIMITS.lengths).map((k) => (
            <option key={k}>{k}</option>
          ))}
          <option>Other</option>
        </select>
      </label>
      {s.length === "Other" && (
        <label>
          Beats (e.g. 2/3)
          <input
            key={beats}
            type="text"
            inputMode="decimal"
            defaultValue={beats}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const [top, bottom = "1"] = e.target.value.split("/");
              const n = Number(top) / Number(bottom);
              if (n >= 1 / 32 && n <= 64) change({ beats: n });
              else e.target.value = String(beats);
            }}
          />
        </label>
      )}
      <button disabled={!notes.length} onClick={() => change({ steps: [...steps, { notes, beats }] })}>
        Add chord
      </button>
      <button onClick={() => change({ steps: [...steps, { notes: [], beats }] })}>Rest</button>
      {bpm && <button onClick={() => change({ bpm })}>Match project · {bpm} BPM</button>}
      {steps.length > 0 && <button onClick={() => change({ steps: [] })}>Clear phrase</button>}
      <ol>
        {steps.map((step, i) => (
          <li key={i}>
            <button disabled={!step.notes.length} onClick={() => change({ notes: step.notes })}>
              {matches(step.notes, s.root)[0]?.symbol ??
                (step.notes.map((n) => fifths[pc(n)] + (Math.floor(n / 12) - 1)).join(" ") || "Rest")}{" "}
              · {+step.beats.toFixed(3)} beats
            </button>
            <button onClick={() => edit(i, { beats })}>Retime</button>
            <button onClick={() => edit(i, { notes })}>Replace</button>
            <button
              aria-label={"Remove step " + (i + 1)}
              onClick={() => change({ steps: steps.filter((_, j) => i !== j) })}
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      <p>
        {steps.length ? steps.length + " steps" : "Selection"} · {sequence.seconds.toFixed(2)} s
      </p>
      {sequence.notes.length > 0 && !ready && <p>Limit the phrase to two minutes and 4,096 notes.</p>}
      <button disabled={!ready} onClick={() => play(sequence)}>
        Play phrase
      </button>
      <button onClick={stop}>Stop</button>
      <button disabled={!ready || busy} onClick={() => send(false)}>
        Send to Produce
      </button>
      <button disabled={!ready || busy} onClick={() => send(true)}>
        Produce + new loop
      </button>
      <p role="status">
        {busy
          ? "Rendering piano…"
          : error || "Creates a new piano audio lane at the start. Save in Study to keep editable notes."}
      </p>
    </div>
  );
}
