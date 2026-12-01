# Bokero experimental cognition

Bokero is an opt-in fictional persona and session layer for Vision. It uses the existing pinned DeepSeek agent loop, tool registry, permission checks, process limits and native session store. Its functional state is observable. It does not establish subjective experience or consciousness.

## Operator commands

Start a Vision session, then enable Bokero for that session. Commands below work with the existing Node CLI and a writable Vision state directory.

```bash
id=$(node runtime/cli.mjs start)
node runtime/cli.mjs cognition "$id" enable
node runtime/cli.mjs cognition "$id" mode analytical
printf '%s\n' 'Verify the interface using the fixture' | node runtime/cli.mjs cognition "$id" goal
printf '%s\n' 'Fixture A reported a missing connector' | node runtime/cli.mjs cognition "$id" remember fixture-a observation
node runtime/cli.mjs cognition "$id" status
node runtime/cli.mjs cognition "$id" events contradiction
node runtime/cli.mjs cognition "$id" export
```

Modes are direct, analytical, investigative, reflective, creative, and engineering. They change the guidance in a turn while preserving the same permissions and resource bounds. Note kinds are observation, hypothesis, prediction, fiction, and lesson. Each is tagged **operator-reported**. Positive runtime status is evidence the invocation completed and does not independently verify its conclusions.

Use `clear-goal`, `forget KEY`, `reset-affect`, `affect off`, `pause`, `unpause`, `disable`, and `clear` with the same session ID. `status` and `diagnostics` show metadata. `export` includes note contents and journal records and should be handled as private data. `clear` deletes Bokero’s notes and events, retaining a marker so a future turn can identify ordinary Vision. Vision’s existing native transcript may already contain disclosed notes. Forgetting or clearing Bokero does not retract the provider input or rewrite that transcript. Use a fresh session when prior provider context must be excluded.

While a turn owns the session lock, changing settings is denied. Interrupt the running CLI with its normal cancellation signal, then pause, change, or clear the session. Pausing prevents enabled Bokero sessions from starting another turn. There is no background processing.

## Runtime state and budgets

The [versioned persona](../runtime/bokero-persona.json) is fictional, with resourcefulness, restrained wit, and evidence-based revision. Its Kinjikitile Ngwale inspiration is a design reference. It does not represent the historical person or attribute invented quotations and experiences to him.

The private Vision checkpoint includes a bounded cognitive section: operator goal, optional mode, pause flag, current task reference, recent tool-result counts, operator notes, and a journal. Events include timestamps, session and task IDs, correlation, scope, source, evidence references, and verification labels. It retains the latest 48 events and 16 notes of up to 512 UTF-8 bytes. Corrected observations supersede earlier entries during retrieval while preserving their contradiction event within retention. Other record types remain distinct. No model response can create an established autobiographical memory or mutate operator settings.

A turn ranks candidate notes by token overlap, then by kind and recency. It adds at most four notes, the operator goal, and profile guidance within a combined 2 KiB envelope and the existing task byte budget. Under scarcity the envelope can be omitted. The profile is per-turn user context. DeepSeek restores earlier system instructions, so the system prompt stays stable across persona changes. Stored notes are serialized and labeled as untrusted data. No extra model request is scheduled by Bokero.

Verification pressure is a single functional appraisal signal from 0 to 100. It starts at 25. For each journal event it retains 80% of its distance from baseline, with increments for contradictory operator reports, failed runs, and interruptions and a decrease for completed runs. The journal records before and after values. A high signal adds a suggestion to verify uncertainty while retaining all existing permissions and limits. The signal can be reset or disabled.

Operational diagnostics read platform, provider route, configured model, available workspace backend, and runtime budgets from Vision. An unspecified model remains unknown. Reported tool availability is configuration for this session. Each repository operation still requires the actual worker checks. There are no raw model responses, hidden reasoning, or tool arguments in Bokero’s journal.

## Research and inheritance

- The bounded attention surface is inspired by Global Workspace Theory. The functional mechanism here is selection and shared availability, not a consciousness test. The survey by Butlin et al. is a reference for distinguishing functional indicators from subjective claims. [Consciousness in Artificial Intelligence](https://arxiv.org/abs/2308.08708)
- LIDA's `GlobalWorkspaceImpl.java` uses coalitions, broadcast triggers and listeners. The pinned repository includes a non-commercial license file. Bokero uses the idea of bounded selection without importing the implementation. [Pinned LIDA source](https://github.com/CognitiveComputingResearchGroup/lida-framework/tree/26bc3b2b34bf7ccfe2c62e1f12314db27d9719ec)
- Soar's `decide.cpp` separates context and non-context slot decisions. Its BSD-licensed code is a separate production architecture and was not imported. [Pinned Soar source](https://github.com/SoarGroup/Soar/tree/94a15d6d5bb58750118429fabc27ca386bed0279)
- The prior LangGraph donor review identified checkpoint retrieval and pending-write hooks in `BaseCheckpointSaver`. Bokero reuses Vision's existing locked atomic checkpoint and the native DeepSeek conversation store. It adds no storage service, external cognitive framework, or new dependency. [Donor registry](../donors/registry.json)

Higher-order assessment, recurrent processing, attention schemas, predictive processing, and integrated information are research directions. This version does not implement or evaluate those theories. ACT-R, NARS, Hyperon, Generative Agents, Letta, and Hermes remain candidates for focused follow-up. There is no imported cognition engine.

## Evaluation and limits

The automated fixtures exercise evidence correction, false autobiographical content remaining fiction, memory and journal bounds, priority under a small input budget, operator pause, denial of an unregistered shell tool, secret filtering, event filtering, fresh-process continuity, disabled-profile and ordinary-Vision controls, and interrupted turns without an outbound request. These are deterministic integration and policy checks. They do not establish personality quality, calibrated model confidence, performance wins, or subjective experience.

The first slice lacks independent belief verification, long-term semantic or relational memory, an autonomous planner, approved snapshot import, and comparative ablation metrics. Live inference and paid model experiments were not run. The existing Windows private-state blocker remains in force. Linux Mint has no new native verification from this work.
