# Project Vision

Project Vision is a modular agent harness based on DeepSeek Harness. This milestone preserves the upstream provider, agent loop and session engine, and adds a restricted Cordis profile, minimal operator CLI, and deterministic runtime tests.

## Install and verify

Use Linux with Node.js 24.22.3. In the prepared cloud environment, activate the toolchain with `source /workspace/vision-toolchain/activate.sh`.

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
bash scripts/smoke-test.sh
node runtime/cli.mjs diagnostics
```

Ordinary tests run against an in-process mock of the DeepSeek Messages API. No paid credentials are used.

## Use the CLI

```bash
node runtime/cli.mjs config
node runtime/cli.mjs tools
node runtime/cli.mjs capabilities
id=$(node runtime/cli.mjs start)
printf '%s\n' 'Count the words in: one two three' | node runtime/cli.mjs submit "$id"
node runtime/cli.mjs history "$id"
printf '%s\n' 'Count what I just gave you again' | node runtime/cli.mjs resume "$id"
```

Live submission requires an existing `DEEPSEEK_API_KEY` in the operator's environment and sends the task to DeepSeek. Live inference is untested here. Set `VISION_MODEL` to an ID supported by the pinned provider. Leave it unset to use the upstream selection. The default model tool counts words. The optional workspace profile grants read-only repository inspection. Neither profile exposes arbitrary commands.

- [Architecture](docs/ARCHITECTURE.md) · [Capability matrix](docs/CAPABILITY_MATRIX.md) · [Security](SECURITY.md)
- [Donor audit](docs/DONOR_AUDIT.md) · [DeepSeek adaptation](docs/DEEPSEEK_ADAPTATION.md) · [Benchmark design](docs/BENCHMARK_DESIGN.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md) · [Handoff](docs/HANDOFF.md) · [Upstream baseline](docs/BASELINE_REPORT.md)
- [Project license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## Inspect an approved repository

The optional read-only worker needs Linux Bubblewrap with read-only descriptor binding and a C toolchain. Use `VISION_WORKSPACE=/path/to/repo node runtime/cli.mjs start` to opt in for that session. It adds source inventory, literal search, identifier lookup, and excerpts. See the [workspace setup and limits](docs/WORKSPACE.md) for the full command sequence and keyless test procedure.

For a standalone installation, see [platform setup](docs/PLATFORMS.md). The macOS core passed hosted CI. Native Windows remains experimental pending its private-state checks.

For the optional fictional cognitive profile, see [Bokero's operator guide](docs/BOKERO.md). Bokero runs on Vision's existing session and permission boundaries.

## Use OpenRouter

Set an explicit model ID and provide the key through your shell.

```bash
export VISION_PROVIDER=openrouter
export VISION_MODEL=openai/gpt-4o
read -rsp 'OpenRouter key: ' OPENROUTER_API_KEY
printf '\n'
export OPENROUTER_API_KEY
id=$(node runtime/cli.mjs start)
printf '%s\n' 'What is the meaning of life?' | node runtime/cli.mjs submit "$id"
```

Use `openrouter/free` instead of `openai/gpt-4o` if you want the free router. Availability and tool support vary by model. GPT-4o is a proprietary model and can incur charges. Start a new Vision session whenever you change the provider or model. The default remains DeepSeek.
