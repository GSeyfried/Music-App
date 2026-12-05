// Music library: search, import (MusicXML; PDFs, images, audio and MIDI are
// kept as source files), edit details, remove (moves to the library's trash),
// open a work for practice.

import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { projectDialogs } from "../engine/bridge";
import { Button } from "../components/ui/controls";
import { ContextMenu, type MenuItem } from "../components/ui/ContextMenu";
import { useScore, useScoreStore } from "./ScoreContext";
import type { AssetKind, ImportReport, WorkSummary } from "./types";

const KIND_LABEL: Record<AssetKind, string> = {
  musicXml: "MusicXML",
  compressedMusicXml: "MusicXML",
  midi: "MIDI",
  pdf: "PDF",
  image: "Image",
  audio: "Audio",
  other: "File",
};

function ImportResults({ reports, onClose }: { reports: ImportReport[]; onClose: () => void }) {
  return (
    <section className="score-card score-import-report" aria-label="Import results">
      <div className="score-row">
        <h3 className="card-title">Import results</h3>
        <Button variant="ghost" size="sm" icon="close" aria-label="Close import results" onPress={onClose} />
      </div>
      <ul className="score-list">
        {reports.map((r, i) => (
          <li key={`${r.fileName}-${i}`} className={`import-${r.status}`}>
            <strong>{r.fileName}</strong>{" "}
            <span className="score-badge" data-status={r.status}>
              {r.status === "imported" ? "Imported" : r.status === "storedOnly" ? "Kept as a source file" : "Failed"}
            </span>
            {r.error && <p className="inline-warning">{r.error}</p>}
            {r.warnings.map((w, k) => (
              <p key={k} className="hint">
                {w.message}
              </p>
            ))}
            {r.unsupported.length > 0 && (
              <details>
                <summary>Not fully supported ({r.unsupported.length})</summary>
                <ul>
                  {r.unsupported.map((u) => (
                    <li key={u.kind}>
                      {u.effect} ({u.count}×)
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function WorkEditor({ work, onDone }: { work: WorkSummary; onDone: () => void }) {
  const store = useScoreStore();
  const [title, setTitle] = useState(work.title);
  const [composer, setComposer] = useState(work.composer ?? "");
  const [arranger, setArranger] = useState(work.arranger ?? "");
  const [tags, setTags] = useState(work.tags.join(", "));
  const [notes, setNotes] = useState("");
  const save = async () => {
    const ok = await store.updateWork(work.id, {
      title,
      composer,
      arranger,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      ...(notes ? { notes } : {}),
    });
    if (ok) onDone();
  };
  return (
    <form
      className="score-edit"
      aria-label={`Edit ${work.title}`}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label>
        Title <input value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
      </label>
      <label>
        Composer <input value={composer} onChange={(e) => setComposer(e.currentTarget.value)} />
      </label>
      <label>
        Arranger <input value={arranger} onChange={(e) => setArranger(e.currentTarget.value)} />
      </label>
      <label>
        Tags <input value={tags} placeholder="warm-up, jazz" onChange={(e) => setTags(e.currentTarget.value)} />
      </label>
      <label>
        Notes <textarea value={notes} rows={2} onChange={(e) => setNotes(e.currentTarget.value)} />
      </label>
      <div className="score-row">
        <Button size="sm" type="submit" onPress={() => void save()} disabled={!title.trim()}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onPress={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function WorkRow({ work }: { work: WorkSummary }) {
  const store = useScoreStore();
  const [editing, setEditing] = useState(false);
  const [confirmRemoving, setConfirmRemoving] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const rowRef = useRef<HTMLLIElement>(null);
  const playable = work.arrangements > 0;
  const kinds = [...new Set(work.assetKinds.map((k) => KIND_LABEL[k]))];
  const open = () => {
    if (playable) void store.openWork(work.id);
  };
  const openMenu = (x: number, y: number) => setMenu({ x, y });
  const menuItems: MenuItem[] = [
    {
      id: "open",
      label: "Open for practice",
      enabled: playable,
      reason: "This item has no readable notation yet.",
      shortcut: ["Enter"],
    },
    { id: "edit", label: "Edit details", enabled: true },
    { id: "remove", label: "Remove from library…", enabled: true, destructive: true, separatorBefore: true },
  ];
  const chooseMenuItem = (id: string) => {
    setMenu(null);
    if (id === "open") open();
    if (id === "edit") {
      setConfirmRemoving(false);
      setEditing(true);
    }
    if (id === "remove") {
      setEditing(false);
      setConfirmRemoving(true);
    }
  };
  const keyboardMenu = (event: KeyboardEvent<HTMLLIElement>) => {
    if ((event.shiftKey && event.key === "F10") || event.key === "ContextMenu") {
      event.preventDefault();
      const rect = rowRef.current?.getBoundingClientRect();
      openMenu((rect?.right ?? 24) - 24, (rect?.top ?? 24) + 24);
    } else if (event.key === "Enter" && event.target === event.currentTarget && playable) {
      event.preventDefault();
      open();
    }
  };
  const contextMenu = (event: MouseEvent<HTMLLIElement>) => {
    event.preventDefault();
    rowRef.current?.focus();
    openMenu(event.clientX, event.clientY);
  };
  return (
    <li
      ref={rowRef}
      className="score-work"
      tabIndex={0}
      aria-label={`${work.title}. ${playable ? "Press Enter or double-click to open. Press Shift F10 for actions." : "Source file only. Press Shift F10 for actions."}`}
      onKeyDown={keyboardMenu}
      onDoubleClick={(event) => {
        if (!(event.target as Element).closest("button, input, textarea")) open();
      }}
      onContextMenu={contextMenu}
    >
      <div className="score-work-main">
        <button type="button" className="score-work-open" disabled={!playable} onClick={open} aria-label={`Open ${work.title}`}>
          <span className="score-work-title">{work.title}</span>
          <span className="score-work-meta">
            {[work.composer, work.parts.join(", "), work.measures ? `${work.measures} measures` : null, kinds.join(" · ")].filter(Boolean).join(" · ")}
          </span>
          {!playable && <span className="hint">Source file only — nothing to follow yet.</span>}
          {work.sessionCount > 0 && <span className="score-work-meta">Practiced {work.sessionCount}×</span>}
        </button>
        {work.tags.length > 0 && (
          <span className="score-tags">
            {work.tags.map((t) => (
              <span key={t} className="score-tag">
                {t}
              </span>
            ))}
          </span>
        )}
        <Button
          size="sm"
          variant="ghost"
          icon="more"
          aria-label={`Actions for ${work.title}`}
          aria-haspopup="menu"
          aria-expanded={menu !== null}
          onPress={() => {
            const rect = rowRef.current?.getBoundingClientRect();
            openMenu((rect?.right ?? 24) - 24, (rect?.top ?? 24) + 32);
          }}
        />
      </div>
      {editing && <WorkEditor work={work} onDone={() => setEditing(false)} />}
      {confirmRemoving && (
        <div className="score-remove-confirm" role="alert">
          <span>
            Remove <strong>{work.title}</strong> from this library? The item moves to the library trash.
          </span>
          <div className="score-row">
            <Button size="sm" variant="danger" icon="trash" onPress={() => void store.removeWork(work.id)}>
              Remove
            </Button>
            <Button size="sm" variant="ghost" onPress={() => setConfirmRemoving(false)}>
              Keep
            </Button>
          </div>
        </div>
      )}
      {menu && (
        <ContextMenu
          label={`${work.title} actions`}
          x={menu.x}
          y={menu.y}
          items={menuItems}
          onSelect={chooseMenuItem}
          onClose={() => setMenu(null)}
        />
      )}
    </li>
  );
}

export function LibraryPanel() {
  const store = useScoreStore();
  const works = useScore((s) => s.works);
  const query = useScore((s) => s.query);
  const reports = useScore((s) => s.importReports);
  const unsupported = useScore((s) => s.unsupported);
  const busy = useScore((s) => s.busy);
  const [importing, setImporting] = useState(false);
  const pick = async () => {
    setImporting(true);
    try {
      const paths = await projectDialogs.openScores();
      await store.importFiles(paths);
    } finally {
      setImporting(false);
    }
  };
  if (unsupported) {
    return <p className="inline-warning">This engine build has no music library. Update VoiceLoop to use sheet music.</p>;
  }
  return (
    <section className="score-card score-library" aria-label="Music library">
      <header className="score-library-intro">
        <div>
          <p className="score-eyebrow">Assess · Sheet music</p>
          <h2 className="card-title">Your music</h2>
          <p className="hint">Choose a readable score to practise with live note following.</p>
        </div>
        <Button icon="plus" onPress={() => void pick()} disabled={importing || busy}>
          {importing ? "Importing…" : "Import…"}
        </Button>
      </header>
      <div className="score-library-tools">
        <input
          type="search"
          className="score-search"
          placeholder="Search title, composer, tag, part"
          aria-label="Search the library"
          value={query}
          onChange={(e) => void store.search(e.currentTarget.value)}
        />
        <span className="score-library-count" aria-live="polite">
          {works.length} {works.length === 1 ? "piece" : "pieces"}
        </span>
      </div>
      <details className="score-library-help">
        <summary>What can I import?</summary>
        <p>
          MusicXML (.musicxml, .xml, .mxl) is readable and can follow your playing. PDFs, images, recordings and MIDI files stay attached as source files, but cannot be followed yet.
        </p>
        <p>Open a title, double-click its row, or focus the row and press Enter. Right-click or use the … button for details and removal.</p>
      </details>
      {reports && <ImportResults reports={reports} onClose={() => store.dismissImport()} />}
      {works.length === 0 ? (
        <div className="score-library-empty">
          <strong>{query ? "No matches" : "No sheet music yet"}</strong>
          <p>{query ? "Try a title, composer, tag or part name." : "Import a MusicXML score to start practising."}</p>
          {!query && (
            <Button size="sm" variant="outline" icon="plus" onPress={() => void pick()} disabled={importing || busy}>
              Import score
            </Button>
          )}
        </div>
      ) : (
        <ul className="score-list" aria-label="Works">
          {works.map((w) => (
            <WorkRow key={w.id} work={w} />
          ))}
        </ul>
      )}
    </section>
  );
}
