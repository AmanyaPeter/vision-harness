#!/usr/bin/env bash
set -euo pipefail
if [[ "$(uname -s)" != Linux ]] || [[ $# -gt 2 ]]; then
  printf 'Usage on Linux: %s [ABSOLUTE_PREFIX] [core|engineering]\n' "$0" >&2
  exit 2
fi
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
if [[ -r /etc/os-release ]]; then
  . /etc/os-release
  printf 'Distribution: %s\n' "${PRETTY_NAME:-unknown}"
fi
printf 'Architecture: %s\n' "$(uname -m)"
command -v node >/dev/null || { echo 'Install Node 24.22.3 or a compatible supported version with npm.' >&2; exit 1; }
node --version
exec node "$root/scripts/install.mjs" "${1:-$HOME/.local/share/vision/app}" "${2:-core}"
