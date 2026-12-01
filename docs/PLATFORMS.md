# Platform architecture and installation

Vision retains the published DeepSeek Harness `0.2.3-alpha.3` with a bounded Cordis profile. The buildable source pin at `841f76d3c51966375ebed9b25512ebce4ac02079` remains the reference. The release carrier preserves the native loop and avoids a permanent fork.

## Pinned upstream code reviewed

- `packages/sandbox/sandbox-local/src/index.ts` selects Bubblewrap then Landlock on Linux, Seatbelt on macOS, and the native ACL runner on Windows. `profiles.ts` assembles platform-specific flags. Its Linux Bubblewrap profile starts with a read-only host-root bind. Vision keeps its narrower descriptor-bound workspace and dedicated syscall filter.
- `packages/sandbox/sandbox-windows-acl/src/{token,runner,path-boundary,grant}.ts` lowers integrity and combines a write-restricted token with ACL grants. The package documents unconfined reads, lack of network confinement, and hard-link and reparse caveats. `packages/subprocess/win32-process` separately owns native process and Job Object handling. Those mechanisms are candidates for later, independently tested worker capabilities.
- `packages/sandbox/sandbox-local/src/profiles.ts` offers macOS Seatbelt for process profiles. Vision does not infer repository parity from a write-restriction profile. `packages/fs/fs-sandbox`, `packages/sandbox/sandbox-policy`, `packages/shell/{bash-sandbox,pwsh-sandbox}`, and `packages/subprocess/subprocess-local` expose the upstream filesystem, permission, shell, and process seams. `apps/cli`, `packages/bundle/web-app`, and `apps/desktop/packaging` are upstream operator and release surfaces, not shipped Vision interfaces.

| Target | Core | Repository worker |
|---|---|---|
| Debian 13 Linux x86-64 | Install and mock sessions verified on the current host | Verified with Bubblewrap descriptor binding, namespaces, seccomp, and read-only mounts |
| Linux Mint and compatible Ubuntu | Native Bash installer prepared; exact distributions still need validation | Engineering installation requires compatible kernel and descriptor-binding Bubblewrap; it fails if the isolated probe cannot start |
| Native Windows | Experimental installer. Windows CI failed in private-state verification | Disabled; upstream ACL backend is insufficient for read/network parity |
| macOS | Hosted macOS core build, tests, and standalone install passed | Disabled pending independent containment verification |
| WSL2 | Optional use of Linux installer within the distribution; not verified | Require a passing worker probe on the selected filesystem, prefer the distro-native filesystem; Windows-mounted workspaces are unverified |

## Install from a trusted checkout

Use Node.js 24.22.3 with npm. The installer uses the committed lockfile with lifecycle scripts disabled. It stages locally, runs build/diagnostics and a credential-free session initialization, and promotes a new directory. Existing install directories are rejected and user configuration and sessions remain separate. It does not install OS packages, modify PATH, bypass Windows execution policy, or publish a release. Choose a trusted user-owned destination.

On Linux Mint or compatible Linux:

```bash
bash scripts/install-linux.sh "$HOME/.local/share/vision/app" core
node "$HOME/.local/share/vision/app/runtime/cli.mjs" diagnostics
```

For the Linux engineering profile use a separate destination and `engineering`. This requires Bash, a static C toolchain, Linux headers, and `/usr/bin/bwrap` with descriptor binding. Required OS packages must come from the chosen distribution, and older Bubblewrap releases may lack the necessary feature.

On native Windows (experimental):

```powershell
.\scripts\install-windows.ps1 -Prefix (Join-Path $env:LOCALAPPDATA 'Vision\app')
node (Join-Path $env:LOCALAPPDATA 'Vision\app\runtime\cli.mjs') diagnostics
```

Only the core profile is exposed. It uses native PowerShell for literal-path DACL verification, rejecting null DACLs, unexpected allow entries, and reparse points. Choose a private NTFS directory with trusted ancestors. If OS policy blocks the helper or the ACL fails verification, the session is denied. This is a session-storage check and supplies no workspace read, process-tree, or network isolation guarantee. WSL is not invoked.

On macOS, run `node scripts/install.mjs "$HOME/Library/Application Support/Vision/app" core`. On POSIX the existing `~/.vision-harness` default is retained to preserve sessions. Windows defaults to `%LOCALAPPDATA%\Vision\state` when its environment supplies a valid absolute location. `VISION_STATE` remains an explicit override.

For a reproducible pre-release source bundle, build from a reviewed commit with `git archive --format=zip -o vision-source.zip HEAD`. The archive includes the lockfile and user-space installers. Native signed artifacts, updates and rollback, uninstallation automation, and clean-machine Windows/Mint release evidence remain open.

## Verification record

At code commit 1805213, the strict Debian cloud suite passed 15 tests with one Windows-only skip. Both install profiles passed and an installed core handled a mock turn outside the checkout. Ubuntu and macOS hosted CI passed their core and standalone installation checks. Native workspace isolation was verified on the Debian cloud worker.

The Windows job built successfully. Its first run hit the ten-second ACL-helper deadline. After preserving only host variables, closing the helper's stdin and increasing the deadline, the retry still failed seven tests with a mix of ACL denials and a timeout. Five passed and four were skipped. Native installer verification sits after the failed tests and did not run. The fail-closed ACL behavior stays in place while the Windows backend is investigated. See the [cross-platform run](https://github.com/AmanyaPeter/vision-harness/actions/runs/46662401521).
