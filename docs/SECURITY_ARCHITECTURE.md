# Security architecture

The CLI is operated by a trusted local user. The model, output stream, tool arguments, upstream corpus, and any future retrieved content are untrusted. npm artifacts and the fixed Cordis patch form part of the executable trust base. Package integrity is pinned and lifecycle scripts are disabled during installation.

| Boundary | Enforcement in this slice | Acceptance evidence or limitation |
|---|---|---|
| Tool authority | The reviewed patch disables execution, file, web, plugin-management, delegation and workflow tools. The only advertised tool is a pure function. | Tests check the exact advertised catalog, malformed input, and an attempted shell tool call. |
| Filesystem | Each session uses private directories with owner and mode checks. Workspace and harness-home symlinks are rejected. Metadata is opened without following symlinks and must be a bounded private regular file. | Traversal, directory-symlink and permission-denial tests. This design assumes exclusive trusted-operator control of ancestor paths and files under the same UID. |
| Sensitive actions | No model-facing write or execution surface is enabled. The operator chooses the endpoint and submits data. | Shell and file controls for a future worker must be OS-enforced and tested separately. |
| Process | The launcher uses the current Node binary and fixed argument vector without a shell, bounded input/output and TERM→KILL cancellation. | Timeout, cancellation and nonzero exits tested. Arbitrary process trees and CPU quotas are outside the current allowance. |
| Network | Configuration accepts the official Messages URL or an explicit local IPv4 HTTP port. Synthetic credentials are fixed for loopback. Existing sessions cannot change model route. | Route restrictions are application validation. OS-enforced egress and redirect behavior are not verified. Use only trusted local fixture endpoints. |
| Secrets | The child receives a small environment and the selected credential. The audit drops content and tool inputs. Operator output filters terminal controls and redacts the active credential and common token forms. | Redaction tests exercise expected formats. Arbitrary secrets in source or prompt content remain the operator's responsibility. |
| Audit | Private atomic metadata retains duration, outcome, tool status and available usage for the last 40 runs. The native conversation store is separate and sensitive. | A turn test verifies content absent from Vision metadata. Native session events can contain conversation and should not be shared as logs. |
| Injection | Prompt instructions are advisory. Permissions are decided outside the conversation; repo instruction discovery and externally loaded skills are disabled. | Tool denial verifies the permission response even when a model requests a prohibited action. |

Run production deployments under an isolated OS identity with network policy, resource controls, and a private state root. Compromised same-user processes and malicious dependency code are outside this prototype's threat model. An interrupted process can leave a run lock. Confirm the worker has terminated before recovering the lock, and inspect the native checkpoint before considering replay.

## Optional workspace worker

The earlier profile description applies to the default session. Opt-in sessions add one repository tool with no writes or arbitrary execution. See the [workspace permission boundary](WORKSPACE.md) for OS controls, filesystem policy, coverage, and explicit limits. The provider network route remains distinct from the worker; provider egress is not governed by the workspace sandbox.

The Windows state checker rejects broad and null DACLs and reparse points before using state. It grants no workspace access. The Linux ignore matcher is a fixed subprocess with an empty environment and a deadline. Ignore rules add visibility restrictions while the worker retains its OS sandbox.
