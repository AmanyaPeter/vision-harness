# Cloud environment audit

The previous baseline was Debian 13 x86-64 with a 32 GiB memory limit, Node 24.22.3, pnpm 11.28.5, Python 3.12.14, GCC/G++ 14.2.0, and SQLite CLI 3.46.1. Git, npm, and PyPI worked. GitHub GraphQL and the SheetJS CDN returned 403. Phase 3 later verified Bubblewrap 0.12.0. The current host is Debian 13 on Linux 6.18.57 with a four-CPU quota, 32 GiB cgroup memory limit, and about 58 GiB free after the upstream install. The account is UID 1000 and has no sudo.

## Toolchain after activation

Core tool versions stayed compatible. The audit observed the additional tools below without attributing their presence to the updated setup script.

| Area | Functional evidence |
|---|---|
| JavaScript | Node 24.22.3 ran typed input. npm 11.19.1 queried the npm registry. Corepack 0.36.0 ran a package script with pnpm 11.28.5. Node-API headers were present. |
| Python | Python 3.12.14 and pip 26.2.2 worked. Python created an isolated venv with bundled pip 25.0.1. uv 0.13.9 created and ran a second venv using the selected interpreter. Pip downloaded the pinned `packaging==26.4` wheel from PyPI. |
| SQLite | CLI 3.46.1 created a persistent FTS5 table and found the indexed term. Python SQLite 3.53.1 opened that database and verified the match. SQLite development headers were absent. |
| Native and debug | GCC/G++ 14.2.0 compiled and ran static C and dynamic C++ programs. GNU binutils 2.44 archived an object, resolved `main` with `nm`, and confirmed ELF64 with `readelf`. strace 6.13 traced a synthetic process's `execve`. |
| Source control | Git 2.56.1 reached public GitHub refs. Git LFS 3.6.1 generated and strictly validated a local pointer. GitHub CLI 2.46.0 performed a public REST read and a repository GraphQL query. Remote writes and LFS transfers were not tested. |
| Search | ripgrep 15.2.0 found a known source line. Universal Ctags, tree-sitter CLI, and ast-grep were absent. |
| Isolation | Bubblewrap 0.12.0 (Debian `0.12.0-1~deb13u1`) supported descriptor mounts. Direct `unshare` succeeded. Bubblewrap's user, mount, network, and PID namespace IDs differed from the parent. Vision exercised read-only mounts, outside-path denial, native seccomp denial of sockets, exec and process creation, credential exclusion, and process cancellation and deadlines. |
| Missing optional tools | CMake, Ninja, Rust, Cargo, Clang, LLVM tools, Universal Ctags, ShellCheck, GDB, and the musl compiler were absent from the active PATH. |

All listed functional probes exited 0. See the [workspace guide](WORKSPACE.md) for the Linux controls exercised by Vision.

## Setup script review

The configuration draft exposed a 95-line updated setup script. The running instance initially held the earlier setup helper and activation file. The draft and running filesystem are independent, and no installation log confirms the draft ran. Its APT branch cannot provision packages as the current user; a privileged APT failure would also be reported only as a warning. The broad APT package list has no package or image version pin. Unpinned Corepack and uv fallbacks and adding an operator Cargo directory to PATH weaken reproducibility. Its whole-root Bubblewrap smoke command tests a process exit without exercising Vision's descriptor mount and syscall controls.

The [94-line replacement](../scripts/cloud-setup.sh) retains the pinned Node and SQLite checksums, pins pnpm, checks FTS5 and a uv venv, and reports missing optional tools. Pin optional native packages in the base image when a selected feature needs them. The script retains package integrity checks and cloud egress enforcement. It adds proxy exceptions only for loopback fixtures and calls out the strict Vision tests for isolation verification. The replacement ran successfully against the installed toolchain, exercising its reuse path. The saved configuration draft was left for review.

## Pinned upstream and network

