# Roadmap

1. **Phase 0, Genesis.** Review the pinned upstream baseline, donor evidence, and capability boundaries. Resolve the full workspace build blocker or agree on the exact supported subset before implementation.
2. **Phase 1, runtime slice.** Compose a Vision profile on the pinned upstream. Demonstrate a keyless turn with a mocked provider, a policy-gated read-only tool, a persisted checkpoint, and cancellation.
3. **Phase 2, bounded extensions.** Evaluate repository indexing and scoped memory against baseline fixtures, then add MCP and delegated execution under explicit permissions and shared budgets.
4. **Phase 3, maintenance.** Add versioned skills and reviewed harness improvements. Measure compatibility, cost, latency, and recovery before broadening capabilities.

Each phase needs reproducible checks, recorded licensing and provenance for any adopted source, and review of new permissions.

The first runtime slice now runs against the locked upstream release. Finish provider and sandbox tests before activating repository tools. The [handoff](HANDOFF.md) records the next acceptance gate.

The first read-only worker and mock repository workflow are implemented. Verify repository ignore rules and compaction/recovery behavior before approved mutation, command execution, project memory, and MCP.
