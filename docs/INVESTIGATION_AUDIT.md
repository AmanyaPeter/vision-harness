# Authorized software investigation

Reviewed Reverse Engineer Anything at [`9f3639f29ff8a35d0b862bfe81c27668d667c14f`](https://github.com/ChristopheAI/reverseengineeranything/tree/9f3639f29ff8a35d0b862bfe81c27668d667c14f). The Git tree has an MIT root license, a Node service, Python Hopper bridge, fixture-driven tests, and platform-specific integration workflows. No code was run against binaries for this review.

| Need | Source evidence | Status and adoption decision |
|---|---|---|
| Service composition and schemas | `src/server/createServer.ts` and the registration modules | Implemented MCP server composition. Any future exposure requires explicit capability grants and per-operation target validation. |
| Binary inspection and function inventory | `src/native/NativeMacOSProvider.ts`, `src/hopper/HopperProvider.ts`, and `src/domain/symbolAnalysis.ts` | Provider abstractions exist. Mac-specific inventory depends on Mach-O tooling. Linux Hopper provisioning is represented in `LinuxHopper.ts` and a separate CI workflow; real operation on this cloud is untested. |
| Dependency and feature evidence | `src/application/EvidenceLedger.ts` and `src/domain/staticRuntimeCorrelation.ts` | Evidence limits and typed correlation exist. A report should distinguish observed facts, inference, and unresolved behavior. |
| Behavior and reconstruction claims | Static/runtime correlation, `tests/reconstructionVerification.test.ts`, `tests/residualUnknown.test.ts` | Fixture coverage is present. Whole-application reconstruction or semantic equivalence is not established by these files. |
| Documentation generation | Evidence export and typed server outputs | Prefer independent Markdown generation from structured findings. A reliable automatic product specification remains a separate acceptance criterion. |
| Execution policies | `src/server/sessionToolPolicies.ts` | Explicit deny-by-default policy objects exist. Vision still requires a separately designed isolated authorization boundary. |

For Linux, evaluate read-only dependency and symbol inventory against a tiny owned ELF fixture using binutils or a dedicated Ghidra worker. Compare the report with fixture source and record missing symbols and provenance. Keep dynamic instrumentation and execution outside this lane. Future acceptance requires recorded ownership or consent, immutable target identities, no external network access by default, bounded storage and execution, and a failed test when an unauthorized target is supplied.
