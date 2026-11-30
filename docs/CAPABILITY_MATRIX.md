# Capability inheritance matrix

Evidence paths refer to the exact revisions in the [registry](../donors/registry.json). P0 is part of the current milestone, P1 comes after sandbox validation, and P2 needs separate product and permission review.

| Capability | DeepSeek baseline | Comparison or donor | Integration decision | Priority | Evidence and status |
|---|---|---|---|---|---|
| Lifecycle and provider | AgentLoop and Messages adapter | Codex turn and client | Retain upstream release | P0 | `packages/core/agent-loop/src/agent.ts`; exercised with mocked Messages |
| Streaming and tool-call recovery | SSE translation, native registry | Pi agent loop | Retain native registry and add fixture cases | P0 | `packages/llm/llm-deepseek/src/{sse,translate}.ts`; invalid input and unknown tool exercised |
| Plugin registration | Cordis profile overlays | dsh-codex-mcp | Adapt through a trusted Cordis plugin | P0 | `runtime/vision.patch.yml`; one pure tool active |
| Tool discovery | Scoped tool registry | MCP TypeScript SDK, Goose leases | Keep native now, add reviewed MCP interface later | P1 | `packages/core/tools/src/index.ts`; fixed catalog tested, MCP deferred |
| Conversation and recovery | Session projection and JSONL | LangGraph checkpoint contract, Codex rollout | Retain native replay with a Vision session ID | P0 | Session checkpoint and fresh-process resume tested |
| Prompt construction and instructions | System prompt and agent-instructions | Codex TurnContext | Keep built-in assembly; stage user-reviewed input | P0 | Repo instruction reads disabled; explicit task budget tested |
| Compaction and token accounting | compaction-basic and token-meter | Codex compact, Pi loop | Retain policy, add replay fixtures | P1 | No threshold-crossing benchmark yet |
| Context retention and cache replay | Native provider replay and usage mapping | Codex compaction prefix handling | Use model-native metadata | P1 | DeepSeek `translate.ts` and `replay.ts`; cache effectiveness unmeasured |
| Repository maps and semantic navigation | File references and LSP | Aider, Serena, tree-sitter, ripgrep, ast-grep | Start with read-only local index and optional language tools | P1 | Aider `repomap.py`, ast-grep matcher; deferred |
| File edits and patching | File tools | Codex ApplyPatchHandler | Defer to isolated worker with explicit mutation grant | P1 | Built-in file tools are disabled |
| Subprocess and approval | Headless permission and sandbox services | Codex ExecParams | Fixed launcher with timeout; defer arbitrary user/model execution | P0 | Exit, cancellation, timeout, and absent shell tool tested |
| Persistent memory and knowledge graphs | Native session storage | Letta reference; LangGraph store seam | Separate opt-in derived memory; defer graph until measured | P2 | Letta HEAD reviewed here lacks implementation |
| Task planning and skills | Plan mode and skill discovery | Codex skills and plan tool, Hermes | Keep optional upstream capabilities inactive pending policy review | P1 | No discovered skills are loaded by Vision |
| Multi-agent and long turns | Subagent and jobs surfaces | DeerFlow, Goose, OpenHands | Retain interfaces, defer activation | P2 | Bounded grants and replay semantics need tests |
| Research and browser | Web plugins | MarkItDown and Playwright | Separate read-only ingest and browser worker | P2 | Web tools inactive |
| Authorized software investigation | Optional external service | Reverse Engineer Anything, Ghidra | Defer to isolated, opt-in source and metadata inspection | P2 | [Audit](INVESTIGATION_AUDIT.md) |
| Model selection and routing | Provider catalog | OpenCode and Pi | Explicit model preference, defer adaptive routing | P0/P2 | New session required when route changes |
| Evaluation | Upstream snapshots | Promptfoo and SWE-agent | Retain deterministic fixtures and define comparison record | P0 | `npm test`; comparative benchmarks not run |
| Terminal | Headless runner | dsh-code and CodeWhale | Thin CLI over native DSH | P0 | Start, submit, resume, history, tools, config, capabilities, diagnostics |
| Harness improvement | Git and CI | Codex review and verification surfaces | Keep human-reviewed changes on branches | P0 | No self-modification capability |

| Current workspace milestone | Integration decision | Verified state |
|---|---|---|
| Repository observation | System Bubblewrap and independent fixed worker | Read-only mount, denied network and process creation, sampled inventory, lexical symbols, literal search, bounded excerpts |
| Repository context | Cordis tool over native DeepSeek loop | Per-result and per-run byte budgets; native session replay; provider token limits and compaction threshold still require verification |
