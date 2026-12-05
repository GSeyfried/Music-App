// Sheet music inside Practice Lab: the library, or the open piece.

import { ScoreProvider, useScore } from "./ScoreContext";
import { LibraryPanel } from "./LibraryPanel";
import { ScorePractice } from "./ScorePractice";
import "./score.css";
import "./library.css";

function Body() {
  const view = useScore((s) => s.view);
  return view === "practice" ? <ScorePractice /> : <LibraryPanel />;
}

export function SheetMusic() {
  return (
    <ScoreProvider>
      <div className="sheet-music">
        <Body />
      </div>
    </ScoreProvider>
  );
}
