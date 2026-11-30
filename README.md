# Project Vision

Project Vision is a modular agent harness based on DeepSeek Harness. Phase 0 establishes the architecture, reviews candidate components, and measures an upstream baseline before implementation.

## Start here

In the prepared cloud environment, run:

```bash
source /workspace/vision-toolchain/activate.sh
bash scripts/smoke-test.sh
bash scripts/bootstrap.sh /workspace/vision-research/upstream
```

On another host, provide Node.js 24.22.3, pnpm 11.28.5 via Corepack, Python 3.10 or newer, Git, and a C compiler. Bootstrap creates or validates a separate detached upstream checkout. See the baseline report for dependency installation, build, and test commands.

- [Architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md)
- [Environment report](docs/ENVIRONMENT_REPORT.md) and [upstream baseline](docs/BASELINE_REPORT.md)
- [Donor audit](docs/DONOR_AUDIT.md) and [machine-readable registry](donors/registry.json)
- [Security](SECURITY.md) and [third-party notices](THIRD_PARTY_NOTICES.md)

Phase 0 requires no model API credentials. The [project license](LICENSE) applies to Project Vision.
