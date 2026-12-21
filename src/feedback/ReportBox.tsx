// The quick report box (⌘B or the top-bar bug button): type a note, press
// Enter, done. The page you were on is attached automatically (./report.ts).

import { useEffect, useRef, useState } from "react";
import { Button, Kbd } from "../components/ui/controls";
import { Popover } from "../components/ui/Popover";
import { useUi, type Overlay } from "../components/UiContext";
import { useEngineStore } from "../engine/EngineContext";
import { BUILD_INFO } from "../lib/buildInfo";
import { NAV_TAB_LABELS } from "../nav/NavBar";
import { useNavStore } from "../nav/NavContext";
import { useProjectStore } from "../project/ProjectContext";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import {
  buildReport,
  controlLabel,
  recentClicks,
  reportSummary,
  submitReport,
  trackRecentClicks,
  visibleHeadings,
  type ReportInput,
} from "./report";
import "./report.css";

const reportAnchor = () => ({ x: Math.max(8, window.innerWidth - 480), y: 56 });

/** Everything but the note, read at the moment the box opens. */
type Snapshot = Omit<ReportInput, "note" | "now">;

export function ReportBox() {
  const ui = useUi();
  const nav = useNavStore();
  const engine = useEngineStore();
  const projects = useProjectStore();
  const open = ui.overlay === "report";
  const submitKey = useAppSetting("feedback.submitKey");
  const keepOpen = useAppSetting("feedback.keepOpen");
  const clickLimit = useAppSetting("feedback.recentClicks");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  useEffect(() => trackRecentClicks(clickLimit), [clickLimit]);

  // The panel that was open before this box replaced it.
  const lastOverlay = useRef<Overlay>(null);
  useEffect(() => {
    if (ui.overlay !== "report") lastOverlay.current = ui.overlay;
  }, [ui.overlay]);

  useEffect(() => {
    if (!open) return;
    const { active, stacks } = nav.getSnapshot();
    const state = engine.getSnapshot();
    const project = projects.getSnapshot().project;
    setSnapshot({
      tab: active,
      tabLabel: NAV_TAB_LABELS[active],
      stack: stacks[active],
      overlay: lastOverlay.current,
      headings: visibleHeadings(),
      focused: document.activeElement && document.activeElement !== document.body ? controlLabel(document.activeElement) : null,
      engine: state.transportKind,
      capturing: state.status.capturing,
      project: project ? project.name || "Untitled" : null,
      unsavedChanges: Boolean(project?.unsavedChanges),
      selectedTrack: active === "studio" ? ui.selectedTrack + 1 : null,
      theme: String(getAppSetting("theme.mode")),
      window: { width: window.innerWidth, height: window.innerHeight },
      build: BUILD_INFO,
      recentClicks: getAppSetting("feedback.recentClicks") > 0 ? recentClicks() : [],
    });
    setError(null);
    setSent(0);
    // Read once per opening: the report describes the page as it was when ⌘B was pressed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open || !snapshot) return null;
  const preview = buildReport({ ...snapshot, note });
  const close = () => ui.setOverlay(null);

  const send = async () => {
    if (!note.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { savedTo } = await submitReport(buildReport({ ...snapshot, note }));
      engine.pushInfo(savedTo ? "Report saved" : "Report saved in this browser (not the desktop app)");
      setNote("");
      setSent((n) => n + 1);
      if (!keepOpen) close();
    } catch (e) {
      setError(e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e));
    } finally {
      setBusy(false);
    }
  };

  const sendKeys = submitKey === "enter" ? ["Enter"] : ["⌘", "Enter"];
  return (
    <Popover label="Report a bug or note" anchor={reportAnchor()} onClose={close} className="report-box" width={460}>
      <form
        className="report-form"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <textarea
          data-autofocus
          aria-label="What's wrong or what should change?"
          placeholder="What's wrong or what should change?"
          rows={4}
          value={note}
          onChange={(event) => setNote(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            const mod = event.metaKey || event.ctrlKey;
            if (submitKey === "enter" ? !event.shiftKey : mod) {
              event.preventDefault();
              void send();
            }
          }}
        />
        <details className="report-context">
          <summary title="Saved with the note">{reportSummary(preview)}</summary>
          <dl>
            <dt>Page</dt>
            <dd>{preview.view.breadcrumb}</dd>
            {preview.view.pages.some((p) => p.params) && (
              <>
                <dt>Page params</dt>
                <dd>{preview.view.pages.map((p) => p.params).filter(Boolean).join(" · ")}</dd>
              </>
            )}
            {preview.view.overlay && (
              <>
                <dt>Open panel</dt>
                <dd>{preview.view.overlay}</dd>
              </>
            )}
            {preview.view.headings.length > 0 && (
              <>
                <dt>Headings</dt>
                <dd>{preview.view.headings.join(" · ")}</dd>
              </>
            )}
            {preview.recentClicks.length > 0 && (
              <>
                <dt>Last clicks</dt>
                <dd>{preview.recentClicks.join(" → ")}</dd>
              </>
            )}
            <dt>App</dt>
            <dd>
              {preview.app.engine} engine{preview.app.capturing ? ", input on" : ""}
              {preview.app.project ? `, project “${preview.app.project}”` : ""}
              {preview.app.selectedTrack ? `, track ${preview.app.selectedTrack}` : ""}, {preview.app.window.width}×{preview.app.window.height}
            </dd>
            <dt>Build</dt>
            <dd>
              {preview.build.commit}
              {preview.build.dirty ? "+" : ""} ({preview.build.branch})
            </dd>
          </dl>
        </details>
        {error && (
          <p className="report-error" role="alert">
            Not saved: {error}
          </p>
        )}
        <div className="report-actions">
          <span className="report-hint">
            {sent > 0 ? `${sent} sent · ` : ""}
            <Kbd keys={sendKeys} /> to send
          </span>
          <Button variant="ghost" size="sm" onPress={close}>
            Cancel
          </Button>
          <Button variant="solid" size="sm" disabled={!note.trim() || busy} onPress={() => void send()}>
            Send
          </Button>
        </div>
      </form>
    </Popover>
  );
}
