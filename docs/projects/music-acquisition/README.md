# Music acquisition (Milestone A)

Status (2026-12-09): **mostly planned.** Built: `npm run lieder`
(`scripts/openscore-lieder.mjs`), a searchable OpenScore Lieder index with
on-demand `.mxl` fetch ([FREE_SOURCES.md](FREE_SOURCES.md)). Not built: the
`music` CLI, acquisition queue and app page below. Originally: docs and seed data only. Written 2026-12-03 against the score-library
work (merged into `main` 2026-12-05). Related: [lead-sheets](../lead-sheets/README.md),
`docs/projects/score-library/` (the library this feeds), seed data `data/music-sources.json`.

## Goal and non-goals

Make it cheap to grow the score library from external sources without VoiceLoop becoming a browser,
crawler or aggregator. The user discovers and saves songs; scripts (run by the user or an agent)
acquire, validate and import them through the **same** `MusicLibrary` + `ScoreImporter` code the app uses.

Do NOT add: embedded browser/Chromium, browser automation, persistent crawler service, paid search APIs,
cloud infra, scraping of arbitrary sites, or any bypass of registration, payment or download restrictions.

## Reconciliation with the current code

| Concern | Decision |
| --- | --- |
| Library | `crates/voiceloop-score/src/library.rs` (`MusicLibrary`, `ScoreImporter`, `importers()`) is the only writer of works/assets/arrangements. Acquisition never writes there directly except via `MusicLibrary::import_*`. |
| Queue | Separate from the library (a wanted song is not a playable score), stored beside it: `<library root>/acquisition/queue.json`, plus `acquisition/staging/` and `acquisition/reports/`. Same atomic tmp+rename write as `library.rs`. Plain JSON, no database. |
| Where code lives | New module `crates/voiceloop-score/src/acquire/` (queue, manifest, fetch, report) so the CLI and Tauri share it, plus a bin. Proposal: new crate `crates/voiceloop-cli` (bin `music`) depending on `voiceloop-score` only (no Tauri, no engine). PENDING: crate vs `[[bin]]` in voiceloop-score; prefer the new crate so HTTP deps stay out of the pure score crate. |
| Concurrent app + CLI | Advisory lock file `<library root>/.lock` (exclusive, held only during a write transaction, using `fs2`/`fd-lock` after license check; fallback: create-exclusive lockfile with PID + stale timeout). Writers re-read the on-disk index inside the lock. The CLI downloads to `acquisition/staging/` without the lock and only takes it for the short import step. Alternative if locking proves flaky: CLI only writes to `acquisition/inbox/` and the app imports the inbox on focus/launch. PENDING: choose after prototyping; lock is the default, inbox is the documented fallback. |
| XML safety | `xml.rs` already skips DOCTYPE, resolves no external entities, accepts only 5 predefined entities + char refs; `mxl.rs` caps decompressed size at 64 MB, stored/deflate only. The acquisition validator calls these (no second parser). Gaps to close in M-A: entity-expansion/depth/element-count limits in `xml.rs`, per-entry and entry-count caps and path sanitising in `mxl.rs` (verify, add tests). |
| HTTP | Needs a client. Propose `ureq` 3 with `rustls` (sync, small, MIT/Apache-2.0). Check each transitive license against `deny.toml` allow-list (MIT, Apache-2.0, BSD, ISC, Zlib, Unicode, 0BSD). `ring`/`webpki-roots` licenses (`OpenSSL`-style, `CDLA-Permissive-2.0`) are NOT in the list: PENDING add or choose another crypto provider. Not used in the app crate; CLI only (app calls the CLI library for "URL import"). |
| Parsing manifest | `csv` crate (MIT/Unlicense) with BOM stripping. |
| Hashes | SHA-256 (`sha2`, MIT/Apache) of the original bytes stored on the work asset record for dedup and provenance (check whether `library.rs` already hashes; reuse if so). |
| Harmony | Not an acquisition concern, but acquired lead sheets exercise the `<harmony>` gap: see [lead-sheets](../lead-sheets/README.md). |

## Data model

