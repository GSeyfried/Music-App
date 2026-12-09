# Quality and continuous integration

## Status and scope

VoiceLoop CI runs for pull requests, pushes to `main` and `dev/**`, and manual
dispatches. A newer run for the same pull request or branch cancels an older
one. Dependency and build caches reduce repeated work.

CI covers:

- Rust formatting, Clippy with warnings denied, and all workspace unit tests on
  macOS.
- Frontend dependency installation, type-checking, optional tests, and a
  production frontend build on Ubuntu.
- A debug compile of the Tauri shell on macOS. This is a compile check, not a
  packaged, signed, or launched application.
- JSON syntax validation for `reference-packages/manifest.json`.

Rust tests in CI must use synthetic data and must not enumerate, open, or
otherwise require audio devices. The headless hardware meter example is not a
CI test.

Timing correctness has a dedicated deterministic and hardware test matrix in
[TIMING_TEST_PLAN.md](TIMING_TEST_PLAN.md). Run its fast gate with
`bash scripts/test-timing.sh`.

## What CI cannot verify

GitHub-hosted runners cannot verify microphone permissions, real input/output
devices, duplex timing, latency, drift, dropouts, or audible behavior. Those
need testing on representative Mac audio hardware. CI also does not build or
test the iOS target, its audio-session configuration, signing, packaging, or
App Store behavior.

## Run locally

On the macOS build machine, run the same checks in CI order:

```sh
./scripts/check-all.sh
```

For a faster edit loop that omits only the Tauri compile:

```sh
./scripts/check-all.sh --quick
```

The script adds `$HOME/.cargo/bin` to `PATH`, prints `PASS` or `FAIL` for every
step, continues far enough to report independent failures, and exits non-zero
if any check fails. Do not use it for native compilation on the Windows editing
machine.

## Code graph (drift check)

`npm run graph` maps the source (only `src/`, `crates/*/src/`, `src-tauri/src/`)
into a weighted graph at `target/code-graph/graph.json` and prints a summary of
about 40 lines: hubs, cross-area hotspots, duplicate candidates, repeated code,
hidden co-change coupling, communities, settings sprawl and cycles. It is
deterministic, has no dependencies and caches per-file parses, so a rerun takes
well under a second.

- `npm run graph -- --diff`: what changed since the previous run (new imports,
  new or grown cross-folder clones, new concept duplicates, new setting
  readers). Run it before and after a feature as a cheap drift check.
- `npm run graph -- --focus src/games/PitchGlider.tsx` (or a folder prefix, or a
  concept such as `Keyboard`): one neighbourhood only.
- `npm run graph:check`: exits 1 when a new module carrying a designated
  concept (Keyboard, Staff, Widget, Session, ...) appears outside its shared
  home. Homes and the known baseline are in
  [graph-allowlist.json](graph-allowlist.json); refresh the baseline with
  `npm run graph -- --update-allowlist` only on purpose.

Edge weights are in [graph-weights.json](graph-weights.json). The reasoning,
measured precision and the findings are in [DRIFT_AUDIT.md](DRIFT_AUDIT.md).

## Recommended next steps

1. Establish reproducible DSP and realtime-path benchmarks, record baselines,
   and add regression thresholds only after runner variance is measured.
2. Trial `cargo deny check licenses` in a separate CI job. The root
   `deny.toml` is a proposal that allows only the permissive license families
   MIT, Apache-2.0, BSD (0BSD/2-Clause/3-Clause), Zlib, ISC, and Unicode
   (Unicode-3.0/Unicode-DFS-2016). Review the first report before making it a
   required check; install no tooling dynamically in the main test jobs.
3. Add scheduled macOS hardware smoke tests on a self-hosted machine, keeping
   them separate from deterministic unit tests.
4. Add an iOS compile/test lane once the mobile target, Xcode version, signing
   strategy, and simulator/device coverage are defined.

## Dependencies, licenses, and open items

This quality-tooling change adds no application dependency. GitHub Actions are
pinned to major release tags, and the proposed license policy uses SPDX license
identifiers. `cargo-deny` itself is not installed or executed by this change.

PENDING: choose a pinned `cargo-deny` version and decide whether its advisory,
source, and duplicate-dependency checks belong in the same policy or separate
CI jobs.
