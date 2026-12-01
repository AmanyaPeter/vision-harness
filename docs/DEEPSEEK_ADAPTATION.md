# DeepSeek adaptation

Vision uses the native `deepseek-official` path from [pinned DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/tree/841f76d3c51966375ebed9b25512ebce4ac02079). Direct retrieval of [official API documentation](https://api-docs.deepseek.com/) returned HTTP 403 in this environment. Details below come from pinned provider source and fixture evidence. Live model capabilities and deployed defaults still require validation.

- `llm-deepseek/src/{adapter,messages-api,serialize}.ts` builds the native Messages request. It translates system, user, assistant, and tool result blocks. Vision sends the task on stdin and leaves conversation formatting to the adapter.
- `translate.ts` and `replay.ts` carry SSE block identity, thinking and signature deltas, model stop reasons, and replay metadata. Keep reasoning metadata on the native path. The Vision history view exposes tool status and numeric accounting rather than reasoning or tool arguments.
- Use the upstream catalog for context window, reasoning support, and defaults. The API-key adapter follows its model listing only for the official origin and built-in catalog. Set `VISION_MODEL` for a model selection verified within that catalog. A change requires a new Vision session.
- Tool declarations use the native schema projection. Results are paired with call IDs and error status. Local verification tests valid, malformed, and unavailable tools. Structured free-form JSON output was not verified. Validate structured data after parsing before it affects state.
- `transport.ts` parses numeric or date `Retry-After`. Native retry policy is separate. Fixtures still need to exercise 429, interrupted SSE, capability mismatch, and duplicate tool call semantics. Vision enforces an outer process deadline and avoids automatic whole-task replay.
- `translate.ts` maps input, output, cache-read, and cache-write token fields when present. Prefix stability and actual cache hit rate depend on native request content and deployed behavior. No cache or cost performance was measured.
- Vision disables bundled session-log upload and plugin inventory extensions. This reduces additional wire metadata from the profile. The selected endpoint still receives conversation data needed for inference.

The deterministic tests exercise native loopback Messages SSE and multistep tool results. They do not verify network redirects, live authentication, real model reliability, context limits, or model pricing.

The read-only workspace milestone added loopback tests for a 429 with a one-second Retry-After and for an incomplete tool stream. The retry sends the same message list in a single Vision run, and the incomplete stream dispatches no tool and leaves the prior session resumable. Threshold compaction, provider token limits, and live inference remain unverified.

The independence milestone exercises provider-confirmed context overflow in a full Vision session. A synthetic Messages server returns a canonical overflow, delivers a summary, and accepts a resumed request. The fixture verifies that the current operator instruction and summary survive, the oversized historical prefix is replaced, the earlier tool is not replayed, and a fresh process restores the compacted checkpoint. Automatic threshold selection and real model summarization quality remain unverified.
