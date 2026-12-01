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

## Next task

Complete Phase 3's repository and context gates. Add a reviewed ignore-rule implementation that cannot loosen the sensitive-path policy and verify it on nested synthetic repositories. Measure coverage of lexical results against an optional structural index. Force compaction in a controlled pinned-provider fixture and assert that constraints and paired tool events survive restoration. Only then add a distinct write-enabled worker with operator approval and stale-content checks.

## Environment audit follow-up

The SheetJS endpoint and frozen upstream install now work. The selected agent-loop, DeepSeek adapter and compaction suites passed 306 tests after unsetting Node's startup proxy flag for the synthetic loopback run, as required by upstream. The complete source build passed all 10 gates and the built upstream CLI passed its keyless smoke. See the [environment report](ENVIRONMENT_REPORT.md) for reproducible commands and the proposed setup replacement. The worker now supports literal path matching and preserves the actual match on long UTF-8 lines. Repository ignore policy, deeper navigation and an end-to-end Vision threshold-triggered compaction fixture remain next.
