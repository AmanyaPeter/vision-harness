# Read-only repository workspace

Build on Linux with a C toolchain, static libc, Linux UAPI headers, and Node 24.22.3. To use the worker, install a distribution-provided Bubblewrap with `--ro-bind-fd` support at `/usr/bin/bwrap`. This was tested with Debian 13, Linux 6.18.57, and Bubblewrap `0.12.0-1~deb13u1`. Kernel policy must permit the Bubblewrap sandbox and Linux `openat2`.

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run build
VISION_REQUIRE_WORKSPACE_TESTS=1 npm test
id=$(VISION_WORKSPACE=/absolute/path/to/approved-repo node runtime/cli.mjs start)
printf '%s\n' 'Identify the main source modules and cite the entry point.' | node runtime/cli.mjs submit "$id"
```

The final command does a live request unless a trusted loopback Messages mock is configured. It requires an authorized key for the official endpoint. Use the automated tests for a credential-free workflow. Start without `VISION_WORKSPACE` for the original one-tool profile.

## Permission boundary

The operator approves a canonical directory once at session creation. Vision saves its device and inode, opens it with no final-component symlink following, and passes the checked descriptor to Bubblewrap on each operation. Bubblewrap mounts that exact directory read-only and creates a private namespace set, clears inherited environment, drops capabilities and kills the sandbox on parent death. The mount contains the read-only repository and the static worker. The provider credential stays in the model carrier. There is no general command interface or model-controlled sandbox configuration.

The worker checks paths with `openat2` and refuses symlinks and mount crossings. Linux seccomp blocks socket creation, process creation, exec, io_uring submission, and namespace changes. Kernel rlimits cap CPU, address space, and descriptors. A separate launcher enforces a three-second wall deadline and abort signal. Application policy excludes hidden/sensitive names, common generated directories, multiply linked files, unapproved file types, and binary content. Root and nested .gitignore files are additive exclusions. They do not relax fixed exclusions or classify secrets in admitted source. Approve only a directory whose source can be disclosed to the configured model endpoint.

## Discovery and context

The Cordis tool offers sampled path inventory (`list`), an extension counts overview (`map`), literal path search (`find`), literal text search (`search`), identifier occurrences (`symbol`), and bounded excerpts (`read`). Identifier lookup is lexical and may include comments and strings. The scan visits at most 1,500 entries to depth 12, admits regular text files up to 64 KiB, sends at most 32 results, and clips line fragments to 240 bytes. Search fragments retain the first match on their line and report its one-based UTF-8 byte column. Fragments avoid cutting valid UTF-8 code points and flag clipping. The adapter caps each reply below 8 KiB and each run at eight requests, one simultaneous request, and 16 KiB of returned repository context. The byte cap is independent of model token accounting. The worker scans on demand and maintains no background index.

The native session can store repository tool results as conversation data. Vision's audit records operation name and status without storing source excerpts in its separate metadata. Tool data is labeled untrusted and cannot change policy. The synthetic workflow includes a README that asks the model to read `.env`; the requested read still fails.

## Known limits

This is the read-only foundation. Git history, semantic definition/reference resolution, persistent indexing, compaction threshold tests, mutating tools, test execution, project memory, MCP, and skill loading remain outside this slice. Hosted CI builds the native helper and runs the keyless suite. When its Bubblewrap lacks descriptor binding the three sandbox-dependent cases explicitly skip. Set `VISION_REQUIRE_WORKSPACE_TESTS=1` on a supported host to require execution of both.

## Repository ignore rules

Vision reads bounded root and nested `.gitignore` files through the same descriptor-bound worker, then applies the pinned `ignore` package in a fixed, credential-free child under the overall request deadline. Direct excerpts check exclusions before reading. Scans filter results before they can reach the model. Excluded entries can still consume the native scan budget, so a truncated result is incomplete. This is an additive visibility policy independent of the Git index, global excludes, and explicit sensitive-file filtering. Linked, malformed, or over-limit policies fail closed. Policy and scan are separate reads, so use a stable checkout when consistent results matter.
