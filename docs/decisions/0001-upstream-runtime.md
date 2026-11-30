# ADR 0001 — Lock the released DeepSeek Harness and extend its profile

**Accepted for the first runtime slice.** Phase 0 verified a published release aligned by version with the source pin. The source workspace still fails on a locked CDN dependency. Use the exact published runtime and tool API with npm integrity records. Keep the upstream checkout for inspection and keyless fixtures.

Load the project-owned Cordis profile and side-effect-free plugin into the native headless runtime. Preserve the native provider, conversation serialization, and session checkpointing. Use a thin operator CLI to bound the process, admit a model endpoint and task, and track a redacted audit. A fork would inherit the maintenance cost of the entire workspace. A second agent loop would discard existing runtime tests and compatibility work.

Source-to-artifact equivalence is still unverified. Changes to the carrier or profile require the loopback tool and resume test, including the exact advertised tool list.
