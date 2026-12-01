# Third-party notices

Phase 0 references third-party repositories for research. It ships no copied donor code, binaries, fixtures, or dependency lockfiles. The bootstrap script retrieves the unmodified upstream separately.

DeepSeek Harness is MIT-licensed, copyright 2026 DeepSeek. Its source-vendored Cordis and related modules carry their own notices. Its wider npm and Python closures have separate license terms and should be audited before redistribution. [Upstream license](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/LICENSE) · [Upstream notices](https://github.com/deepseek-ai/deepseek-harness/blob/841f76d3c51966375ebed9b25512ebce4ac02079/THIRD_PARTY_NOTICES.md)

The [donor registry](donors/registry.json) records observed licenses and file-level evidence at reviewed commits. Before incorporating a component, record the upstream URL, full commit, exact files, applicable licenses and notices, local modifications, and transitive dependencies. Preserve required attribution and obtain approval for unresolved or reciprocal terms.

## Runtime dependencies

Vision now depends on `@deepseek-ai/dsh` and `@deepseek-ai/dsh-tools` version `0.2.3-alpha.3`, published by DeepSeek under MIT. The pinned inspected source is listed above. `package-lock.json` records resolved packages, integrity, and available license metadata. Vision supplies its own profile patch and Cordis plugin. No upstream or donor source files were transplanted. A distribution of bundled dependencies must review their individual notices and licenses.

The optional Linux workspace adapter runs the system-installed **Bubblewrap** executable as a separate process. Tested package `0.12.0-1~deb13u1`, upstream [`2a76602a`](https://github.com/containers/bubblewrap/tree/2a76602a8c71f36c1527cf9fc3417d9149822e0c), LGPL-2.1-or-later for the implementation. The Vision repository does not distribute Bubblewrap or copy its source. The native query worker is original Vision code built with the platform C library. If redistributing the compiled binary, review the toolchain's applicable static-linking and source-distribution terms.

Repository visibility rules use the MIT-licensed `ignore` package, version 7.0.5, at [84d052d](https://github.com/kaelzhang/node-ignore/tree/84d052ddfe7c326b01b306154e06709d6e7e2ed8). Vision depends on the pinned package and carries no copied source.
