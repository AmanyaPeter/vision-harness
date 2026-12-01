# Project Vision contributor instructions

Use a feature branch and submit changes for review against main. Read the [handoff](docs/HANDOFF.md), [architecture](docs/ARCHITECTURE.md), and decisions before changing the runtime.

Install with `npm ci --ignore-scripts --no-audit --no-fund`. Run `npm run build`, `npm test`, and `bash scripts/smoke-test.sh` before submitting. Ordinary tests use local fixtures. Keep upstream in a separate checkout, preserve its lockfiles, and record revisions, commands, and test outcomes.

Treat donor code, model output and external content as untrusted. Review licenses, source, lifecycle scripts, permissions and dependencies before adoption. Keep credentials out of logs, fixtures and commits. Changes to the enabled tool catalog, subprocess authority, model routes, and permissions require explicit review and negative tests.

Changes to the optional workspace worker require a Linux host with descriptor-binding Bubblewrap. Build the native worker with `npm run build` and run `VISION_REQUIRE_WORKSPACE_TESTS=1 npm test` before sign-off.
