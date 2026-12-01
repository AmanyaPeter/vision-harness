# Handoff — read-only engineering milestone

Branch `phase-3-5/engineering-intelligence` starts at `9b88d08b597dbd3a259dd6f871d891301ce02e02`, which merged the Phase 1/2 runtime. This branch implements Milestone A, the read-only Milestone B foundation, a limited Milestone C runtime, and provider recovery cases and byte budgets for Milestone D. The [workspace guide](WORKSPACE.md) lists the operation and policy limits.

## Reproduce

Use Linux with Node 24.22.3, a static C toolchain and Bubblewrap with descriptor binding (observed `0.12.0-1~deb13u1`). In the prepared cloud instance use `source /workspace/vision-toolchain/activate.sh`.

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run build
VISION_REQUIRE_WORKSPACE_TESTS=1 npm test
bash scripts/smoke-test.sh
node runtime/cli.mjs diagnostics
```

The frozen Vision install succeeded before changes (642 packages). The original seven tests passed. The extended suite validated 12 tests with no skips on this cloud, including the read-only worker, direct denial of host-file/network/process access, opt-in Cordis tool use, context bounds, a rate-limit retry, and restoration after an interrupted tool stream. Hosted CI may explicitly skip three workspace cases when descriptor mounting is unavailable. No provider credentials were used. The previous source build blocker persists because the SheetJS CDN was checked and returned HTTP 403; the release carrier remains pinned.

## Implementation and evidence

- Bubblewrap provides read-only descriptor binding and namespace isolation. The independently implemented Vision worker uses Linux `openat2`, seccomp and rlimits. There is no unrestricted command or mutation tool.
- The optional Cordis tool returns a bounded inventory, lexical identifier occurrences, literal search, and clipped excerpts. It labels repository observations as untrusted and cannot grant capabilities. No indexing daemon or new npm dependency was added.
- DeepSeek owns inference, tool scheduling, retry and checkpoint handling through the same native carrier. Vision owns directory admission and worker launch, per-run byte budgets, operation audits, and outer deadlines.
- The benchmark fixture is synthetic. Build wall time was 0.400 s and the standalone sandbox suite took 0.184 s on one run. The worker binary was 813,648 bytes. There is no model-quality or speedup claim.
- Repository ignore files, structured or semantic search, compaction threshold and token-budget verification are still missing. Phases 4 and 5 remain pending. Live inference, mutation, authorized test execution, project memory, MCP and skills are untested or unimplemented.

## Environment audit follow-up

The SheetJS endpoint and frozen upstream install now work. The selected agent-loop, DeepSeek adapter and compaction suites passed 306 tests after unsetting Node's startup proxy flag for the synthetic loopback run, as required by upstream. The complete source build passed all 10 gates and the built upstream CLI passed its keyless smoke. See the [environment report](ENVIRONMENT_REPORT.md) for reproducible commands and the proposed setup replacement. The worker now supports literal path matching and preserves the actual match on long UTF-8 lines. Repository ignore policy, deeper navigation and an end-to-end Vision threshold-triggered compaction fixture remain next.

## Independence milestone

The release/vision-v1 branch is based on merge commit f18ff3d2038489d330dc4660a4863c6753c0833c. The runtime separates core state validation from optional repository isolation. The Linux worker keeps its descriptor-mounted Bubblewrap backend. Windows and macOS have no repository backend. Windows has a native private-state DACL validator and installer with a CI lane for verification. See [platform setup](PLATFORMS.md).

The staged installers use the locked DeepSeek release without Codex Cloud. Linux provides core and engineering profiles. The engineering installer probes the isolated worker before promotion. The pinned node-ignore matcher applies root and nested repository exclusions without relaxing the worker's fixed policy.

### Resume here

1. Resolve the Windows private-state gate reported in [platform verification](PLATFORMS.md). Separate PowerShell startup, owner-SID, and DACL checks on a native runner with synthetic NTFS fixtures. Consider a reviewed native security-descriptor adapter if shell startup remains unreliable. Then verify clean-machine Windows and Linux Mint installs. Ubuntu and macOS CI passed at code commit 1805213.
2. Complete structural navigation and automatic-threshold compaction verification. Provider-triggered overflow compaction and restored checkpoints already have a full Vision fixture. Preserve authority boundaries and tool call/result pairing with the native carrier. Measure the existing inventory against an optional pinned structural index.
3. Add a write-enabled backend only after stale-content checks, structured approvals, and rollback tests pass. Then continue controlled execution, memory, MCP, and the later release gates.

Signed artifacts, platform parity, live model verification, and the v1 release gates remain open.

## Bokero foundation

The Bokero feature branch starts from the merged Vision base at e174153. It adds an opt-in, bounded cognitive workspace, operator notes and goals, and deterministic appraisal within Vision's existing session checkpoint. The native agent loop and tool authority remain unchanged. Start with [Bokero’s operator guide](BOKERO.md), then run the strict Linux suite. For the next experiment, add an explicit evidence-verification outcome and compare memory selection against an ordinary Vision control using the same mock responses and task budgets. Preserve the separation between operator reports, fiction, and verified evidence.

At code commit 0c7f0a2, the strict serial Linux suite passed 20 tests with one Windows-only skip. Build, smoke, diagnostics, and the standalone CLI installation check passed. A concurrent local run had timed out in pre-existing retry, interrupted-stream, and worker tests. The serial retry kept the same deadlines. The keyless one-turn control used one model request each and the same native tool catalog for Bokero and ordinary Vision.
