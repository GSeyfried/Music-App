// Sub-bar under the top tabs: Back + breadcrumb for one tab's page stack.
import { Button } from "../components/ui/controls";
import { useNavPage, useNavStore } from "./NavContext";
import type { NavTab } from "./navStore";
import { AdvancedOptions } from "../settings/AdvancedOptions";
import { pageOptions } from "../settings/settingsTabs";
import "./nav.css";

/** Default hub labels; match the top-tab labels in App.tsx. */
export const NAV_TAB_LABELS: Record<NavTab, string> = {
  studio: "Play",
  produce: "Produce",
  practice: "Practice",
  games: "Games",
  library: "Library",
};

export function NavBar({ tab, hubLabel = NAV_TAB_LABELS[tab] }: { tab: NavTab; hubLabel?: string }) {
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
