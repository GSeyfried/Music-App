// The Modules view of Play along: Fundamentals: the guided course (units in
// teaching order, lessons ticked off, Continue / Resume) and, below it, the
// full library of modules. Nothing is locked; order is a recommendation.

import { useEffect, useRef } from "react";
import { Button } from "../components/ui/controls";
import { TONIC_NAMES, SCALE_LABELS } from "../practice/scales";
import {
  COURSE,
  FUNDAMENTALS_MODULES,
  FUNDAMENTALS_REGISTRY,
  getFundamentalsDefinition,
  LESSON_DONE_ACCURACY,
  unitReviewId,
  unitTestId,
  type CourseLesson,
  type FundamentalsProgress,
  type RecentEntry,
} from "./fundamentals";

const MASTERY_LABEL = { introduced: "Introduced", developing: "Developing", fluent: "Fluent", integrated: "Integrated" } as const;
const STAGE_LABEL = { learn: "Learn", drill: "Drill", test: "Test", integrate: "Integrate" } as const;

export interface CourseProps {
  progress: FundamentalsProgress;
  currentId: string;
  onOpen: (lesson: CourseLesson) => void;
  onResume: (entry: RecentEntry) => void;
}

/** Done = one pass at or above LESSON_DONE_ACCURACY. */
export function doneSet(progress: FundamentalsProgress): Set<string> {
  return new Set(progress.history.filter((h) => h.accuracy >= LESSON_DONE_ACCURACY).map((h) => h.exerciseId));
}

/** Every course step in order: lessons, then the unit test and review. */
export function courseSteps(): CourseLesson[] {
  return COURSE.flatMap((u, i) => [...u.lessons, { id: unitTestId(u.slug) }, ...(i > 0 ? [{ id: unitReviewId(u.slug) }] : [])]);
}

/** The first step not done yet. */
export function upNext(progress: FundamentalsProgress): CourseLesson | null {
  const done = doneSet(progress);
  return courseSteps().find((s) => !done.has(s.id)) ?? null;
}

/** The course step after `id` (for "Next lesson"). */
export function stepAfter(id: string): CourseLesson | null {
  const steps = courseSteps();
  const i = steps.findIndex((s) => s.id === id);
  return i >= 0 ? steps[i + 1] ?? null : null;
}

const keyText = (l: CourseLesson) => (l.tonic === undefined ? "" : `${TONIC_NAMES[l.tonic]} ${l.scaleKind ? SCALE_LABELS[l.scaleKind].toLowerCase() : ""}`.trim());

export function FundamentalsCourse({ progress, currentId, onOpen, onResume }: CourseProps) {
  const done = doneSet(progress);
  const next = upNext(progress);
  const steps = courseSteps();
  const doneCount = steps.filter((s) => done.has(s.id)).length;
  const recent = progress.recent.find((r) => getFundamentalsDefinition(r.exerciseId));
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    root.current?.querySelector<HTMLElement>("[data-next]")?.scrollIntoView?.({ block: "center" });
  }, []);
  const title = (id: string) => getFundamentalsDefinition(id)?.title ?? id;

  return (
    <div className="fundamentals-course" ref={root} aria-label="Fundamentals course">
      <header className="fundamentals-course-top">
        <div>
          <strong>Piano course</strong>
          <span className="hint"> · {doneCount} of {steps.length} done</span>
          <div className="fundamentals-bar" aria-hidden><span style={{ width: `${(100 * doneCount) / steps.length}%` }} /></div>
        </div>
        <span className="fundamentals-actions">
          {next && (
            <Button size="sm" variant="solid" onPress={() => onOpen(next)} title="The next lesson you have not passed yet">
              Continue: {title(next.id)}
            </Button>
          )}
          {recent && (
            <Button size="sm" variant="outline" onPress={() => onResume(recent)} title="Back to the exercise you played last, in the same key">
              Resume: {title(recent.exerciseId)} · {TONIC_NAMES[recent.tonic]}
            </Button>
          )}
        </span>
      </header>

      <ol className="fundamentals-units">
        {COURSE.map((unit, u) => {
          const ids = [...unit.lessons.map((l) => l.id), unitTestId(unit.slug), ...(u > 0 ? [unitReviewId(unit.slug)] : [])];
          const unitDone = ids.filter((id) => done.has(id)).length;
          const rows: CourseLesson[] = [...unit.lessons, { id: unitTestId(unit.slug) }, ...(u > 0 ? [{ id: unitReviewId(unit.slug) }] : [])];
          return (
            <li key={unit.slug} className="fundamentals-unit">
              <h3>
                Unit {u + 1} · {unit.title} <span className="hint">{unitDone}/{ids.length}</span>
              </h3>
              <p className="hint">{unit.goal}</p>
              <ol className="fundamentals-lessons">
                {rows.map((l, i) => {
                  const d = getFundamentalsDefinition(l.id);
                  if (!d) return null;
                  const isTest = d.module === 0;
                  const state = done.has(l.id) ? "done" : next?.id === l.id ? "next" : "todo";
                  const mastery = progress.concepts[l.id]?.mastery;
                  return (
                    <li key={`${l.id}-${i}`} data-next={state === "next" || undefined} data-current={l.id === currentId || undefined} className={`fundamentals-lesson is-${state}${isTest ? " is-test" : ""}`}>
                      <button type="button" onClick={() => onOpen(l)}>
                        <span className="fundamentals-lesson-mark" aria-label={state === "done" ? "Done" : state === "next" ? "Up next" : "Not done"}>
                          {state === "done" ? "✓" : state === "next" ? "▶" : isTest ? "★" : "○"}
                        </span>
                        <span className="fundamentals-lesson-title">{d.title}</span>
                        <span className="hint">
                          {isTest ? "Test" : `${d.category} · ${STAGE_LABEL[d.stage]}`}
                          {keyText(l) ? ` · ${keyText(l)}` : ""}
                          {mastery ? ` · ${MASTERY_LABEL[mastery]}` : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>

      <section className="fundamentals-library" aria-label="All modules">
        <h3>All modules</h3>
        <p className="hint">Every exercise by topic. Each module ends with a test of the module, a test of everything up to it, and a random mix.</p>
        {FUNDAMENTALS_MODULES.map((m) => {
          const list = FUNDAMENTALS_REGISTRY.filter((d) => d.module === m.module);
          const passed = list.filter((d) => done.has(d.id)).length;
          return (
            <details key={m.id} className="fundamentals-module" open={list.some((d) => d.id === currentId) || undefined}>
              <summary>
                {m.label} <span className="hint">{passed}/{list.length}</span>
              </summary>
              <ol className="fundamentals-lessons">
                {list.map((d) => (
                  <li key={d.id} data-current={d.id === currentId || undefined} className={`fundamentals-lesson is-${done.has(d.id) ? "done" : "todo"}${d.spec.kind === "mix" ? " is-test" : ""}`}>
                    <button type="button" onClick={() => onOpen({ id: d.id })}>
                      <span className="fundamentals-lesson-mark">{done.has(d.id) ? "✓" : d.spec.kind === "mix" ? "★" : "○"}</span>
                      <span className="fundamentals-lesson-title">{d.title}</span>
                      <span className="hint">{STAGE_LABEL[d.stage]}{progress.concepts[d.id] ? ` · ${MASTERY_LABEL[progress.concepts[d.id].mastery]}` : ""}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </details>
          );
        })}
      </section>
    </div>
  );
}
