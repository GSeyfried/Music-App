import { useEffect, useRef, useState, type ReactNode } from "react";
import { DigitalKeyboard, keyStatesFrom } from "../instruments-ui/DigitalKeyboard";
import { useMidiEvents } from "../instruments-ui/heldNotes";
import { useEngineState } from "../engine/EngineContext";
import { SongOutput } from "../learn/output";
import { Builder, type schedule } from "./Builder";
import { playPreview, stopPreview } from "../audio/instruments";
import { STUDY_LIMITS } from "../settings/registry";
import { CHORD_ROOTS } from "../library/chords";
import { formatName, midiOf } from "../music/spelling";
import { SCALE_LABELS } from "../practice/scales";
import { base, fifths, invert, matches, pattern, pc, scaleOf, scales, sorted, transpose, type Scene } from "./music";
import { Sounding } from "./midi";
import { Wheel } from "./Wheel";
import { Inspector } from "./Inspector";
import { audition, download } from "./output";

export function Explorer({
  s,
  update,
  editor,
}: {
  s: Scene;
  update: (s: Scene) => void;
  editor: (s: Scene) => ReactNode;
}) {
  const [output] = useState(() => new SongOutput());
  const [held, H] = useState<number[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [playing, setPlaying] = useState<number[] | null>(null);
  const tick = useRef<number>();
  function play(sequence: ReturnType<typeof schedule>) {
    silence();
    playPreview(sequence.notes);
    const start = performance.now();
    let previous = "";
    function draw() {
      const elapsed = (performance.now() - start) / 1000;
      if (elapsed >= sequence.seconds) {
        setPlaying(null);
        return;
      }
      const now = sequence.notes.filter((n) => elapsed >= n.start && elapsed < n.start + n.duration).map((n) => n.midi);
      const key = JSON.stringify(now);
      if (key !== previous) {
        setPlaying(now);
        previous = key;
      }
      tick.current = requestAnimationFrame(draw);
    }
    draw();
  }
  function silence() {
    if (tick.current !== undefined) cancelAnimationFrame(tick.current);
    setPlaying(null);
    stopPreview();
    output.stop({ computer: true, keyboard: false });
    for (const timer of timers.current.values()) clearTimeout(timer);
    timers.current.clear();
    H([]);
  }
  const midi = useRef(new Sounding()),
    svg = useRef<SVGSVGElement>(null),
    frame = useRef<HTMLDivElement>(null);
  const [voices, V] = useState(new Map<number, number>()),
    [preview, P] = useState<number[]>([]),
    [flow, B] = useState(false),
    [undo, U] = useState<Scene[]>([]),
    [message, M] = useState("");
  const ports = useEngineState((state) => state.midiPorts);
  useEffect(() => {
    midi.current.retain(ports.filter((p) => p.open).map((p) => p.id));
    V(midi.current.snapshot());
  }, [ports]);
  useMidiEvents((e) => {
    if (midi.current.accept(e)) {
      V(midi.current.snapshot());
      P([]);
    }
  });
  const live = voices.size > 0;
  const notes = live ? sorted([...voices.keys()]) : held.length ? held : (playing ?? s.notes);
  const last = useRef(notes),
    serial = useRef(0);
  const [trails, L] = useState<{ notes: number[]; id: number }[]>([]);
  const key = notes.join(",");
  useEffect(() => {
    if (s.trails && last.current.length && last.current.join(",") !== key) {
      const t = { notes: last.current, id: ++serial.current };
      L((prev) => [...prev, t].slice(-STUDY_LIMITS.trailCount));
    }
    last.current = notes;
  }, [key, s.trails]);
  useEffect(() => {
    if (!trails.length) return;
    const timer = setTimeout(() => L([]), s.trails * 1000);
    return () => clearTimeout(timer);
  }, [trails, s.trails]);
  useEffect(() => {
    const exit = () => {
      if (!document.fullscreenElement) B(false);
    };
    document.addEventListener("fullscreenchange", exit);
    return () => {
      silence();
      document.removeEventListener("fullscreenchange", exit);
    };
  }, []);
  function change(p: Partial<Scene>) {
    if (p.notes?.some((n) => n < 0 || n > 127)) return;
    if (p.notes || p.steps) {
      P([]);
      U((u) => [...u, s].slice(-STUDY_LIMITS.history));
    }
    update({ ...s, ...p });
  }
  function hear(ns: number[]) {
    audition(s, [ns]);
  }
  function press(n: number) {
    if (n > 127) return;
    if (playing) silence();
    const single = { midi: n, start: 0, duration: ((60 * s.beats) / s.bpm) * STUDY_LIMITS.gate };
    if (s.action !== "Build chord") {
      if (s.action === "Play live") {
        void output.segment([{ ...single, velocity: STUDY_LIMITS.velocity }], [], true, {
          computer: true,
          keyboard: false,
        });
        clearTimeout(timers.current.get(n));
        H((ns) => sorted([...ns, n]));
        timers.current.set(
          n,
          setTimeout(() => {
            timers.current.delete(n);
            H((ns) => ns.filter((m) => m !== n));
          }, single.duration * 1000),
        );
        return;
      }
      playPreview([single]);
      change({ notes: [n], steps: [...s.steps, { notes: [n], beats: s.beats }] });
      return;
    }
    const has = notes.includes(n);
    change({ notes: has ? notes.filter((m) => m !== n) : sorted([...notes, n]) });
    if (!has) playPreview([single]);
  }
  function shift(step: number) {
    change({
      notes: transpose(notes, step),
      root: fifths[pc(base(s.root) + step)],
      key: fifths[pc(base(s.key) + step)],
    });
  }
  const scale = scaleOf(s.key, s.scale);
  const spelling = new Map(scale.map((p) => [pc(midiOf(p)), formatName(p)]));
  const current = matches(notes, s.root)[0];
  for (const t of current?.tones ?? []) spelling.set(pc(t.midi), t.label.replace(/-?\d+$/, ""));
  const generated = s.view === "Generative",
    branches = generated ? pattern(s, notes) : [[notes]];
  const select = (label: string, k: keyof Scene, values: readonly string[]) => (
    <label>
      {label}
      <select value={String(s[k])} onChange={(e) => change({ [k]: e.target.value })}>
        {values.map((v) => (
          <option value={v} key={v}>
            {k === "scale" ? SCALE_LABELS[v as keyof typeof SCALE_LABELS] : v}
          </option>
        ))}
      </select>
    </label>
  );
  const range = (label: string, k: keyof Scene, min: number, max: number, step = 1) => (
    <label>
      {label} {String(s[k])}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Number(s[k])}
        onChange={(e) => change({ [k]: +e.target.value })}
      />
    </label>
  );
  const check = (label: string, k: keyof Scene) => (
    <label>
      <input type="checkbox" checked={!!s[k]} onChange={(e) => change({ [k]: e.target.checked })} />
      {label}
    </label>
  );
  return (
    <div className={flow ? "study-flow" : ""} ref={frame}>
      <div className="study-tools">
        {!flow && (
          <>
            <button aria-pressed={s.left} onClick={() => change({ left: !s.left })}>
              Controls
            </button>
            {["Chromatic", "Fifths", "Generative"].map((view) => (
              <button key={view} aria-pressed={view === s.view} onClick={() => change({ view })}>
                {view}
              </button>
            ))}
            <button aria-pressed={s.right} onClick={() => change({ right: !s.right })}>
              Theory
            </button>
            <button aria-pressed={s.keyboard} onClick={() => change({ keyboard: !s.keyboard })}>
              Keyboard
            </button>
          </>
        )}
        <button
          onClick={() => {
            B(!flow);
            if (!flow) void frame.current?.requestFullscreen?.().catch(() => {});
            else if (document.fullscreenElement) void document.exitFullscreen();
          }}
        >
          {flow ? "Exit Flow" : "Flow"}
        </button>
      </div>
      <div className="study-layout">
        {!flow && s.left && (
          <aside>
            <Builder play={play} stop={silence} s={s} notes={live ? notes : s.notes} change={change} />
            {select("Key", "key", CHORD_ROOTS)}
            {select("Scale", "scale", scales)}
            <button onClick={() => change({ notes: scale.map(midiOf), root: s.key })}>Show scale</button>
            {generated && (
              <details open>
                <summary>Pattern</summary>
                <label>
                  Ring chords
                  <input
                    value={s.seeds}
                    placeholder="Use selection"
                    onChange={(e) => change({ seeds: e.target.value })}
                  />
                </label>
                <button onClick={() => change({ seeds: "Dm7 G7 Cmaj7", rings: 3, step: 7 })}>ii V I</button>
                <button onClick={() => change({ seeds: "" })}>Use selection</button>
                {[7, 5, 3, 4, 6, 1].map((step, i) => (
                  <button key={step} onClick={() => change({ step, branches: 12 / [1, 1, 3, 4, 6, 1][i] })}>
                    {["Fifths", "Fourths", "Minor thirds", "Major thirds", "Tritone", "Chromatic"][i]}
                  </button>
                ))}
                {range("Rings", "rings", 1, STUDY_LIMITS.rings)}
                {range("Branches", "branches", 1, STUDY_LIMITS.branches)}
                {range("Semitones", "step", 0, 11)}
                {check("Counterclockwise", "reverse")}
                {check("Mirror", "mirror")}
                {range("Visual rotation", "rotation", 0, 360)}
                {select("Connections", "links", ["Outline", "Web", "Spokes"])}
              </details>
            )}
            {select("Play", "play", ["Block", "Ascending", "Descending", "Broken"])}
            {range("BPM", "bpm", 30, 240)}
            <details>
              <summary>Layers & Flow</summary>
              {select("Labels", "labels", ["Names", "Degrees", "Intervals", "Semitones", "Hidden"])}
              {select("Palette", "color", ["Accent", "Violet", "Sky", "Pitch"])}
              {range("Weight", "weight", 0.2, 5, 0.1)}
              {range("Opacity", "opacity", 0.05, 1, 0.05)}
              {range("Trail seconds", "trails", 0, 10, 0.5)}
              {check("Octave rings", "octaves")}
              {check("Slow rotation", "spin")}
              {check("Pulse", "particles")}
              {check("Chord and bass", "showChord")}
              {check("Formulas", "formula")}
              {check("Key relationships", "relationships")}
              {check("Extensions", "extensions")}
            </details>
            {editor({ ...s, notes })}
            <button
              onClick={() =>
                navigator.clipboard
                  .writeText(
                    location.href.split("#")[0] + "#study=" + encodeURIComponent(JSON.stringify({ ...s, notes })),
                  )
                  .then(
                    () => M("Link copied"),
                    () => M("Clipboard unavailable"),
                  )
              }
            >
              Copy link
            </button>
            {["SVG", "PNG"].map((ext) => (
              <button key={ext} onClick={() => download(svg.current!, ext === "PNG").catch(() => M("Export failed"))}>
                {ext}
              </button>
            ))}
            <p role="status">{message}</p>
          </aside>
        )}
        <div className="study-stage">
          <Wheel
            s={s}
            notes={notes}
            voices={voices}
            flow={flow}
            preview={preview}
            pattern={branches}
            trails={trails}
            svg={svg}
            scale={scale.map((p) => pc(midiOf(p)))}
            spelling={spelling}
            toggle={(i) => {
              if (s.action === "Build chord" && notes.some((n) => pc(n) === i))
                change({ notes: notes.filter((n) => pc(n) !== i) });
              else press(12 * Math.floor((notes[0] ?? 60) / 12) + i);
            }}
          />
          {!flow && (
            <>
              <div>
                <button onClick={() => shift(-12)}>−8va</button>
                <button onClick={() => shift(-1)}>−1</button>
                <button disabled={!notes.length} onClick={() => hear(notes)}>
                  Hear
                </button>
                <button onClick={() => shift(1)}>+1</button>
                <button onClick={() => shift(12)}>+8va</button>
                <button disabled={notes.length < 2} onClick={() => change({ notes: invert(notes) })}>
                  Invert
                </button>
                <button
                  disabled={!undo.length}
                  onClick={() => {
                    update(undo[undo.length - 1]);
                    U(undo.slice(0, -1));
                    P([]);
                  }}
                >
                  Undo
                </button>
                <button
                  onClick={() => {
                    silence();
                    midi.current.channels.clear();
                    V(new Map());
                    last.current = [];
                    L([]);
                    change({ notes: [], seeds: "" });
                  }}
                >
                  Clear
                </button>
              </div>
              {trails.length > 0 && s.trails > 0 && (
                <small>
                  {trails
                    .map((t) => matches(t.notes, s.root)[0]?.symbol)
                    .filter(Boolean)
                    .join(" → ")}
                </small>
              )}
              {live && <button onClick={() => change({ notes })}>Capture MIDI · {notes.join(" ")}</button>}
              {generated &&
                (branches.length ? (
                  <div>
                    <button onClick={() => audition(s, branches.flat())}>Play sequence</button>
                    <button onClick={stopPreview}>Stop</button>
                    {branches.map((branch, i) => (
                      <button key={i} onClick={() => audition(s, branch)}>
                        {branch
                          .map((ns) => matches(ns, s.root)[0]?.symbol ?? ns.map((n) => fifths[pc(n)]).join("·"))
                          .join(" / ")}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p>Enter space-separated chord symbols such as Dm7 G7 Cmaj7.</p>
                ))}
            </>
          )}
        </div>
        {!flow && s.right && (
          <aside>
            <Inspector
              s={s}
              notes={notes}
              change={change}
              preview={preview}
              hear={hear}
              propose={(ns) => {
                P(ns);
                if (ns.length) hear(ns);
              }}
            />
          </aside>
        )}
      </div>
      {!flow && s.keyboard && (
        <DigitalKeyboard
          low={Math.min(48, ...notes, ...preview)}
          high={Math.max(84, ...notes, ...preview)}
          labels="c"
          states={keyStatesFrom({ target: preview, pressed: notes })}
          onPress={press}
        />
      )}
    </div>
  );
}