SheetJS now returns HTTP 200. At `841f76d3c51966375ebed9b25512ebce4ac02079`, the original `pnpm install --frozen-lockfile --ignore-scripts --fetch-retries=0` exited 0 with all 452 workspace projects in scope. pnpm verified 1,793 lockfile entries. `git diff --exit-code -- pnpm-lock.yaml` confirmed the lockfile was unchanged. DeepSeek's public API documentation returned HTTP 200. No paid or live inference was performed.

The first mock adapter test run failed when Node routed localhost fixtures through the cloud proxy. The pinned upstream's `scripts/test-proxy-environment.ts` explains that Node samples `NODE_USE_ENV_PROXY` before Vitest setup clears it. For the synthetic suite, run `env -u NODE_USE_ENV_PROXY -u DEEPSEEK_API_KEY DSH_SNAPSHOT=replay pnpm exec vitest run packages/core/agent-loop/tests/loop.spec.ts packages/llm/llm-deepseek/tests/adapter.spec.ts packages/compaction/compaction-basic`. Keep platform proxies enabled for external downloads.

The clean synthetic run passed 306 tests across seven files, including the agent loop, DeepSeek adapter, and native compaction suites. The earlier runs with the startup proxy flag produced 37 adapter failures before the effective environment correction. No upstream source or lockfile change was needed.

The complete pinned source build passed with `DSH_GATE_CONCURRENCY=2 DSH_GATE_FAIL_FAST=1 pnpm run build`. The cached retry exited 0 with 10 gates passed, zero failed or skipped, and 408 recorded client artifacts. It took 246.71 seconds in this run. An earlier serial invocation was stopped during its aggregate check after its execution session detached. The two-worker run verified both aggregate checks.

The built upstream CLI also completed the existing loopback headless smoke and returned `hello`. The equivalent raw TypeScript entry printed its version but failed when starting a profile because the bundled Cordis package does not export the inlined `FiberState` const enum. Vision continues to use its pinned published carrier.

## Development readiness

| Milestone | Assessment |
|---|---|
| Repository intelligence and secure workers | Ready for the current Bubblewrap worker and lexical tools. A pinned Node Tree-sitter binding can use the available compiler and Node-API headers; structural search and its exact build system still need validation. |
| Serena, language servers, and native Codex | Python and uv support a separately pinned Serena experiment. Install only the selected language servers. The previously inspected Codex checkout specifies Rust 1.99.1 with clippy, rustfmt, and rust-src; verify the pin at the chosen import revision before adding its native prerequisites. |
| Context engineering and SQLite memory | Ready for local keyless work. SQLite and FTS5 need no external database. Native SQLite extensions would require matching headers. |
| MCP and browser | Node, Python, and loopback work for synthetic MCP development. Server packages and permissions remain separate. Chromium 156.0.8078.79 is installed, but two headless local DOM probes timed out (exit 124) while emitting D-Bus and Fontconfig diagnostics. A separate loopback DevTools Protocol probe returned 42 from a real renderer without disabling the sandbox. Local scripting works; the headless document-rendering path and Playwright integration remain unverified. |
| Authorized investigation and benchmarking | Binutils, GCC, and strace support synthetic, owned fixture inspection. Cgroup limits support controlled benchmarks. Cross-product live benchmarks still need authorized access, budgets, and compatible providers. |

No additional domains are required for the tested Vision and upstream installs. Expand access for browser binaries, language servers, or new package registries only after identifying a specific dependency and observing an actual access requirement.

## Vision verification

Vision was verified separately through `npm ci --ignore-scripts --no-audit --no-fund`, `npm run build`, `VISION_REQUIRE_WORKSPACE_TESTS=1 npm test`, `bash scripts/smoke-test.sh`, and `node runtime/cli.mjs diagnostics`. The frozen install added 642 packages. The twelve Vision tests passed without skips, including the native worker and mock tool integration. Diagnostics confirmed Vision still uses the published pinned DeepSeek Harness 0.2.3-alpha.3 carrier.
