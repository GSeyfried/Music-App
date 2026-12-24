import { Fragment, useEffect, useRef } from "react";
import { onAppMenu } from "./engine/bridge";
import { useThemeEffects } from "./settings/useThemeEffects";
import { useAnalysisWhenNeeded } from "./settings/useAnalysisWhenNeeded";
import { useMicWhenNeeded } from "./settings/useMicWhenNeeded";
import { useNoiseConfigSync } from "./noise/useNoise";
import { useReferenceA4Sync } from "./settings/useReferenceA4Sync";
import { Alerts, EngineModeBanner, MicPermissionBanner, Toasts } from "./components/Alerts";
import { MidiIndicator } from "./components/HardwarePanels";
import { InputCluster } from "./components/InputControls";
import { AdvancedSettings, SettingsSheet } from "./components/SettingsSheet";
import { ExplainProvider } from "./explain/ExplainContext";
import { ExplainPanel } from "./explain/ExplainPanel";
import { ShortcutSheet, useLiveShortcuts } from "./components/Shortcuts";
import { TrackInspector } from "./components/TrackInspector";
import { UiProvider, useUi } from "./components/UiContext";
import { Button } from "./components/ui/controls";
import { EngineProvider, useEngineActions, useEngineState, useEngineStore } from "./engine/EngineContext";
import { studioStopOnEnter } from "./practice/studioHandoff";
import { getAppSetting } from "./settings/appSettings";
import type { EngineClient } from "./engine/client";
import { shortcutKeys } from "./lib/shortcuts";
import { PracticeLab } from "./workspaces/PracticeLab";
import { Studio } from "./workspaces/Studio";
import { Produce } from "./produce/Produce";
import { Study } from "./study/Study";
import { LibraryTab } from "./library/LibraryTab";
import { NAV_TAB_LABELS, NavBar } from "./nav/NavBar";
import { NavProvider, useNav } from "./nav/NavContext";
import type { NavStore, NavTab } from "./nav/navStore";
import { persistLastActivity } from "./nav/lastActivity";
import { useActivePage } from "./nav/usePageNeeds";
import { useAppSetting } from "./settings/appSettings";
import { ProjectProvider, useProject } from "./project/ProjectContext";
import { ProjectPanel } from "./project/ProjectPanel";
import { GlobalSearch } from "./nav/SearchPopover";
import { ReportBox } from "./feedback/ReportBox";

// Internal ids stay as they were (saved layouts and settings keep working);
// only the labels changed (docs/projects/navigation/README.md). The tab text
// is drawn in capitals by CSS (.tab), so the accessible names stay readable
// words ("Play", not "P-L-A-Y"). Tabs are grouped Make │ Train │ shared
// (docs/projects/navigation/COHESION.md); the separators are decorative.
// Pocket is its own iOS app (src/PocketApp.tsx), not a desktop workspace.
type TabGroup = "make" | "train" | "shared";

// Practice and Games are one tab since REQUESTS #20 (Sing / Play / Read views on its hub).
const TABS: { id: NavTab; label: string; group: TabGroup }[] = [
  { id: "studio", label: NAV_TAB_LABELS.studio, group: "make" },
  { id: "produce", label: NAV_TAB_LABELS.produce, group: "make" },
  { id: "practice", label: NAV_TAB_LABELS.practice, group: "train" },
  { id: "study", label: NAV_TAB_LABELS.study, group: "train" },
  { id: "library", label: NAV_TAB_LABELS.library, group: "shared" },
];

/** Tabs that are one tool with no pages (never show the sub-bar). */
const NO_PAGES: readonly NavTab[] = ["studio", "produce"];

function EngineBadge() {
  const kind = useEngineState((s) => s.transportKind);
  const label = kind === "native" ? "Native engine" : kind === "mock" ? "Simulated" : "No engine";
  return (
    <span className="engine-badge" data-kind={kind} role="status">
      {label}
    </span>
  );
}

