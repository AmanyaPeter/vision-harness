#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
temporary=$(mktemp build/.vision-workspace.XXXXXX)
trap 'unlink "$temporary" 2>/dev/null || true' EXIT
"${CC:-cc}" -std=c11 -O2 -Wall -Wextra -Werror -static worker/workspace.c -o "$temporary"
chmod 755 "$temporary"
mv -f -- "$temporary" build/vision-workspace
