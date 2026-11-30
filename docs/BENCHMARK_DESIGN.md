# Evaluation and benchmark design

The executable baseline is `npm test`. Node's test runner can write TAP for a CI consumer with `node --test --test-reporter=tap test/*.test.mjs`. Each test uses synthetic data and, for model cases, a local Messages server. Current evidence is functional verification, with no performance or quality scores across products.

## Future comparison lanes

| Lane | Runtime | Prerequisite |
|---|---|---|
| A | Original DeepSeek Harness and the selected DeepSeek model | Verified source build or separately identified matching release |
| B | Vision and the same DeepSeek model | Same task corpus, model route and allowed tool effects as A |
| C | Codex and a compatible DeepSeek provider | Verify provider wire compatibility, tool semantics and caching before collecting results |
| D | Codex and a supported OpenAI model | Explicitly authorized live credentials and budget |

Define fixtures as a repository revision plus a deterministic starting snapshot, prompt, capability grants, deadline, test oracle, and seed where supported. Restoring a fixture must reset state between repetitions. Use a capability-matched subset for comparisons and report unavailable capabilities separately. Include fresh and resumed tasks, denied operations, transient failures, long context, and irrelevant memory. Separate mock baselines from live runs, and record offered timeouts and pricing date for live trials.

Use one structured run record per sample with lane, runtime hash, task ID and revision, model route, mode, elapsed time, and outcome. Record independently verified completion, test pass rate and correctness. Include reported input, output and cache tokens, provider charges where known, tool attempts and successful calls, recovery outcomes, retained-context checks, memory precision and recall, human interventions, and denied/granted operations. Use null for unavailable measures. Never report zero spend merely because pricing data was missing.

Repeat tasks, retain raw records securely under restricted access, and share redacted aggregate distributions and failure categories. Permission violations are failures regardless of completion. Test a recovery baseline and implementation-change candidates on held-out tasks.

The workspace milestone adds the owned synthetic repository inside the runtime test as a discovery, identifier lookup, excerpt and permission-denial fixture. A single Debian cloud run measured 0.400 s to build and syntax-check, and 0.184 s to run the standalone native isolation test (including Node startup). The compiled worker was 813,648 bytes. The measurement harness reported a maximum child RSS of 45,436 KiB across both commands, rather than isolated worker memory. These are single-host observations and there is no comparative performance claim.
