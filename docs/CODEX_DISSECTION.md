# Codex source dissection

Reviewed public Codex commit [`dac56a1ca21a31ce29501061ed7b2a131733e3f7`](https://github.com/openai/codex/tree/dac56a1ca21a31ce29501061ed7b2a131733e3f7). Paths below are relative to `codex-rs`. This is a source review. Codex was not built or run for this milestone.

| Area | Public implementation | Decision for Vision |
|---|---|---|
| Turn lifecycle and input | `core/src/session/turn.rs` has `run_turn` and lifecycle hooks. `session/turn_input.rs` reserves pending work and handles input admission. | Transfer the distinction between accepted input, running turn, and settled result. Keep DeepSeek's loop. |
| Context and instructions | `session/turn_context.rs` constructs `TurnContext`; `turn.rs` records delivered additional context; `core/src/skills.rs` is a facade over skill handling. | Keep context provenance. Load project instructions only as explicitly admitted content. Full discovery parity remains unverified. |
| Compaction and failure recovery | `core/src/compact.rs` assembles compaction history and accounts for attempts. `session/compaction_replacement.rs` handles installing replacements. | Preserve request and tool-pair boundaries during compaction. Do not translate opaque Responses items into Messages without a replay contract. |
| Tools and structured changes | `core/src/tools/registry.rs` separates `ToolExposure` and `ToolExecutor`. The `apply_patch.rs` and `plan.rs` handlers place edits and progress updates behind explicit tool entry points. | Keep the smaller native DeepSeek registry. Reuse behavioral test ideas for mutation authorization and plan state. |
| Shell and approvals | `core/src/exec.rs` defines execution parameters, capture, deadlines, and drain limits. `protocol/src/protocol.rs` exports approval and filesystem/network policy types. | Separate transport from policy. An OS boundary and designated approver must exist before exposing subprocess and file mutation to the model. |
| Events and sessions | `protocol/src/protocol.rs` separates event schemas from rendering. `core/src/rollout.rs` exposes session history integration. | Retain DeepSeek session event schema. Present a smaller redacted Vision audit view rather than a second conversation source of truth. |
| Delegation | `core/src/agent/control.rs` owns agent control. | Preserve parent ownership and bounded child lifetimes in a future Cordis integration. |
| Model and streaming | `core/src/client.rs` and `client_common.rs` use provider and Responses-oriented request types. | Lifecycle events and cancellation transfer. Item serialization, tool schema conventions, cache semantics, reasoning replay, and server-side compaction depend on the provider contract. |
| Terminal and verification | `tui/src/app.rs` owns terminal state. Tool and protocol boundaries expose machine-readable observations. | Keep headless output for verification. Defer terminal UI adoption. A process exit or model assertion alone never proves task correctness. |

For Codex with a DeepSeek-compatible provider, the comparison requires a separately validated Responses-compatible transport. An OpenAI-compatible Chat Completions endpoint alone does not establish compatibility. This milestone neither patched Codex nor attempted live access.
