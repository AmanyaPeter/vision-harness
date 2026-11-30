#!/usr/bin/env bash
set -euo pipefail
upstream=https://github.com/deepseek-ai/deepseek-harness.git
revision=841f76d3c51966375ebed9b25512ebce4ac02079

if [[ $# != 1 ]]; then
  printf 'Usage: %s DIRECTORY_OUTSIDE_PROJECT\n' "$0" >&2
  exit 2
fi
project=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
checkout=$(realpath -m -- "$1")
if [[ "$checkout/" == "$project/"* ]]; then
  echo 'Choose a directory outside the Project Vision checkout.' >&2
  exit 2
fi

if [[ ! -e "$checkout" ]]; then
  git clone --no-checkout --depth=1 --revision="$revision" "$upstream" "$checkout"
  git -C "$checkout" checkout --detach "$revision"
fi
test "$(git -C "$checkout" rev-parse --show-toplevel)" = "$checkout"
test "$(git -C "$checkout" remote get-url origin)" = "$upstream"
test "$(git -C "$checkout" rev-parse HEAD)" = "$revision"
test -z "$(git -C "$checkout" status --porcelain --untracked-files=no)"
printf 'Pinned upstream %s in %s\n' "$revision" "$checkout"
