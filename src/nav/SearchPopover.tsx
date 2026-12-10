import { useEffect, useMemo, useState } from "react";
import { Button, Kbd } from "../components/ui/controls";
import { Popover } from "../components/ui/Popover";
import { useUi } from "../components/UiContext";
import SettingDetails from "../settings/details/SettingDetails";
import { useNavStore } from "./NavContext";
import { entryTab } from "./catalog";
import { globalSearchResults, type GlobalSearchResult } from "./globalSearch";

const searchAnchor = () => ({ x: Math.max(8, window.innerWidth / 2 - 260), y: 64 });

export function GlobalSearch() {
  const ui = useUi();
  const nav = useNavStore();
  const open = ui.overlay === "search";
  const [query, setQuery] = useState("");
  const [details, setDetails] = useState<Extract<GlobalSearchResult, { kind: "setting" }> | null>(null);
  const results = useMemo(() => globalSearchResults(query).slice(0, 12), [query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setDetails(null);
    }
  }, [open]);

  const choose = (result: GlobalSearchResult) => {
    ui.setOverlay(null);
    if (result.kind === "setting") {
      setDetails(result);
      return;
    }
    const tab = entryTab(result.entry);
    nav.navigate(tab, result.entry.page.id === "hub" ? [] : [result.entry.page]);
  };

  return (
    <>
      {open && (
        <Popover
          label="Search VoiceLoop"
          anchor={searchAnchor()}
          onClose={() => ui.setOverlay(null)}
          className="global-search"
          width={520}
          onKeyDown={(event) => {
            if (event.metaKey && event.key.toLowerCase() === "k") {
              event.preventDefault();
              ui.setOverlay(null);
            }
          }}
        >
          <div className="global-search-head">
            <input
              data-autofocus
              type="search"
              aria-label="Search tools and settings"
              placeholder="Search tools and settings…"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && results[0]) {
                  event.preventDefault();
                  choose(results[0]);
                }
              }}
            />
            <Kbd keys={["⌘", "K"]} />
          </div>
          <div className="global-search-results" role="listbox" aria-label="Search results">
            {results.map((result, index) => (
              <Button
                key={result.id}
                variant="ghost"
                className="global-search-result"
                role="option"
                aria-selected={index === 0}
                onPress={() => choose(result)}
              >
                <span>
                  <strong>{result.title}</strong>
                  <small>{result.description}</small>
                </span>
                <i>{result.kind === "tool" ? "Tool" : "Setting"}</i>
              </Button>
            ))}
            {results.length === 0 && <p className="hint">No tools or settings match “{query.trim()}”.</p>}
          </div>
        </Popover>
      )}
      {details && <SettingDetails def={details.setting} anchor={searchAnchor()} onClose={() => setDetails(null)} />}
    </>
  );
}
