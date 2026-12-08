// Wave 1 stand-in for the LIBRARY tab: the existing score library ("Your
// music"). Opening a piece follows it in Practice › Sheet music. Wave 2
// replaces this with src/library/LibraryTab.tsx.

import { useEffect, useRef } from "react";
import { ScoreProvider, useScore } from "../score/ScoreContext";
import { LibraryPanel } from "../score/LibraryPanel";
import { useNavStore } from "./NavContext";
import "../score/score.css";
import "../score/library.css";

function OpenInPractice() {
  const view = useScore((s) => s.view);
  const nav = useNavStore();
  const prev = useRef(view);
  useEffect(() => {
    if (prev.current !== "practice" && view === "practice") {
      nav.setHubView("practice", "sheet");
      nav.selectTab("practice");
    }
    prev.current = view;
  }, [view, nav]);
  return null;
}

export function LibraryTemp() {
  return (
    <ScoreProvider>
      <OpenInPractice />
      <div className="sheet-music">
        <LibraryPanel />
      </div>
    </ScoreProvider>
  );
}
