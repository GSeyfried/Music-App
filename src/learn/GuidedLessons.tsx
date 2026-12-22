// Guided lessons: the module → training list (Modules view and the full-screen
// Lessons… navigator) and the coach card shown on the stage during a step.

import { useEffect, useRef, useState } from "react";
import { ContextMenu } from "../components/ui/ContextMenu";
import { HelpTip } from "../components/ui/controls";
import { setAppSetting } from "../settings/appSettings";
import type { CoachAction, CoachVerdict } from "./fundamentals/coachRules";
import { ALL_TRAININGS, firstOpenGuided, GUIDED, guidedKey, stepAt, trainingBySlug, type GuidedAt } from "./fundamentals/lessons";

export function GuidedLessons({ done, current, onOpen }: { done: readonly string[]; current: GuidedAt | null; onOpen: (at: GuidedAt) => void }) {
  const doneSet = new Set(done);
  const next = firstOpenGuided(doneSet);
  const total = ALL_TRAININGS.reduce((n, t) => n + t.steps.length, 0);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>("[data-here]")?.scrollIntoView?.({ block: "center" });
  }, []);
  const resumeAt = current ?? next;
  const [menu, setMenu] = useState<{ x: number; y: number; slug: string } | null>(null);
  const keysOf = (slug: string) => {
    const t = trainingBySlug(slug);
    return t ? t.steps.map((_, i) => guidedKey({ training: slug, step: i })) : [];
  };
  const save = (keys: Set<string>) => setAppSetting("learn.fundamentals.guidedDone", [...keys]);
  const markTraining = (slug: string, on: boolean) => {
    const keys = new Set(doneSet);
    for (const k of keysOf(slug)) on ? keys.add(k) : keys.delete(k);
    save(keys);
  };
  /** Everything before this training done; this one and later untouched. */
  const startHere = (slug: string) => {
    const keys = new Set(doneSet);
    for (const t of ALL_TRAININGS) {
      if (t.slug === slug) break;
      for (const k of keysOf(t.slug)) keys.add(k);
    }
    save(keys);
  };
  const markModule = (slug: string, on: boolean) => {
    const mod = trainingBySlug(slug)?.module;
    const keys = new Set(doneSet);
    for (const t of mod?.trainings ?? []) for (const k of keysOf(t.slug)) on ? keys.add(k) : keys.delete(k);
    save(keys);
  };
  return (
    <div className="guided" ref={list}>
      <header className="guided-head">
        <div>
          <h3>Lessons</h3>
          <p className="hint">
            {doneSet.size} of {total} steps done · every step changes a little each time you open it
            <HelpTip label="Skipping ahead" text="Already know some of it? Hover a training and press ✓ to mark it done, or right-click it › Start here to mark everything before it done. Continue then picks up from there." />
          </p>
        </div>
        {resumeAt && (
          <button type="button" className="guided-continue" onClick={() => onOpen(resumeAt)}>
            {doneSet.size ? "Continue" : "Start"}: {trainingBySlug(resumeAt.training)?.title}
            <span className="hint"> · step {resumeAt.step + 1}</span>
          </button>
        )}
      </header>
      {GUIDED.map((m) => (
        <section key={m.slug} className="guided-module" aria-label={`Module ${m.number}: ${m.title}`}>
          <h4>
            Module {m.number} · {m.title}
          </h4>
          <p className="hint">{m.intro}</p>
          <ol className="guided-trainings">
            {m.trainings.map((t) => {
              const passed = t.steps.filter((_, i) => doneSet.has(guidedKey({ training: t.slug, step: i }))).length;
              const firstOpen = t.steps.findIndex((_, i) => !doneSet.has(guidedKey({ training: t.slug, step: i })));
              const here = current?.training === t.slug || (!current && next?.training === t.slug);
              return (
                <li key={t.slug} data-here={here || undefined} onContextMenu={(e) => { e.preventDefault(); setMenu({ x: e.clientX, y: e.clientY, slug: t.slug }); }}>
                  <button
                    type="button"
                    className="guided-check"
                    aria-label={passed === t.steps.length ? `Mark ${t.title} not done` : `Mark ${t.title} done`}
                    aria-pressed={passed === t.steps.length}
                    title={passed === t.steps.length ? "Done: click to mark not done" : "Mark done (skip it)"}
                    onClick={() => markTraining(t.slug, passed !== t.steps.length)}
                  >
                    ✓
                  </button>
                  <button type="button" onClick={() => onOpen({ training: t.slug, step: Math.max(0, firstOpen) })} title={t.intro}>
                    <span className="guided-letter">{t.letter}</span>
                    <span className="guided-title">{t.title}</span>
                    <span className="guided-steps" aria-label={`${passed} of ${t.steps.length} steps done`}>
                      {t.steps.map((_, i) => (
                        <i key={i} data-done={doneSet.has(guidedKey({ training: t.slug, step: i })) || undefined} />
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {menu && (
        <ContextMenu
          label="Training"
          x={menu.x}
          y={menu.y}
          onClose={() => setMenu(null)}
          items={[
            { id: "open", label: "Open", enabled: true },
            { id: "start", label: "Start here (mark everything before as done)", enabled: true, separatorBefore: true },
            { id: "done", label: "Mark this training done", enabled: true },
            { id: "undone", label: "Mark this training not done", enabled: true },
            { id: "module", label: `Mark Module ${trainingBySlug(menu.slug)?.module.number} done`, enabled: true },
            { id: "moduleUndo", label: `Mark Module ${trainingBySlug(menu.slug)?.module.number} not done`, enabled: true },
            { id: "clear", label: "Clear all lesson progress…", enabled: doneSet.size > 0, separatorBefore: true },
          ]}
          onSelect={(id) => {
            const slug = menu.slug;
            if (id === "open") onOpen({ training: slug, step: 0 });
            else if (id === "start") startHere(slug);
            else if (id === "done") markTraining(slug, true);
            else if (id === "undone") markTraining(slug, false);
            else if (id === "module") markModule(slug, true);
            else if (id === "moduleUndo") markModule(slug, false);
            else if (id === "clear" && window.confirm("Clear every lesson tick? Your practice history stays.")) save(new Set());
          }}
        />
      )}
    </div>
  );
}

/** The teacher's card for the step in progress: what to do, then how it went and what next. */
export function GuidedCoach({
  at,
  done,
  result,
  verdict,
  applied,
  onAction,
  hasNext,
  playing = false,
  onAgain,
  onNext,
  onLeave,
}: {
  at: GuidedAt;
  done: readonly string[];
  result: { accuracy: number; good: boolean } | null;
  verdict?: CoachVerdict | null;
  applied?: string | null;
  onAction?: (a: CoachAction) => void;
  hasNext: boolean;
  playing?: boolean;
  onAgain: () => void;
  onNext: () => void;
  onLeave: () => void;
}) {
  const training = trainingBySlug(at.training);
  const step = stepAt(at);
  const [open, setOpen] = useState(true);
  // A new step or a new result opens the card again.
  useEffect(() => setOpen(true), [at.training, at.step, result]);
  // Out of the way while you play; it comes back with the result.
  useEffect(() => {
    if (playing) setOpen(false);
  }, [playing]);
  if (!training || !step) return null;
  if (!open) {
    return (
      <button type="button" className="learn-coach-mini" onClick={() => setOpen(true)} title="Show the lesson card">
        {training.module.number}{training.letter} · step {at.step + 1}/{training.steps.length}
      </button>
    );
  }
  const doneSet = new Set(done);
  return (
    <div className="learn-coach" role="note" aria-label="Lesson">
      <div className="learn-coach-head">
        <span>
          Module {training.module.number} · {training.letter}) {training.title}
        </span>
        <span className="learn-coach-dots" aria-label={`Step ${at.step + 1} of ${training.steps.length}`}>
          {training.steps.map((_, i) => (
            <i key={i} data-done={doneSet.has(guidedKey({ training: training.slug, step: i })) || undefined} data-now={i === at.step || undefined} />
          ))}
        </span>
        <button type="button" className="learn-coach-mini learn-coach-close" onClick={() => setOpen(false)} title="Hide the card (it comes back after the pass)">
          Hide
        </button>
      </div>
      {at.step === 0 && !result && <p className="hint">{training.intro}</p>}
      <p>{step.say}</p>
      {result && verdict && onAction && (
        <>
          <p className="learn-coach-said">{result.good ? step.praise ?? "" : step.tip ?? ""}</p>
          <PassCoach verdict={verdict} applied={applied} onAction={onAction} />
        </>
      )}
      {result && !verdict && (
        <div className="learn-coach-result">
          {result.good ? (
            <p>{step.free ? step.praise ?? "Nice. Keep exploring, or move on." : <>✓ {result.accuracy}%. {step.praise ?? "Well played."}</>}</p>
          ) : (
            <p>
              {result.accuracy}%. {step.tip ?? "Try it again slower: Wait for me lets you take your time."}
            </p>
          )}
        </div>
      )}
      <div className="learn-coach-actions" data-secondary={(!!result && !!verdict) || undefined}>
        <button type="button" className="learn-coach-mini" onClick={onLeave} title="Leave the lesson and keep this exercise">
          Leave lesson
        </button>
        <button type="button" className="learn-coach-mini" onClick={onAgain} title="Play this step again with new notes">
          Again
        </button>
        {hasNext && (
          <button type="button" className="learn-coach-mini" data-primary={result?.good || undefined} onClick={onNext}>
            Next step →
          </button>
        )}
      </div>
    </div>
  );
}

/** How the pass went, why, and what to do next (buttons; the first is recommended). */
export function PassCoach({ verdict, applied, onAction }: { verdict: CoachVerdict; applied?: string | null; onAction: (a: CoachAction) => void }) {
  return (
    <div className="learn-coach-result" data-grade={verdict.grade}>
      <p className="learn-coach-verdict">{verdict.headline}</p>
      {verdict.reasons.length > 0 && (
        <ul className="learn-coach-reasons">
          {verdict.reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {applied && <p className="hint">{applied}</p>}
      <div className="learn-coach-actions">
        {verdict.actions.slice(0, 4).map((a, i) => (
          <button key={a.label} type="button" className="learn-coach-mini" data-primary={i === 0 || undefined} onClick={() => onAction(a)}>
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Outside a lesson: the same feedback as a small card after each pass. */
export function FeedbackCard({ verdict, applied, onAction, onClose }: { verdict: CoachVerdict; applied?: string | null; onAction: (a: CoachAction) => void; onClose: () => void }) {
  return (
    <div className="learn-coach" role="note" aria-label="Feedback">
      <div className="learn-coach-head">
        <span>How that went</span>
        <button type="button" className="learn-coach-mini learn-coach-close" onClick={onClose}>Hide</button>
      </div>
      <PassCoach verdict={verdict} applied={applied} onAction={onAction} />
    </div>
  );
}
