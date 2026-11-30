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
