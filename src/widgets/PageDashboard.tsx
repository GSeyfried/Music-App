// The page dashboard (REQUESTS #6 "dashboard esc items"): Esc with nothing
// open (nav.escAction = dashboard), or the page's Page button. One compact
// popover listing the page's widgets (show/hide, go to, settings, move), the
// page's settings, and the page's keys, with Back and Reset layout.

import { usePageShortcutGroups } from "../lib/pageShortcuts";
import { useAppSetting } from "../settings/appSettings";
import { Button, Kbd } from "../components/ui/controls";
import { Popover, type PopoverAnchor } from "../components/ui/Popover";
import { useUiOptional } from "../components/UiContext";
import { useOptionalNavStore } from "../nav/NavContext";
import { useWidgets } from "./context";
import { PageSettingsBody } from "./PageSettings";
import type { PageWidgetDecl } from "./pageWidgets";

interface Row {
  id: string;
  label: string;
  blurb?: string;
  mounted: boolean;
  hasSettings: boolean;
  locked?: string;
}

export function PageDashboard({ anchor, onClose }: { anchor: PopoverAnchor; onClose: () => void }) {
  const w = useWidgets();
  const nav = useOptionalNavStore();
  const ui = useUiOptional();
  const groups = usePageShortcutGroups();
  const showKeys = useAppSetting("widgets.dashboard.showShortcuts");
  const inlineSettings = useAppSetting("widgets.dashboard.showSettings");
  const declared = new Map<string, PageWidgetDecl>((w.decl?.widgets ?? []).map((d) => [d.id, d]));
  const rows: Row[] = w.layout.order
    .map((id): Row | null => {
      const reg = w.registered.find((r) => r.id === id);
      const d = declared.get(id);
      // Optional widgets come and go with a mode; list them while they are on the page or hidden.
      if (!reg && d?.optional && !w.layout.hidden.includes(id)) return null;
      if (!reg && !d) return null;
      return { id, label: reg?.label ?? d?.label ?? id, blurb: d?.blurb, mounted: !!reg, hasSettings: reg ? reg.hasSettings : (d?.settings?.length ?? 0) > 0, locked: reg?.locked };
    })
    .filter((r): r is Row => r !== null);
  const pageKeys = groups.filter((g) => g.title !== "Widgets" && g.list.length > 0);
  const { ids, extra, open } = w.pageSettings;
  const hasPageSettings = ids.length > 0 || !!extra || !!open;
  const canGoBack = !!nav?.current();

  return (
    <Popover label={`${w.title} dashboard`} anchor={anchor} onClose={onClose} className="widget-settings page-dashboard" width={380}>
      <div className="popover-panel">
        <div className="popover-head" data-popover-drag>
          <strong>{w.title}</strong>
          <Button size="sm" variant="ghost" icon="close" aria-label="Close" onPress={onClose} />
        </div>

        <section aria-label="Widgets" className="dash-section">
          <h3 className="dash-heading">Widgets</h3>
          <ul className="dash-widgets">
            {rows.map((r) => {
              const hidden = w.layout.hidden.includes(r.id);
              return (
                <li key={r.id} className="dash-widget" data-hidden={hidden || undefined}>
                  <label className="dash-toggle" title={r.locked}>
                    <input type="checkbox" checked={!hidden} disabled={!!r.locked} aria-label={`Show ${r.label}`} onChange={(e) => w.setHidden(r.id, !e.currentTarget.checked)} />
                    <span className="dash-name">
                      {r.label}
                      {r.blurb && <span className="hint dash-blurb">{r.blurb}</span>}
                      {!r.mounted && !hidden && <span className="hint dash-blurb">Not on the page right now</span>}
                    </span>
                  </label>
                  <span className="dash-actions">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Go to ${r.label}`}
                      title="Scroll to it and focus it"
                      disabled={!r.mounted || hidden}
                      onPress={() => {
                        onClose();
                        w.registered.find((x) => x.id === r.id)?.focus();
                      }}
                    >
                      Go to
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="settings"
                      aria-label={`${r.label} settings`}
                      title={r.hasSettings ? `${r.label} settings` : "No settings for this widget"}
                      disabled={!r.mounted || !r.hasSettings}
                      onPress={() => {
                        onClose();
                        w.registered.find((x) => x.id === r.id)?.openSettings("x" in anchor ? anchor : undefined);
                      }}
                    />
                    <Button size="sm" variant="ghost" aria-label={`Move ${r.label} earlier`} title="Move earlier" disabled={hidden || w.visible.indexOf(r.id) <= 0} onPress={() => w.move(r.id, -1)}>
                      ↑
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move ${r.label} later`}
                      title="Move later"
                      disabled={hidden || w.visible.indexOf(r.id) < 0 || w.visible.indexOf(r.id) >= w.visible.length - 1}
                      onPress={() => w.move(r.id, 1)}
                    >
                      ↓
                    </Button>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="view-menu-all">
            <Button variant="outline" size="sm" onPress={() => w.setAll(false)}>
              Show all
            </Button>
            <Button variant="outline" size="sm" onPress={() => w.reset()}>
              Reset layout
            </Button>
          </div>
        </section>

        {hasPageSettings && (
          <section aria-label="Page settings" className="dash-section">
            <h3 className="dash-heading">Page settings</h3>
            {open ? (
              <Button
                size="sm"
                variant="outline"
                icon="settings"
                onPress={() => {
                  onClose();
                  open();
                }}
              >
                {w.title} options…
              </Button>
            ) : inlineSettings ? (
              <PageSettingsBody onDone={onClose} openAll={ui ? () => ui.openAdvancedSettings("practice") : undefined} />
            ) : (
              <PageSettingsPopoverLink />
            )}
            {!open && typeof document !== "undefined" && document.querySelector(".page-options-extra button") && (
              <Button
                size="sm"
                variant="outline"
                icon="settings"
                onPress={() => {
                  onClose();
                  requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(".page-options-extra button")?.click());
                }}
              >
                More in Options…
              </Button>
            )}
          </section>
        )}

        {showKeys && pageKeys.length > 0 && (
          <section aria-label="Keys on this page" className="dash-section">
            <h3 className="dash-heading">Keys</h3>
            <ul className="shortcut-list dash-keys">
              {pageKeys.flatMap((g) =>
                g.list.map((s) => (
                  <li key={`${g.title}:${s.label}`}>
                    <span>{s.label}</span>
                    <Kbd keys={s.keys} />
                  </li>
                )),
              )}
            </ul>
          </section>
        )}

        <div className="pl-row dash-foot">
          {canGoBack && (
            <Button
              size="sm"
              variant="solid"
              icon="back"
              onPress={() => {
                onClose();
                nav?.back();
              }}
            >
              Back
            </Button>
          )}
          {ui && (
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                onClose();
                ui.setOverlay("help");
              }}
            >
              All keys (?)
            </Button>
          )}
        </div>
        <p className="hint">Esc closes this. Right-click a widget for its settings, drag ⠿ to move it, drag its corner to resize.</p>
      </div>
    </Popover>
  );
}

/** With inline page settings off, the dashboard links to them instead. */
function PageSettingsPopoverLink() {
  const w = useWidgets();
  return (
    <details className="dash-more">
      <summary>{w.title} settings…</summary>
      <PageSettingsBody />
    </details>
  );
}
