# Implementation status

| Area | Current state |
|---|---|
| Phase 1 research | 32 pinned repository entries, focused Codex and investigation audits, capability matrix and two ADRs. Depth varies; broader issue-history and donor suite validation remain open. |
| Phase 2 runtime | Pinned released DeepSeek Harness with a Cordis plugin, bound process lifecycle, headless CLI, and native session restoration. |
| Verified safety controls | Pinned one-tool catalog, malformed and unregistered tool denial, private session paths, explicit route selection, input and output bounds, timeout, terminal control filtering, and redacted metadata. |
| Context and compaction | Fixed input budget and native conversation state active. Repository instruction discovery, file selection, and compaction threshold validation are deferred. |
| Deferred product features | General file reads/edits and subprocess execution, mutation approvals, OS network/resource sandboxing, MCP activation, semantic memory, delegation and browser/investigation workers. |
| Release and testing | The npm lock installs the release with lifecycle scripts disabled. Local build checks JavaScript syntax. CI executes the keyless tests. Live inference and cross-product benchmarks remain untested. |

The provider source build remains blocked by the CDN egress failure described in the [baseline report](BASELINE_REPORT.md). The locked release path is the supported milestone rather than a substituted source build.

## Phase 3–5 directive milestone

The opt-in [workspace worker](WORKSPACE.md) adds bounded read-only repository discovery, literal search, identifier lookup and excerpts under verified Linux isolation. Vision keeps the native DeepSeek carrier, replay and session store. The worker is implemented independently and invokes the system Bubblewrap executable. Phase 3 remains partial until repository ignore semantics, deeper navigation and threshold-triggered compaction are verified. Phase 4 project memory and Phase 5 authorized mutation and verification remain pending.

## Genesis to Independence milestone

Core state checks and repository isolation are separated. The source installer stages an independent copy of the lockfile and runtime. The Linux engineering profile verifies the existing sandbox. Native Windows and macOS CI is defined. Both targets keep repository tools disabled. Bounded root and nested ignore rules use pinned node-ignore.

## Bokero experiment

The opt-in Bokero layer now provides per-session operator goals, typed notes, bounded attention, functional verification pressure, and event metadata. It reuses Vision storage and execution. See [Bokero](BOKERO.md) for the commands, fixture scope and research limitations.
