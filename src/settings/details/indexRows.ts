// Reads SETTINGS_INDEX.md (the source of truth for labels, defaults and
// "Connected element") so setting details can say where a setting is used
// without copying that table into the registry (SETTING_EXPLAINERS.md PENDING:
// whether `usedIn` moves into the registry). The Markdown is loaded lazily,
// only when a details popover opens.

export interface IndexRow {
  id: string;
  default?: string;
  connected?: string;
  status?: string;
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

/** Every `| \`id\` | … |` row, read through its table's own header. */
export function parseIndexRows(md: string): Map<string, IndexRow> {
  const out = new Map<string, IndexRow>();
  let header: string[] | null = null;
  for (const line of md.split("\n")) {
    if (!line.startsWith("|")) {
      header = null;
      continue;
    }
    const c = cells(line);
    if (c[0] === "ID") {
      header = c.map((h) => h.toLowerCase());
      continue;
    }
    const m = /^`([^`]+)`$/.exec(c[0] ?? "");
    if (!m || !header) continue;
    const col = (name: string) => {
      const i = header!.indexOf(name);
      return i >= 0 && c[i] ? c[i] : undefined;
    };
    out.set(m[1], { id: m[1], default: col("default"), connected: col("connected element"), status: col("status") });
  }
  return out;
}

/** "Track card; Practice › Tuner" → ["Track card", "Practice › Tuner"]; "(none)" → []. */
export function connectedList(connected: string | undefined): string[] {
  if (!connected) return [];
  return connected
    .split(";")
    .map((s) => s.replace(/`/g, "").trim())
    .filter((s) => s && s !== "(none)" && s !== "—");
}

let loaded: Promise<Map<string, IndexRow>> | null = null;

/** The parsed index, loaded once. */
export function loadIndexRows(): Promise<Map<string, IndexRow>> {
  loaded ??= import("../../../docs/projects/settings/SETTINGS_INDEX.md?raw").then((m) => parseIndexRows(m.default)).catch(() => new Map());
  return loaded;
}