### Queue entry (`acquisition/queue.json`, `{ "schemaVersion": 1, "entries": [...] }`)

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | stable, generated (`q_` + hash of title+source_url+download_url) |
| `title`, `artistOrComposer` | string | |
| `preferredArrangement` | string? | instrument/arrangement, e.g. "lead sheet", "piano" |
| `genre` | string? | |
| `sourceId` | string? | id into the sources directory (`data/music-sources.json` or user's custom sources) |
| `sourceName`, `sourceUrl` | string? | page a human can open |
| `downloadUrl` | string? | direct file URL only |
| `desiredFormat` | string | `musicxml`/`mxl`/`mscz`/`pdf`/`unknown`, preserved as written in manifest |
| `priority` | string | manifest values preserved (`requested`, `extra`) |
| `verification` | enum | the 7 manifest categories, preserved verbatim (below) |
| `rights` | string | free text from manifest; never inferred |
| `status` | enum | below |
| `approved` | bool | explicit approval gate for automated fetch (see security) |
| `notes` | string | |
| `results[]` | list | `{ at, action, outcome, detail, sha256?, bytes? }` per attempt |
| `libraryWorkId`, `libraryArrangementId` | string? | link once imported |
| `contentSha256` | string? | for dedup |
| `createdAt`, `updatedAt` | ISO-8601 | |

Statuses: `Wanted, SourceLocated, DownloadAvailable, ReviewRequired, Downloaded, ValidationFailed,
ConversionRequired, Imported, Duplicate, Unavailable, Skipped`. Rust/TS enums mirror (same hand-mirrored
rule as `model.rs`/`domain.ts` if the UI reads it).

### Manifest schema (`voiceloop_musicxml_links.csv`)

Columns: `title, artist_or_composer, genre, priority, format, download_url, source, source_url,
verification, rights, notes`. UTF-8, may have a BOM (strip). `download_url` may be empty.
Observed values in the real file: priority `requested|extra`; format `musicxml|xml|mxl|MusicXML|mscz -> MusicXML`
(normalise case for matching, keep original in the queue); source includes a name not in the brief
("Super Simple Piano").

Verification categories (preserve verbatim) and default eligibility for automated download:

| Category | Rows (real file) | Auto-download default |
| --- | --- | --- |
| `XML_header_inspected` | 3 | eligible (direct URL), still validated |
| `publisher_download_link_listed` | 10 | eligible (direct URL), still validated |
| `review_before_download` | 32 | never automatic; needs per-entry `approved` |
| `manual_export_required` | 16 | no URL; status `ConversionRequired`; Freed Jazz .mscz |
| `manual_download_page` | 3 | no direct URL; `SourceLocated` |
| `account_required_free_unconfirmed` | 6 | skipped unless user authorizes |
| `paid_export_fallback` | 6 | skipped unless user authorizes |

Note: only 13 rows are eligible without review, so "20 leads sheets" cannot be met from the manifest alone;
the agent must report the shortfall and ask for approvals rather than lowering the bar.

### Research manifest location

Found **inside the repo**: `music/voiceloop_musicxml_links.csv` (committed to `main` 2026-12-05; byte-identical copy in
`~/Downloads/voiceloop_musicxml_links.csv`, which is outside the repo and was not touched). 76 rows, 45 with
a download URL, BOM present. `music/` also contains `preinstalled/` (owned by the score-library work). Nothing
imported from it yet. PENDING: whether `music/` is tracked, and whether personal-use manifests should be
git-ignored; the manifest is data, not distributable music.

## Security rules (implementation checklist, all need tests)

| Area | Rule |
| --- | --- |
| Scheme/host | HTTPS only by default (`--allow-http` per entry, off). Resolve DNS then block loopback, link-local, private (10/8, 172.16/12, 192.168/16, fc00::/7), CGNAT, multicast, metadata (169.254.169.254), and `localhost`, on every hop; connect to the validated IP (anti DNS-rebinding). |
| Redirects | Manual redirect handling, max 5, each hop re-validated, no scheme downgrade, no cross-host credential forwarding (none are ever sent). |
| Limits | Max body (default 32 MB, setting), connect/total timeouts, bounded concurrency (default 2, per host 1), retries with backoff for 5xx/timeouts only, honor `Retry-After`. |
| Identity | Never trust extension, `Content-Type` or filename. Sniff: ZIP magic then `META-INF/container.xml` for `.mxl`; `<?xml` + `score-partwise|score-timewise` root for MusicXML; HTML/JS/exe/other rejected as `ValidationFailed`. Webpage URLs are rejected, never scraped. |
| Archives | Reuse `mxl.rs` limits; reject absolute paths, `..`, symlinks, nested archives, too many entries, high compression ratios. |
| XML | No DTD/external entity/network resolution (DOCTYPE tolerated); expansion/depth caps. |
| Execution | Downloads are never executed or opened by a shell. Conversion tools (MuseScore CLI) only on explicit user flag with a fixed argv, a timeout, a scratch dir and output validated like any download. |
| Metadata | Sanitise filenames (`[A-Za-z0-9._-]`, length cap) and treat all metadata as plain text; the UI must render it as text, never HTML. |
| Privacy | No cookies, auth headers or referers sent; fixed generic User-Agent (`VoiceLoop-music-cli`, no personal data). |
| Staging | Everything lands in `acquisition/staging/<sha256>.part`, validated, then handed to `MusicLibrary` import; originals are preserved by the library. |
| Layers | Report structural validation, source verification (manifest category) and malware scanning separately. No homemade antivirus; optional `--scanner <cmd>` hook (e.g. ClamAV) that is recorded in the report; absent scanner is reported as "not scanned". |
| Approval | Independent/unverified sources (Modern Jazz Fake Book, anything not marked `automatedAcquisitionApproved`) need explicit per-entry or per-source approval. Bulk download from them is off by default. |
| Licensing | Every work records `provenance` (source URL, download URL, sha256, fetched-at, rights text from manifest, verification category). A flag `distributable` (default false) keeps personal-use imports apart from music shipped with VoiceLoop (`music/preinstalled`). Only original or clearly licensed content may be added as test fixtures or preinstalled. |

## CLI design (`music`, crate `voiceloop-cli`)

Library root: `--library <dir>` or `VOICELOOP_LIBRARY`, default the same app-data path the app uses
(PENDING: confirm path from `score-library` docs). Every command supports `--json`; human text is default. Exit codes: 0 ok, 1 partial failures, 2 usage/validation error.

| Command | Behavior |
| --- | --- |
| `music sources list [--genre g] [--json]` | list from `data/music-sources.json` + user overrides |
| `music queue list [--status s] [--verification v]` / `add --title ... [--url ...]` / `set <id> --status ...` / `export [--csv|--json]` | queue CRUD |
| `music manifest validate <csv>` | encoding/BOM, columns, enum values, URL syntax, duplicates; no network |
| `music manifest import <csv> [--filter verification=...,genre=...]` | merge into queue (dedup by sha of title+urls); preview with `--dry-run` |
| `music acquire [--manifest csv] [--status approved|DownloadAvailable] [--limit n] [--dry-run]` | plan, then fetch to staging, validate, dedup, import, update queue, write report in `acquisition/reports/<ts>.{json,md}` |
| `music import --directory <dir> [--recursive]` | validate and import local files via the shared importer (also the fallback for manual downloads) |
| `music approve <id...>` | set `approved` |
| `music library list [--json]` | read-only listing |

Dry-run prints the exact plan (host, hop checks, size limits) and touches nothing. Idempotent: re-running skips `Imported/Duplicate`.

## Acquisition page (app UI, later in M-A)

Thin page in the existing Library workspace, calling the same Rust code via Tauri commands (no HTTP code in React; `bridge.ts` rule applies):
local file import (multi-file, `.mxl`), direct URL import (progress/result/error; rejects webpages), manifest import with preview and filters (entries/groups/genre/verification) and per-status counts, queue view, and a source directory (name, link, description, genres, formats, cost/registration, direct/manual flags, licensing, trust, last reviewed, notes, favorites, add/edit/remove custom sources). Links open in the default browser (Tauri opener); optional "preferred browser" setting, no embedded view.

## Milestones

| # | Task | Files |
| --- | --- | --- |
| A1 | Sources directory loader + schema + user overlay (custom/favorites/notes stored in library `acquisition/sources.user.json`) | `acquire/sources.rs`, `data/music-sources.json` |
| A2 | Queue model + atomic store + lock | `acquire/queue.rs`, `library.rs` lock helper |
| A3 | Manifest parse/validate/import (BOM, enums, dedup) + tests with an original synthetic CSV | `acquire/manifest.rs`, `crates/voiceloop-score/tests/fixtures/` |
| A4 | Safe fetch (SSRF, redirects, limits, sniffing) + local-server tests (loopback allowed only in a test-only config) | `acquire/fetch.rs` |
| A5 | Validate+import pipeline, hash dedup, provenance | `acquire/pipeline.rs` |
| A6 | CLI crate + reports | `crates/voiceloop-cli/` |
| A7 | Tauri commands + acquisition page | `src-tauri`, `src/engine/bridge.ts`, `src/models/domain.ts`, React page |
| A8 | Optional MuseScore CLI conversion for Freed Jazz (detect, flag-gated) | `acquire/convert.rs` |
| A9 | Run on real manifest, produce report; skip review/paid/account | docs report |

Tests (original or clearly licensed fixtures only): valid/malformed MusicXML, BOM and encodings, duplicate entries, failed downloads, invalid/looping redirects, private-IP targets, disguised HTML/exe as `.xml`, XML entity bomb, zip bomb, `../` zip path, oversize, queue atomicity under kill, concurrent CLI+app lock.

## Agent workflow: "Find and import 20 beginner-to-intermediate jazz and funk lead sheets"

1. `music sources list --genre jazz` and `music queue list --status Imported` to see what exists.
2. `music manifest validate` then `music manifest import music/voiceloop_musicxml_links.csv`.
3. `music acquire --dry-run --status DownloadAvailable`; read the plan; skip anything needing review/paid/account.
4. `music acquire` on eligible entries; read the report. Do not approve `review_before_download` items on the user's behalf.
5. If under 20, report the shortfall and list candidates needing user approval or manual export (Freed Jazz .mscz, account/paid sources) with the source page links. For new songs the user names, `music queue add` with source URL, then ask the user to save the file into a downloads dir and run `music import --directory`.
6. Report: imported (with library ids), skipped and why, failed, license/provenance caveats, "not malware scanned" status.

Never write new scripts per request; extend the CLI if a capability is missing.

## Settings (proposed; rows in SETTINGS_INDEX.md under "Music acquisition and lead sheets")

All numeric limits above are registry values (defaults in the table), even if not user-visible.

## Reference check

Time-boxed from memory, no web access this session; confidence is marked. Study GPL/AGPL tools for behaviour only.

| Tool | Relevant behaviour | Gap / known problem for us | Handling |
| --- | --- | --- | --- |
| MuseScore (import/export) | MusicXML and `.mxl` import/export; Freed Jazz style `.mscz` is its native format; CLI converts headlessly (`mscore -o out.musicxml in.mscz`, flags vary by version, unverified) | Export of chord symbols, repeats and grace notes differs between versions; `.mscz` is a zip with its own XML (not supported by our importers) | Conversion optional and flag-gated (A8); `.mscz` stays `ConversionRequired` |
| forScore / similar PDF readers | Import by file, URL, or "open in"; keep PDFs as-is | Users expect PDF import; PDFs are not playable scores | Library stores PDFs asset-only (already); no OMR |
| iReal Pro | Chord charts shared by custom `irealb://` URLs, collections of lead sheets | Format is proprietary/obfuscated; not MusicXML | Not applicable now (PENDING: possible future importer; never reverse-engineer without a license check) |
| music21 | Parses many formats incl. MusicXML, ABC; corpus downloads | Heavy Python dependency; tolerates malformed files by guessing | We stay Rust, strict, report problems; ABC is PENDING |
| Zotero/Calibre-style "add by URL/ID" | Queue of wanted items, status and provenance | Link rot, duplicate detection by hash | Queue with statuses; sha256 dedup |
| Generic recurring problems (forums, from memory, medium confidence) | Score sites change URLs; downloads are HTML login pages disguised as files; encoding BOMs; huge uploads | Handled: content sniffing, BOM stripping, size caps, `Unavailable` status |

Handled/PENDING summary: handled by design (not yet built): sniffing, BOM, dedup, provenance, SSRF. PENDING: ABC, iReal, PDF OMR, scanner integration, MuseScore version flags. Post-build re-check of this table is required before closing M-A.

## PENDING: bundled lead sheets lost their chord symbols (found 2026-12-08)

All 862 `<harmony>` elements in the 18 Freed Jazz lead sheets under `music/preinstalled/scores/`
are `<root-step>C</root-step><kind text="">none</kind>`, i.e. “no chord” on C. The real chord
names were lost in the MuseScore → MusicXML conversion. The importer now keeps chord symbols
(`PartMeasure.harmonies`) and Theory can practise a song's chords, but these files offer none
(Theory falls back to chords read from the notes, which lead sheets mostly don't have).
Fix: re-export from the publisher's MuseScore sources with a converter that writes chord
symbols, then rebuild the catalog (`node scripts/build-preinstalled-score-catalog.mjs`). Do not
hand-edit or invent chords.
