import {
  base,
  chord,
  classes,
  fifths,
  intervals,
  matches,
  nearest,
  pc,
  pitch,
  scaleOf,
  scales,
  type Scene,
} from "./music";
import { CHORD_CATALOG } from "../library/generatedChordCatalog";
import { formatName, intervalName, keyFifthsOf, midiOf, intervalAbove } from "../music/spelling";
import { SCALE_LABELS } from "../practice/scales";
import { scaleChords } from "../wiki/scaleChords";
import { openPracticeLink } from "../wiki/practiceLinks";
import { useNavStore } from "../nav/NavContext";
import { rootString } from "../theory/chordSources";
import { isChordRoot } from "../library/chords";

export function Inspector({
  s,
  notes,
  change,
  preview,
  hear,
  propose,
}: {
  s: Scene;
  notes: number[];
  change: (p: Partial<Scene>) => void;
  preview: number[];
  hear: (ns: number[]) => void;
  propose: (ns: number[]) => void;
}) {
  const nav = useNavStore();
  const options = matches(notes, s.root),
    c = options[0],
    root = c?.ref.root ?? s.root;
  const pcs = classes(notes),
    scale = scaleOf(s.key, s.scale),
    diatonic = scaleChords(scale);
  const minor = s.scale === "naturalMinor";
  const signature = keyFifthsOf(pitch(s.key), minor ? "minor" : "major");
  const bass = pc(notes[0]),
    inversion = c?.tones.findIndex((t) => pc(t.midi) === bass);
  const d = notes[1] - notes[0];
  const interval = intervals[d];
  const scaleMatch = scale.length === pcs.length && scale.every((p) => pcs.includes(pc(midiOf(p))));
  const topic = scaleMatch
    ? "scales"
    : notes.length === 2
      ? "intervals"
      : c
        ? "chords"
        : notes.length > 2
          ? "scales"
          : "notes";
  const extensions = CHORD_CATALOG.filter(
    (def) =>
      def.pitchClasses.length > pcs.length &&
      def.pitchClasses.length <= pcs.length + 2 &&
      pcs.every((p) => def.pitchClasses.some((n) => pc(n + base(root)) === p)),
  );
  function choice(id: string, r: string, reason: string) {
    const target = chord(r, id);
    const add = target.tones.filter((t) => !pcs.includes(pc(t.midi)));
    const next =
      reason === "Add" ? [...notes, ...add.map((t) => t.midi)].sort((a, b) => a - b) : nearest(notes, target.midis);
    return (
      <button key={id + r} onClick={() => propose(next)}>
        {reason} {reason === "Add" && add.map((t) => t.label.replace(/\d/g, "")).join(" ")} → {target.symbol}
      </button>
    );
  }
  const dominant = fifths[pc(base(root) + 7)];
  return (
    <>
      {s.source && <small>{s.source}</small>}
      {s.showChord && (
        <>
          <h2>
            {c?.symbol ??
              (scaleMatch
                ? s.key + " " + SCALE_LABELS[s.scale as keyof typeof SCALE_LABELS]
                : notes.length === 2 && interval
                  ? intervalName(interval)
                  : pcs.map((n) => fifths[n]).join(" · ") || "Play a note")}
          </h2>
          {c && (
            <p>
              {c.name} · {inversion ? "Inversion " + inversion : "Root position"}
            </p>
          )}
          {notes.length > 0 && (
            <p>
              Bass {fifths[bass]} · MIDI {notes.join(" ")}
            </p>
          )}
          {options.slice(1).map((o) => (
            <button key={o.symbol} onClick={() => change({ root: o.ref.root })}>
              Also {o.symbol}
            </button>
          ))}
        </>
      )}
      {s.formula && c && (
        <p>
          {c.tones.map((t) => t.label).join(" · ")}
          <br />
          {c.definition.degrees.join(" – ")}
          <br />
          {c.definition.semitoneIntervals.join(" · ")} semitones
        </p>
      )}
      {s.formula && notes.length === 2 && interval && (
        <p>
          {intervalName(interval)} · {d} semitones · {Number(interval[1]) - 1} letter steps · inverts to{" "}
          {intervalName(d === 6 ? "d5" : intervals[12 - d])}
          {d === 6 && " · enharmonic diminished fifth"}
          <br />
          {formatName(pitch(root))} – {formatName(intervalAbove(pitch(root), interval)!)}
        </p>
      )}
      {preview.length > 0 && (
        <div>
          <p>Preview · {matches(preview, root)[0]?.symbol ?? preview.join(" ")}</p>
          <button onClick={() => hear(notes)}>Before</button>
          <button onClick={() => hear(preview)}>After</button>
          <button
            onClick={() => {
              change({ notes: preview, root: matches(preview, root)[0]?.ref.root ?? root });
              propose([]);
            }}
          >
            Apply
          </button>
          <button onClick={() => propose([])}>Cancel</button>
        </div>
      )}
      {s.extensions && c && (
        <details open>
          <summary>Extend this harmony</summary>
          {extensions.map((def) => choice(def.id, root, "Add"))}
          <p>Preview adds tones while retaining your voicing.</p>
        </details>
      )}
      {c && (
        <details>
          <summary>Related harmony</summary>
          {choice(c.definition.id.startsWith("minor") ? "major" : "minor", root, "Parallel")}
          {choice("dominant-7", dominant, "V7 of " + root)}
          {choice("dominant-7", fifths[pc(base(root) + 1)], "Tritone substitute for " + dominant + "7")}
          {choice("minor", fifths[pc(base(s.key) + 5)], "iv from parallel minor")}
          <p>
            V7 can resolve to {root}. Its substitute shares the guide tones. Equal-size chords minimize total semitone
            movement.
          </p>
        </details>
      )}
      {s.relationships && (
        <details open>
          <summary>
            {s.key} · {SCALE_LABELS[s.scale as keyof typeof SCALE_LABELS]}
          </summary>
          <p>
            {scale.map(formatName).join(" · ")}
            <br />
            {scale
              .map((p, i) => pc(midiOf(scale[(i + 1) % scale.length]) - midiOf(p)))
              .map((n) => (n === 2 ? "W" : n === 1 ? "H" : n))
              .join(" – ")}
          </p>
          {(minor || s.scale === "major") && signature !== null && (
            <p>
              {Math.abs(signature)} {signature < 0 ? "flats" : "sharps"} · Relative{" "}
              <button
                onClick={() =>
                  change({ key: fifths[pc(base(s.key) + (minor ? 3 : 9))], scale: minor ? "major" : "naturalMinor" })
                }
              >
                {fifths[pc(base(s.key) + (minor ? 3 : 9))]} {minor ? "major" : "minor"}
              </button>
            </p>
          )}
          {[...diatonic, ...scaleChords(scale, true)].map((t) => {
            const r = rootString(t.pitches[0]);
            return (
              <button
                key={t.numeral}
                aria-pressed={c?.symbol === t.symbol}
                onClick={() =>
                  change({ notes: nearest(notes, t.midis), root: isChordRoot(r) ? r : fifths[pc(t.midis[0])] })
                }
              >
                {t.numeral} {t.symbol}
              </button>
            );
          })}
          <p>Scales containing these notes</p>
          {scales
            .filter((k) => pcs.every((n) => scaleOf(root, k).some((p) => pc(midiOf(p)) === n)))
            .map((k) => (
              <button key={k} onClick={() => change({ key: root, scale: k })}>
                {root} {SCALE_LABELS[k]}
              </button>
            ))}
        </details>
      )}
      <button
        onClick={() =>
          openPracticeLink(nav, {
            label: "Practice",
            to: "theory",
            topic,
            params: c ? { chords: "chord", root, definitionId: c.definition.id } : undefined,
          })
        }
      >
        Practice {c?.symbol ?? topic}
      </button>
    </>
  );
}
