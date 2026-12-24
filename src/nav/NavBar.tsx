// Sub-bar under the top tabs: Back + breadcrumb for one tab's page stack.
import { Button } from "../components/ui/controls";
import { useNavPage, useNavStore } from "./NavContext";
import { toNavTab, type LegacyNavTab, type NavTab } from "./navStore";
import { PRACTICE_TAB_LABEL } from "./catalog";
import { AdvancedOptions } from "../settings/AdvancedOptions";
import { pageOptions } from "../settings/settingsTabs";
import "./nav.css";

/** Top-tab and hub labels (App.tsx reads these too). Practice's is PRACTICE_TAB_LABEL (src/nav/catalog.ts). */
export const NAV_TAB_LABELS: Record<NavTab, string> = {
  studio: "Play",
  produce: "Produce",
  practice: PRACTICE_TAB_LABEL,
  library: "Library",
  study: "Study",
};

export function NavBar({ tab: legacy, hubLabel = NAV_TAB_LABELS[toNavTab(legacy)] }: { tab: LegacyNavTab; hubLabel?: string }) {
  const tab = toNavTab(legacy);
  const store = useNavStore();
  const { stack, atHub, page } = useNavPage(tab);
  const options = pageOptions(tab, page?.id);
  const crumbs = [hubLabel, ...stack.map((p) => p.title)];
  return (
    <div className="nav-bar">
      <Button
        variant="ghost"
        size="sm"
        className="nav-back"
        disabled={atHub}
        aria-label={atHub ? "Back" : `Back to ${crumbs[crumbs.length - 2]}`}
        onPress={() => store.back(tab)}
      >
        ‹ Back
      </Button>
      <nav aria-label="Breadcrumb" className="nav-crumbs">
        <ol>
          {crumbs.map((label, depth) => {
            const last = depth === crumbs.length - 1;
            return (
              <li key={depth}>
                {last ? (
                  <span aria-current="page">{label}</span>
                ) : (
                  <button type="button" className="nav-crumb" onClick={() => store.popTo(tab, depth)}>
                    {label}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      {options && (
        <div className="nav-options">
          <AdvancedOptions
            categories={options.categories}
            inputs={options.inputs}
            tuner={options.tuner}
            tab={options.tab}
            label={`${page?.title ?? ""} options`}
          />
        </div>
      )}
    </div>
  );
}
