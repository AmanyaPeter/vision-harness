# Handoff for Phase 1 and the first Phase 2 slice

The branch is `phase-1-2/foundation`, based on main at `1f42d59732777b3887bf5b48d27d824e3021b600`. That commit merged the Phase 0 work. The Phase 1 registry covers 32 repositories with pinned source evidence. The runtime extends DeepSeek Harness `0.2.3-alpha.3` and keeps the source comparison at `841f76d3c51966375ebed9b25512ebce4ac02079`.

## Reproduce

On Linux with Node 24.22.3, run:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
bash scripts/smoke-test.sh
node runtime/cli.mjs diagnostics
```

The direct CLI test starts a Vision session, configures a model through the native profile, submits a task through stdin, and inspects the persisted metadata. The runtime integration test executes a native tool then starts a second carrier process to resume the session. The remaining negative cases cover process failure, cancellation, timeouts, invalid configuration, input limits, secret redaction, filesystem restrictions, and unknown or malformed tool calls.

## Results and known gaps

- Vision installation, build check, smoke check and seven runtime tests passed. The loopback source-independent profile uses the expected native provider and exposes exactly one pure tool.
- The Phase 0 bootstrap and published release mock were rerun successfully. Upstream approval policy passed 150, native glibc passed 54, and the Python SDK passed 365 with 54 skipped. The CDN still returned HTTP 403, so the upstream source build remains blocked. This milestone uses the integrity-pinned published carrier.
- Live inference, cost comparisons, registry license closure review for redistribution, and the OS-level egress and process sandbox are unverified. Donor public issue histories and suites were not systematically audited. See [current status](IMPLEMENTATION_STATUS.md).
- The CLI writes native conversation data under private session storage. Vision audit metadata omits raw task, model and tool content. Interrupted runs can leave a lock requiring operator inspection. Vision associates native session IDs with a completed first turn.

## Next task

Build an OS-isolated read-only repository worker on owned fixtures. Start with an approved workspace and an indexed search operation. Test that absolute paths, parent traversal, symlinks, direct file reads outside the workspace, network access, and process execution are denied at the worker boundary. Then connect the worker through a narrow Cordis tool and add deterministic provider tests for compaction, interrupted streams, retry delays, and tool-call replay.