function Shell() {
  const { store: nav, snapshot } = useNav();
  const workspace = snapshot.active;
  const engineStore = useEngineStore();
  const { sendLooper } = useEngineActions();
  const active = useActivePage();
  const selectTab = (id: NavTab) => {
    if (id === workspace && !getAppSetting("nav.retapTabGoesToHub")) return;
    nav.selectTab(id);
  };
  // Entering a page that says stopStudio (any Practice page) from one that doesn't.
  const stopStudio = active.needs.stopStudio;
  const wasStopping = useRef(stopStudio);
  useEffect(() => {
    if (stopStudio && !wasStopping.current) {
      const stop = studioStopOnEnter(engineStore.getSnapshot().looper, getAppSetting("practice.stopStudioOnEnter"));
      if (stop) sendLooper(stop);
    }
    wasStopping.current = stopStudio;
  }, [stopStudio, engineStore, sendLooper]);
  useEffect(() => persistLastActivity(nav), [nav]);
  const group = TABS.find((t) => t.id === workspace)?.group ?? "make";
  const densityMake = useAppSetting("ui.density.make");
  const densityTrain = useAppSetting("ui.density.train");
  const density = group === "make" ? densityMake : densityTrain;
  const showNavBar = !NO_PAGES.includes(workspace) && snapshot.stacks[workspace].length > 0;
  const ui = useUi();
  const project = useProject((state) => state.project);
  const projectName = project?.name || "Untitled";
  const projectLabel = project?.unsavedChanges ? `${projectName} · Unsaved` : projectName;
  // PRODUCE has its own keyboard map (useProduceShortcuts in src/produce/Produce.tsx).
  useLiveShortcuts(active.needs.liveKeys);
  useThemeEffects();
  useAnalysisWhenNeeded(active.needs.analysis);
  useMicWhenNeeded(workspace, active.needs.mic, active.needs.micReason);
  useNoiseConfigSync();
  useReferenceA4Sync();
  const showReportButton = useAppSetting("feedback.showButton");
  const { setOverlay } = ui;
  useEffect(() => onAppMenu((id) => id === "settings" && setOverlay("settings")), [setOverlay]);
  return (
    <div className="app">
      <header className="topbar">
        <span className="brand" aria-label="VoiceLoop">
          <span className="brand-mark" aria-hidden="true" />
          VoiceLoop
        </span>
        <nav role="tablist" aria-label="Workspace" className="tabs">
          {TABS.map((w, i) => (
            <Fragment key={w.id}>
              {i > 0 && TABS[i - 1].group !== w.group && <span className="tab-sep" aria-hidden="true" />}
              <button
                type="button"
                role="tab"
                aria-selected={workspace === w.id}
                className={workspace === w.id ? "tab is-on" : "tab"}
                data-group={w.group}
                onClick={() => selectTab(w.id)}
              >
                {w.label}
              </button>
            </Fragment>
          ))}
        </nav>
        <div className="topbar-end">
          <Button
            variant="ghost"
            icon="more"
            className="project-trigger"
            aria-label={`Project: ${projectName}${project?.unsavedChanges ? ", unsaved changes" : ""}. Open project, import, and export`}
            onPress={() => ui.setOverlay("project")}
          >
            <span className="project-trigger-name">{projectLabel}</span>
          </Button>
          <EngineBadge />
          <MidiIndicator />
          <InputCluster />
          {showReportButton && (
            <Button
              variant="ghost"
              icon="bug"
              aria-label="Report a bug or note (saved with this page)"
              className="hide-coarse"
              shortcut={shortcutKeys("report")}
              onPress={() => ui.setOverlay(ui.overlay === "report" ? null : "report")}
            />
          )}
          <Button
            variant="ghost"
            icon="keyboard"
            aria-label="Keyboard shortcuts"
            className="hide-coarse"
            shortcut={shortcutKeys("help")}
            onPress={() => ui.setOverlay("help")}
          />
          <Button
            variant="ghost"
            icon="settings"
            aria-label="Settings and diagnostics"
            shortcut={shortcutKeys("settings")}
            onPress={() => ui.setOverlay("settings")}
          />
        </div>
      </header>
      <EngineModeBanner />
      <MicPermissionBanner />
      <Alerts />
      {showNavBar && <NavBar tab={workspace} />}
      <main data-group={group === "make" ? "make" : "train"} data-density={density}>
        {workspace === "studio" ? (
          <Studio />
        ) : workspace === "produce" ? (
          <Produce onOpenPlay={() => nav.selectTab("studio")} />
        ) : workspace === "practice" ? (
          <PracticeLab />
        ) : (
          workspace === "study" ? <Study /> : <LibraryTab />
        )}
      </main>
      <Toasts />
      <SettingsSheet />
      <AdvancedSettings />
      <ShortcutSheet />
      <GlobalSearch />
      <ReportBox />
      <TrackInspector />
      <ProjectPanel />
      <ExplainPanel />
    </div>
  );
}

/** `nav`: an outside nav store (tests); by default App makes its own. */
export default function App({ client, nav }: { client?: EngineClient; nav?: NavStore }) {
  return (
    <EngineProvider client={client}>
      <ProjectProvider>
        <UiProvider>
          <ExplainProvider>
          <NavProvider store={nav} options={{ initialTab: location.hash.startsWith("#study=") ? "study" : undefined, tabOpensTo: () => getAppSetting("nav.tabOpensTo") }}>
            <Shell />
          </NavProvider>
          </ExplainProvider>
        </UiProvider>
      </ProjectProvider>
    </EngineProvider>
  );
}
