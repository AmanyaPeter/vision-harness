#!/usr/bin/env bash
set -euo pipefail
prefix=/workspace/vision-toolchain
node_release=node-v24.22.3-linux-x64
sqlite_release=sqlite3_3.46.1-7+deb13u2_amd64.deb

test "$(uname -m)" = x86_64
for tool in corepack python3 git git-lfs rg jq cc c++ make pkg-config curl tar unzip patch dpkg-deb sha256sum; do
  command -v "$tool" >/dev/null
done
python3 -c 'import sqlite3, sys; assert sys.version_info >= (3, 10)'
python3 -m pip --version

mkdir -p "$prefix/bin" "$prefix/cache/uv"
stage=$(mktemp -d "$prefix/.install.XXXXXX")
trap 'rm -rf -- "$stage"' EXIT

download() {
  local url=$1 checksum=$2 filename=$3
  curl --fail --silent --show-error --location --retry 2 "$url" -o "$stage/$filename"
  (cd "$stage" && printf '%s  %s\n' "$checksum" "$filename" | sha256sum --check)
}

if [[ ! -x "$prefix/$node_release/bin/node" || ! -f "$prefix/$node_release/include/node/node_api.h" ]]; then
  download "https://nodejs.org/dist/v24.22.3/$node_release.tar.xz" \
    4f2b175a6d53a5c617a80dba2676238a0688cef28c6da4eba35c7d844e66fcfb "$node_release.tar.xz"
  tar -xJf "$stage/$node_release.tar.xz" -C "$stage"
  mv -T "$stage/$node_release" "$prefix/$node_release"
fi

# This checksum was taken from Debian's signed trixie package index.
if [[ ! -x "$prefix/sqlite/usr/bin/sqlite3" ]]; then
  download "https://deb.debian.org/debian/pool/main/s/sqlite3/$sqlite_release" \
    877b00bd5ab6a3792fdffebd4aeebe0b8178df3c21f0e06f6a3c5186f7a799d9 "$sqlite_release"
  dpkg-deb -x "$stage/$sqlite_release" "$stage/sqlite"
  mv -T "$stage/sqlite" "$prefix/sqlite"
fi

cat > "$prefix/activate.sh" <<'ACTIVATE'
export PATH="/workspace/vision-toolchain/bin:/workspace/vision-toolchain/node-v24.22.3-linux-x64/bin:/workspace/vision-toolchain/sqlite/usr/bin:$PATH"
export COREPACK_HOME=/workspace/vision-toolchain/corepack
export UV_CACHE_DIR=/workspace/vision-toolchain/cache/uv
export UV_PYTHON_DOWNLOADS=never
# Keep local model fixtures on loopback without changing external egress.
for proxy_exceptions in NO_PROXY no_proxy; do
  for loopback in 127.0.0.1 localhost ::1; do
    case ",${!proxy_exceptions-}," in
      *",$loopback,"*) ;;
      *) printf -v "$proxy_exceptions" '%s%s%s' "${!proxy_exceptions-}" "${!proxy_exceptions:+,}" "$loopback" ;;
    esac
  done
  export "$proxy_exceptions"
done
unset proxy_exceptions loopback
export NODE_USE_ENV_PROXY=1
export NODE_EXTRA_CA_CERTS="${NODE_EXTRA_CA_CERTS:-/etc/ssl/certs/ca-certificates.crt}"
ACTIVATE

. "$prefix/activate.sh"
corepack install --global pnpm@11.28.5

cat > "$prefix/bin/pnpm" <<'PNPM'
#!/bin/sh
exec corepack pnpm "$@"
PNPM
cat > "$prefix/bin/pip" <<'PIP'
#!/bin/sh
exec python3 -m pip "$@"
PIP
chmod 755 "$prefix/bin/pnpm" "$prefix/bin/pip"
ln -sfn pip "$prefix/bin/pip3"

test "$(node --version)" = v24.22.3
test "$(pnpm --version)" = 11.28.5
test -f "$prefix/$node_release/include/node/node_api.h"
test "$(sqlite3 :memory: 'SELECT 42;')" = 42

test "$(sqlite3 -batch -bail :memory: "CREATE VIRTUAL TABLE docs USING fts5(content); INSERT INTO docs VALUES('vision'); SELECT content FROM docs WHERE docs MATCH 'vision';")" = vision
python3 -c 'import sqlite3; sqlite3.connect(":memory:").execute("CREATE VIRTUAL TABLE docs USING fts5(content)")'
command -v uv >/dev/null
uv venv --python "$(command -v python3)" "$stage/venv"
"$stage/venv/bin/python" -c 'import sys; assert sys.prefix != sys.base_prefix'

# The base image supplies these tools. Platform extensions belong in the image,
# with recorded versions, rather than best-effort global APT or npm installs.
for tool in cmake ninja rustc cargo clang llvm-config ctags shellcheck gdb gh strace; do
  command -v "$tool" >/dev/null || printf 'Optional tool missing: %s\n' "$tool" >&2
done
if command -v bwrap >/dev/null && bwrap --help | rg -q -- '--ro-bind-fd'; then
  printf 'Bubblewrap supports descriptor binding. Run Vision’s strict workspace tests to verify isolation.\n'
else
  printf 'Bubblewrap descriptor binding missing. Vision workspace mode is unavailable.\n' >&2
fi
printf 'Activate Vision with: source %s/activate.sh\n' "$prefix"
