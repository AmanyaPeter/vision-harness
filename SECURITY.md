# Security

Open a private vulnerability report through this repository’s GitHub Security tab if private reporting is enabled. If it is unavailable, contact the repository owner privately. Include the affected revision, impact, and enough evidence for triage. Keep credentials and sensitive data out of reports.

Model output, repository text, MCP responses, skills, and donor code can contain untrusted instructions. The proposed execution boundary authorizes each operation using the caller's workspace, capabilities, and budget. Child agents receive a subset of the parent's grants. External writes, secret access, and network expansion require explicit authorization. Review untrusted artifacts in a separate checkout and begin installation with lifecycle scripts disabled.

Research and reverse-engineering work requires recorded authorization, a defined target, and explicit data handling rules. Use isolated, owned fixtures and limit Phase 0 to source inspection. Keep security decisions and tool execution auditable with redacted logs.

See [Security architecture](docs/SECURITY_ARCHITECTURE.md) for the implemented controls and current threat model. General-purpose agent execution remains outside this first runtime slice.
