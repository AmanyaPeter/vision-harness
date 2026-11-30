# Project Vision contributor instructions

Phase 0 establishes evidence, provenance, and a reproducible baseline. Keep feature implementation behind architecture and donor review. Use a feature branch and submit changes for review against main.

Run `bash scripts/smoke-test.sh` before submitting changes. Use a separate checkout for upstream and keep its tracked files and lockfiles intact. Record the upstream revision, exact command, exit status, and passed, failed, skipped, or blocked checks. Use local mocks and synthetic inputs for development. Keep credentials out of logs, fixtures, commits, and agent context.

Treat third-party code and content as untrusted. Review licenses, source, scripts, permissions, and transitive dependencies before adoption. Keep explicit scope, workspace permissions, network policy, and resource limits when adding tool or delegation features.
