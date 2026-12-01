# DeepSeek Harness baseline

This records the original baseline. The [environment audit](ENVIRONMENT_REPORT.md) supersedes the old SheetJS and selected-test blockers.

The upstream source is [DeepSeek Harness at `841f76d3c51966375ebed9b25512ebce4ac02079`](https://github.com/deepseek-ai/deepseek-harness/tree/841f76d3c51966375ebed9b25512ebce4ac02079), version `0.2.3-alpha.3`. It is a Cordis-based TypeScript monorepo with 452 pnpm workspace projects on this revision. The lockfile pins npm dependencies and the Python SDK has a separate uv lock. Runtime and build dependencies include Cordis, Commander, Vite, TypeScript, tsx, and native Node-API components. The Python SDK declares Python 3.10 or later, Pydantic, and the matching runtime package. See the [architecture](ARCHITECTURE.md) and [notices](../THIRD_PARTY_NOTICES.md).

## Reproduce

Activate the [cloud toolchain](ENVIRONMENT_REPORT.md). From Project Vision, run `bash scripts/bootstrap.sh /workspace/vision-research/upstream`, then run the following commands from that upstream checkout. Keep upstream and generated test artifacts outside Project Vision.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
pnpm dsh --version
```

After resolving egress, review upstream's `allowBuilds` and lifecycle scripts before enabling anything the build needs. Preserve the lockfile and its integrity checks.

The successful independent checks can be repeated without access to the SheetJS CDN:

```bash
node --test .github/review-ownership/{check-approval,publish-approval,publish-approval-cli,delegation-sync,blame-ownership,author-weight}.test.mjs
env -u DEEPSEEK_API_KEY uv run --locked --python "$(command -v python3)" --group test --project python/sdk pytest -ra

CI=1 pnpm --filter @deepseek-ai/dsh-root \
  --filter '@deepseek-ai/dsh-agent-loop...' --filter '@deepseek-ai/dsh-llm-deepseek...' \
  install --frozen-lockfile --ignore-scripts --fetch-retries=0
node native/system/scripts/build.ts --host-addon-only
node node_modules/typescript/bin/tsc -b native/system/tsconfig.json
mkdir -p native/system/test/bin/glibc
cc -std=c11 -O2 -Wall -Wextra -Werror native/system/test/fixtures/flock-oracle.c \
  -o native/system/test/bin/glibc/flock-oracle
node --test native/system/test/{flock,package-matrix,release-packing}.test.js
```

To reproduce the registry release check, install the exact release in a separate scratch directory. Retain the generated npm lockfile there to repeat that artifact install with `npm ci --ignore-scripts`. From Project Vision, run:

```bash
node scripts/smoke-upstream.mjs /workspace/vision-research/upstream /path/to/scratch/node_modules/.bin/dsh
```

The smoke script uses the pinned upstream Messages fixture with a synthetic loopback credential and a read-only headless task.

## Results

| Check | Outcome | Evidence |
|---|---|---|
| Frozen full install | **Blocked**, exit 1 | The proxy denied the lockfile's `cdn.sheetjs.com` request with HTTP 403. pnpm downloaded or reused 1,465 of 1,466 packages. |
| Source build and source CLI | **Blocked**, both exit 1 | The build could not resolve `tsx` after the full install failed. The source CLI could not load `tsx`; after the filtered install it could not load `commander`. |
| Filtered frozen install | **Passed**, exit 0 | The root/agent-loop/DeepSeek subset covered 103 projects. Adding the Typert generator closure again hit the blocked CDN. |
| Upstream mocked TypeScript specs | **Blocked**, exit 1 | The two selected agent-loop and DeepSeek adapter specs did not collect. Both Vite config loaders failed to resolve `@jridgewell/gen-mapping` from the filtered installation. |
| Approval policy | **Passed**, exit 0 | 150 passed, 0 failed, 0 skipped. |
| Python SDK, including scripted model and subprocess fixtures | **Passed**, exit 0 | 365 passed and 54 skipped. Fifty-one skips required built or bundled runtimes and three were platform conditions. The mock cases do not exercise a built TypeScript agent turn. |
| Linux glibc native addon and tests | **Passed**, exit 0 on rerun | Addon compiled and exposed `tryLock`. Initial test starts lacked generated JS and then the C oracle. After generating both, 54 tests passed, 0 failed, 0 skipped. |
| Published upstream CLI | **Passed**, exit 0 | In a separate directory, `npm install --ignore-scripts --no-audit --no-fund --save-exact @deepseek-ai/dsh@0.2.3-alpha.3` installed the release. `./node_modules/.bin/dsh --version` printed `0.2.3-alpha.3`. This verifies the registry artifact; source-to-artifact equivalence was not established. |
| Published CLI with mocked DeepSeek | **Passed**, exit 0 | The read-only headless task printed `hello` from the upstream loopback fixture, which recorded two requests. No paid API access was used. |
| Live model, full Web and desktop, musl release build | **Not run** | Phase 0 uses keyless tests. Full artifacts and the musl compiler were unavailable. |

The source build blocker is an environment egress restriction. Retest with narrow access to `cdn.sheetjs.com` and the unmodified lockfile, then run the build, CLI, and upstream mocked specs. Local commands did not modify upstream tracked files.
