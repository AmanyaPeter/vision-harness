# Cloud environment report

Verified on Debian 13, Linux x86-64, with a 32 GiB memory limit. The cloud toolchain lives under `/workspace/vision-toolchain`. Run `source /workspace/vision-toolchain/activate.sh` in a Bash shell to select it.

| Capability | Observed |
|---|---|
| JavaScript | Node 24.22.3 with Node-API headers, pnpm 11.28.5, npm 11.19.1 |
| Python | 3.12.14, pip 26.2.2 through the working launcher, uv for locked SDK dependencies |
| Native | GCC/G++ 14.2.0, Make 4.4.1, GNU ld 2.44, pkg-config 1.8.1 |
| Data | SQLite CLI 3.46.1, Python-linked SQLite 3.53.1 |
| Utilities | Git 2.56.1, Git LFS 3.6.1, ripgrep 15.2.0, jq 1.7, curl 8.14.1, tar 1.35, unzip 6.00, patch 2.8 |

Onboarding verified write, rename, permission changes, symlinks, and cleanup in the checkout and `/tmp`, subprocess stdout and exit propagation, a localhost HTTP request, C and C++ compilation, SQLite persistence, and Git LFS pointer validation. In Phase 0 the smoke script rechecks subprocess and SQLite behavior. Upstream clones and registry downloads reached GitHub, npm, and PyPI.

Egress is restricted. Git read operations worked. GitHub GraphQL returned Forbidden and the SheetJS CDN CONNECT returned HTTP 403. Rust and Cargo, the musl release toolchain, and desktop dependencies were outside the prepared toolchain. No paid model requests were made.
