import { useEffect, useState, useRef } from "react";
import { useNavPage, useNavStore } from "../nav/NavContext";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { STUDY, STUDY_LIMITS } from "../settings/registry";
import { ARTICLES } from "../wiki/registry";
import { useEngineClient } from "../engine/EngineContext";
import { songChords, type SongChords } from "../theory/chordSources";
import type { WorkSummary } from "../score/types";
import { renderChord, CHORD_ROOTS } from "../library/chords";
import { search, restore, normalize, type Scene, matches, fifths, pc } from "./music";
import { Explorer } from "./Explorer";
import "./study.css";

interface Saved {
  id: string;
  title: string;
  folder: string;
  tags: string;
  note: string;
  star: boolean;
  created: number;
  updated: number;
  scene: Scene;
}
function read(raw: string): Saved[] {
  try {
    const item = JSON.parse(raw);
    const scene = restore(JSON.stringify(item.scene));
    return scene && typeof item.title === "string" ? [{ ...item, scene }] : [];
  } catch {
    return [];
  }
}
export const describe = (ns: number[], root: string) =>
  matches(ns, root)[0]?.symbol || ns.map((n) => fifths[pc(n)]).join(" ") || "Empty wheel";
const sections = ["Overview", "Mandalas", "Theory Library", "My Analyses", "Collections"];
export function Study() {
  const nav = useNavStore(),
    { page, stack } = useNavPage("study");
  const input = useRef<HTMLInputElement>(null);
  const [query, Q] = useState(""),
    [root, R] = useState(""),
    [kind, K] = useState(""),
    [folder, F] = useState(""),
    [alpha, A] = useState(false);
  const records = useAppSetting("study.records");
  const saved = records.flatMap(read).sort((a, b) => (alpha ? a.title.localeCompare(b.title) : b.updated - a.updated));
  const history = useAppSetting("study.history")
    .map(restore)
    .filter((s): s is Scene => !!s);
  const resume = restore(getAppSetting("study.resume")) ?? STUDY;
  const scene = restore(String(page?.params?.scene)) ?? resume;
  const section = page?.id ?? sections[0];
  const selected = saved.find((r) => r.id === page?.params?.id);
  function go(id: string, s = resume, record?: string) {
    Q("");
    K("");
    R("");
    F("");
    if (id === sections[0]) {
      nav.replace("study", []);
      return;
    }
    const raw = JSON.stringify(s);
    if (id === sections[1]) {
      setAppSetting(
        "study.history",
        [raw, ...getAppSetting("study.history").filter((h) => h !== raw)].slice(0, STUDY_LIMITS.history),
      );
      setAppSetting("study.resume", raw);
    }
    nav.push("study", { id, title: id, params: { scene: raw, id: record } });
  }
  function update(s: Scene, id = selected?.id) {
    const raw = JSON.stringify(s);
    setAppSetting("study.resume", raw);
    nav.replace("study", [...stack.slice(0, -1), { id: sections[1], title: sections[1], params: { scene: raw, id } }]);
  }
  useEffect(() => {
    function palette(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
        K("All");
      }
    }
    function link() {
      if (location.hash.startsWith("#study=")) {
        try {
          const s = restore(decodeURIComponent(location.hash.slice(7)));
          if (s) {
            window.history.replaceState(null, "", location.pathname + location.search);
            go(sections[1], s);
          }
        } catch {
          /* Ignore malformed bookmarks. */
        }
      }
    }
    link();
    window.addEventListener("keydown", palette);
    window.addEventListener("hashchange", link);
    return () => {
      window.removeEventListener("keydown", palette);
      window.removeEventListener("hashchange", link);
    };
  }, []);
  function write(item: Saved, remove = false) {
    const next = records.filter((raw) => read(raw)[0]?.id !== item.id);
    if (!remove) next.unshift(JSON.stringify({ ...item, updated: Date.now() }));
    setAppSetting("study.records", next);
  }
  const searching = !!(query || kind || root);
  const results = searching || section === sections[2] ? search(query, root, kind === "All" ? "" : kind) : [];
  const filtered = saved.filter(
    (r) =>
      (!root || [r.scene.root, r.scene.key].includes(root)) &&
      (!folder || r.folder === folder) &&
      normalize([r.title, r.tags, r.folder, r.note, r.scene.source].join(" ")).includes(normalize(query)),
  );
  const showSaved = (items: Saved[]) =>
    items.map((r) => (
      <div className="study-row" key={r.id}>
        <button aria-label={"Favorite " + r.title} aria-pressed={r.star} onClick={() => write({ ...r, star: !r.star })}>
          {r.star ? "★" : "☆"}
        </button>
        <button onClick={() => go(sections[1], r.scene, r.id)}>{r.title}</button>
        <small>
          {r.folder} {r.tags} · Created {new Date(r.created).toLocaleDateString()} · Edited{" "}
          {new Date(r.updated).toLocaleDateString()}
        </small>
        <button onClick={() => write({ ...r, id: crypto.randomUUID(), created: Date.now(), title: r.title + " copy" })}>
          Duplicate
        </button>
        <button
          onClick={() => {
            if (confirm("Delete " + r.title + "?")) write(r, true);
          }}
        >
          Delete
        </button>
      </div>
    ));
  const open = (s: Scene) => go(sections[1], s);
  return (
    <section className="study">
      <header>
        {sections.map((id) => (
          <button key={id} aria-pressed={section === id} onClick={() => go(id)}>
            {id}
          </button>
        ))}
        <input
          ref={input}
          type="search"
          aria-label="Search Study"
          placeholder="Search Study   ⌘ K"
          value={query}
          onChange={(e) => Q(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              Q("");
              K("");
              R("");
            }
          }}
        />
      </header>
      {(searching || section === sections[2]) && (
        <div className="study-index">
          <select aria-label="Filter root or key" value={root} onChange={(e) => R(e.target.value)}>
            <option value="">Any root or key</option>
            {CHORD_ROOTS.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <select aria-label="Content type" value={kind} onChange={(e) => K(e.target.value)}>
            {["All", "Chord", "Scale", "Interval", "Article", "Saved"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          {(!kind || kind === "All" || kind === "Saved") && showSaved(filtered)}
          {(!query || normalize(query) === "iivi") && (!kind || kind === "All") && (
            <button onClick={() => open({ ...STUDY, view: "Generative", rings: 3, seeds: "Dm7 G7 Cmaj7" })}>
              ii V I · Dm7 G7 Cmaj7
            </button>
          )}
          <div className="study-results">
            {results.slice(0, 48).map((e, i) => (
              <button
                key={i}
                onClick={() =>
                  open({
                    ...resume,
                    root: e.root,
                    key: e.root,
                    notes: e.notes,
                    scale:
                      e.scale ??
                      (e.title.startsWith(e.root + "m") && !e.title.startsWith(e.root + "maj")
                        ? "naturalMinor"
                        : resume.scale),
                    source: e.title,
                    seeds: "",
                    view: "Chromatic",
                  })
                }
              >
                {e.title} <small>{e.kind}</small>
              </button>
            ))}
          </div>
          {(!kind || kind === "All" || kind === "Article") &&
            ARTICLES.filter((a) => normalize(a.title + " " + a.category).includes(normalize(query))).map((a) => (
              <button
                key={a.id}
                onClick={() => nav.navigate("library", [{ id: "wiki", title: a.title, params: { article: a.id } }])}
              >
                {a.title}
              </button>
            ))}
          {searching && (
            <button
              onClick={() => {
                Q("");
                K("");
                R("");
              }}
            >
              Close search
            </button>
          )}
        </div>
      )}
      {section === sections[0] && (
        <>
          <h2>Continue exploring</h2>
          <button onClick={() => open(resume)}>
            {describe(resume.notes, resume.root)} · {resume.view}
          </button>
          {["Chromatic", "Fifths", "Generative"].map((view) => (
            <button key={view} onClick={() => open({ ...STUDY, view })}>
              {view}
            </button>
          ))}
          <h3>Recently viewed</h3>
          {history.map((s, i) => (
            <button key={i} onClick={() => open(s)}>
              {describe(s.notes, s.root)} · {s.view}
            </button>
          ))}
          <h3>Recent analyses</h3>
          {showSaved(saved.slice(0, 5))}
          {!saved.length && <p>Save an exploration in Mandalas to revisit its voicing and settings here.</p>}
          {saved.some((r) => r.star) && (
            <>
              <h3>Favorites</h3>
              {showSaved(saved.filter((r) => r.star))}
            </>
          )}
        </>
      )}
      {section === sections[1] && (
        <Explorer
          key={stack.length + "-" + selected?.id}
          s={scene}
          update={update}
          editor={(s) => (
            <Editor
              s={s}
              item={selected}
              save={(r) => {
                write(r);
                update(r.scene, r.id);
              }}
            />
          )}
        />
      )}
      {sections.slice(3).includes(section) && (
        <>
          <h2>{section}</h2>
          <select aria-label="Collection" value={folder} onChange={(e) => F(e.target.value)}>
            <option value="">All collections</option>
            {[...new Set(saved.map((r) => r.folder).filter(Boolean))].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <button onClick={() => A(!alpha)}>Sort by {alpha ? "date" : "title"}</button>
          {showSaved(filtered)}
          {!filtered.length && <button onClick={() => open(resume)}>Create an exploration</button>}
          {section === sections[3] && <Songs open={open} />}
        </>
      )}
    </section>
  );
}
function Editor({ item, s, save }: { item?: Saved; s: Scene; save: (r: Saved) => void }) {
  const [data, set] = useState({
    title: item?.title ?? "",
    folder: item?.folder ?? "",
    tags: item?.tags ?? "",
    note: item?.note ?? "",
  });
  return (
    <details>
      <summary>Save to collection</summary>
      {(["title", "folder", "tags", "note"] as const).map((k) => (
        <label key={k}>
          {k}
          <input value={data[k]} onChange={(e) => set({ ...data, [k]: e.target.value })} />
        </label>
      ))}
      <button
        onClick={() =>
          save({
            ...data,
            title: data.title.trim() || describe(s.notes, s.root),
            scene: s,
            star: item?.star ?? false,
            id: item?.id ?? crypto.randomUUID(),
            created: item?.created ?? Date.now(),
            updated: Date.now(),
          })
        }
      >
        {item ? "Update analysis" : "Save analysis"}
      </button>
    </details>
  );
}
function Songs({ open }: { open: (s: Scene) => void }) {
  const client = useEngineClient();
  const [works, W] = useState<WorkSummary[]>([]),
    [song, S] = useState<SongChords>(),
    [title, T] = useState("");
  useEffect(() => {
    client
      .call("library_list", { query: null })
      .then(W)
      .catch(() => T("Library unavailable"));
  }, [client]);
  return (
    <>
      <h3>Song and MIDI harmony</h3>
      {works
        .filter((w) => w.arrangements)
        .map((w) => (
          <button
            key={w.id}
            onClick={async () => {
              try {
                const work = await client.call("library_get", { workId: w.id });
                const score = await client.call("library_score", {
                  workId: w.id,
                  arrangementId: work.arrangements[0].id,
                });
                S(songChords(score));
                T(work.title);
              } catch {
                S(undefined);
                T("Could not read this score");
              }
            }}
          >
            {w.title}
          </button>
        ))}
      <p>
        {title}{" "}
        {song &&
          (song.origin === "notes"
            ? "· inferred from notes"
            : song.origin === "symbols"
              ? "· written symbols"
              : "· no chords found")}
      </p>
      {song?.chords.map(({ ref, label }, i) => {
        const c = renderChord(ref);
        return (
          c && (
            <button
              key={i}
              onClick={() => open({ ...STUDY, notes: c.midis, root: ref.root, source: title + " " + label })}
            >
              {label} {c.symbol}
            </button>
          )
        );
      })}
    </>
  );
}
