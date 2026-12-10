// Draws one explanation block (text, steps, rule, staff, keyboard, listen clips, strips…).
// Shared by the side explanation panel and the Theory wiki (src/wiki/WikiPage.tsx), so every
// block kind looks and plays the same wherever it is read.

import { DigitalKeyboard } from "../instruments-ui/DigitalKeyboard";
import type { DigitalKeyState as KeyState } from "../instruments-ui/DigitalKeyboard";
import { Button } from "../components/ui/controls";
import { playPreview } from "../audio/instruments";
import { getAppSetting } from "../settings/appSettings";
import { TheoryStaff } from "../theory/TheoryStaff";
import { Term } from "./Term";
import { linkTerms } from "./glossary";
import type { ExplainBlock } from "./types";

const KEY_STATE: Record<string, KeyState> = { correct: "target", yours: "wrong", both: "correct", context: "playback" };

/**
 * Called during a render (not as a component), so term links are computed in order, once per
 * document: `seen` holds the term ids already linked (and the ones the document is about).
 */
export function renderLinkedText(text: string, seen: Set<string>, links: boolean) {
  return links ? linkTerms(text, seen).map((p, i) => (typeof p === "string" ? p : <Term key={i} id={p.termId}>{p.text}</Term>)) : text;
}

export function renderExplainBlock(block: ExplainBlock, seen: Set<string>, links: boolean) {
  const linked = (text: string) => renderLinkedText(text, seen, links);
  switch (block.kind) {
    case "text":
      return <p className="explain-text">{linked(block.text)}</p>;
    case "rule":
      return <p className="explain-rule"><span aria-hidden="true">Rule · </span>{linked(block.text)}</p>;
    case "mnemonic":
      return <p className="explain-mnemonic"><span aria-hidden="true">Remember · </span>{linked(block.text)}</p>;
    case "steps":
      return (
        <ol className="explain-steps">
          {block.steps.map((s, i) => <li key={i}>{linked(s)}</li>)}
        </ol>
      );
    case "compare":
      return (
        <div className="explain-compare">
          <div data-side="yours"><span>You chose</span><strong>{block.yours.label}</strong>{block.yours.detail && <small>{block.yours.detail}</small>}</div>
          <div data-side="correct"><span>Answer</span><strong>{block.correct.label}</strong>{block.correct.detail && <small>{block.correct.detail}</small>}</div>
        </div>
      );
    case "keyboard": {
      const midis = block.marks.map((m) => m.midi);
      const low = block.low ?? Math.min(...midis) - 3;
      const high = block.high ?? Math.max(...midis) + 3;
      const states = new Map<number, KeyState>(block.marks.map((m) => [m.midi, KEY_STATE[m.role]]));
      return (
        <figure className="explain-figure">
          <DigitalKeyboard low={Math.min(low, high - 12)} high={high} states={states} labels="all" label={block.caption ?? "Keyboard diagram"} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
          {block.marks.some((m) => m.role === "yours") && (
            <p className="explain-legend"><span data-role="correct">answer</span><span data-role="yours">your choice</span><span data-role="both">both</span></p>
          )}
        </figure>
      );
    }
    case "staff":
      return (
        <figure className="explain-figure">
          <TheoryStaff pitches={block.pitches} simultaneous={block.simultaneous} clef={block.clef ?? (getAppSetting("practice.theory.clef") === "bass" ? "bass" : "treble")} names label={block.caption ?? "Staff diagram"} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case "listen": {
      const step = getAppSetting("practice.theory.melodicStepMs");
      type Clip = { midis: number[]; simultaneous: boolean; beats?: number[] };
      const clipNotes = (clip: Clip, at: number) => {
        if (clip.simultaneous) return clip.midis.map((midi) => ({ midi, start: at, duration: 1.2 }));
        let t = 0;
        return clip.midis.map((midi, i) => {
          const len = clip.beats?.[i] ?? 1;
          const note = { midi, start: at + (t * step) / 1000, duration: (len * step * 0.9) / 1000 };
          t += len;
          return note;
        });
      };
      const length = (clip: Clip) => (clip.simultaneous ? 1.4 : (clip.beats ? clip.beats.reduce((a, b) => a + b, 0) : clip.midis.length) * 0.45 + 0.3);
      const playAll = () => {
        let at = 0;
        const notes = block.clips.flatMap((clip) => {
          const n = clipNotes(clip, at);
          at += length(clip) + 0.4;
          return n;
        });
        playPreview(notes);
      };
      return (
        <figure className="explain-figure">
          <div className="explain-listen" role="group" aria-label={block.caption ?? "Listen"}>
            {block.clips.map((clip, i) => (
              <Button key={i} size="sm" variant="outline" icon="play" data-role={clip.role} title={`Play ${clip.label}`} onPress={() => playPreview(clipNotes(clip, 0))}>
                {clip.label}
              </Button>
            ))}
            {block.clips.length > 1 && <Button size="sm" variant="ghost" icon="play" title="Play them one after the other" onPress={playAll}>One after the other</Button>}
          </div>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    }
    case "strip":
      return (
        <figure className="explain-figure">
          <div className="explain-strip" role="img" aria-label={`${block.cells.join(", ")}${block.gaps ? `; steps ${block.gaps.join(" ")}` : ""}`}>
            {block.cells.map((c, i) => (
              <span key={i} className="explain-strip-item">
                <span className="explain-strip-cell" data-hl={block.highlight?.includes(i) || undefined} data-role={block.marks?.find((m) => m.index === i)?.role}>
                  {c}
                  {block.marks?.find((m) => m.index === i) && <small className="explain-strip-tag">{block.marks.find((m) => m.index === i)!.role === "correct" ? "answer" : "yours"}</small>}
                </span>
                {block.gaps && i < block.cells.length - 1 && <span className="explain-strip-gap">{block.gaps[i] ?? ""}</span>}
              </span>
            ))}
          </div>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
  }
}
