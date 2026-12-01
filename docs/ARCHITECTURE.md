# Architecture

Keep DeepSeek Harness as the runtime foundation. Prototype Vision capabilities as Cordis plugins or configuration overlays after review. Preserve upstream session semantics and keep donor implementations outside the core unless a measured gap justifies adoption.

## Upstream seams inspected

- `apps/cli/src/bin.ts` parses invocations and dynamically loads profile boot. `packages/boot/app-boot/src/profile.ts` resolves profile layers and bundle patches, and `profile-plugins.ts` reconciles the profile inventory. Codify Vision defaults as a reviewable profile.
- `packages/core/agent-loop/src/index.ts` registers the Cordis `AgentLoop` service. `agent.ts` implements `ReactLoopAgent`. The native DeepSeek adapter and its request serialization, HTTP/SSE handling, and usage/pricing logic live in `packages/llm/llm-deepseek/src`. Keep provider and tool execution contracts independent.
- `packages/context` supplies repository and session references. `packages/compaction` owns separate compaction plugins. `packages/session` contains JSONL and SQLite persistence, projections, and checkpoint policy. Build on these seams before choosing a second memory store.
- `packages/mcp/mcp-client/src/connection.ts` manages connection lifecycles and reconnect policy. The workspace also has dedicated tool, sandbox, subagent, workflow, and skill packages. Evaluate their contracts and existing tests before adding competing implementations.

## Proposed boundaries

| Capability | Phase 1 design to validate |
|---|---|
| DeepSeek runtime | Use the native provider behind the existing agent loop. Reproduce stream completion, cancellation, usage, and retries with scripted responses. |
| Context and repository intelligence | Compose instructions, selected files, session references, and compaction with explicit token budgets. Evaluate a local symbol map on a fixed repository corpus before adding an LSP service. |
| Persistent memory | Keep durable sessions separate from optional derived memory. Scope records to a workspace, store source and expiry, and support redaction and deletion. |
| Tool orchestration and MCP | Validate calls against schemas and grants at dispatch. Separate discovery from execution and apply deadlines, output bounds, and explicit transport policies. |
| Multi-agent delegation | Use upstream subagent services behind bounded child grants. Give each child a task ID, cancellation signal, deadline, and a budget drawn from the parent. Parent agents review returned results. |
| Research and authorized reverse engineering | Require an explicit target, owner authorization, and data handling scope. Begin with read-only source inspection and cite pinned evidence. |
| Automated verification | Run deterministic checks in disposable directories and record command, exit status, and artifact hashes. Report skipped and blocked checks separately. |
| Checkpointing and recovery | Persist session state at durable turn boundaries. Track tool operation IDs and results. On ambiguous recovery, pause before replaying an external side effect. |
| Reusable skills | Version instruction bundles, declare required capabilities, and enforce grants in the runtime. Keep skill content within the same trust boundary as repository text. |
| Controlled improvement | Propose changes on a branch, evaluate them against fixed fixtures, and require human review. Apply policy and permission changes only through authorized configuration. |
| Security and permissions | Evaluate workspace path, action, destination, and caller before execution. Keep approvals scoped and auditable. Deny grants beyond the enclosing runtime policy. |
| Cost and resources | Track tokens, tool time, concurrency, bytes, and model charges separately. Reserve budget before delegation and reconcile actual usage after completion or cancellation. |

The proposed request path is client → profile → agent loop → provider or policy-gated tool → checkpoint and telemetry. Persist provenance for every replayable tool result. Keep run artifacts separate from secrets and redact durable logs before export.

## Implemented runtime slice

The operator CLI validates configuration and starts the pinned `dsh` headless carrier with a fixed profile patch. The native Cordis loader registers Vision's pure word-count tool. DeepSeek Harness owns provider negotiation, schema projection, tool calls, and session storage. Vision owns admission, timeout, output limits, session-to-workspace mapping, and redacted audit summaries. The workspace is a private empty directory under the Vision state root and is reused for that session. Separate processes restore the same upstream checkpoint.

See the [upstream runtime decision](decisions/0001-upstream-runtime.md), [capability boundary decision](decisions/0002-capability-boundary.md), and [security architecture](SECURITY_ARCHITECTURE.md). The next [subsystem designs](SUBSYSTEMS.md) give the acceptance bar for deferred capabilities.

The [workspace worker](WORKSPACE.md) adds an optional OS boundary for repository operations. The model carrier retains the native conversation and provider route; it asks a bounded worker to query a descriptor-bound mount. The session persists the operator's workspace choice independently of model instructions.

The [platform layer](PLATFORMS.md) separates core state checks from repository isolation. Unsupported worker backends remain unavailable. The standalone installer shares the pinned runtime with development.
