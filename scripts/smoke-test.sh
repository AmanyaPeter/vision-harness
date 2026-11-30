#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

for file in AGENTS.md README.md SECURITY.md THIRD_PARTY_NOTICES.md \
  docs/{ARCHITECTURE,ROADMAP,DONOR_AUDIT,ENVIRONMENT_REPORT,BASELINE_REPORT}.md \
  scripts/bootstrap.sh scripts/smoke-upstream.mjs .github/workflows/phase-0.yml; do
  test -s "$file"
done
bash -n scripts/bootstrap.sh scripts/smoke-test.sh
node --version
node --check scripts/smoke-upstream.mjs
python3 - <<'PY'
import json
import re
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

assert sys.version_info >= (3, 10), sys.version
records = json.loads(Path("donors/registry.json").read_text())["repositories"]
assert len(records) >= 13
assert len({record["repository"].lower() for record in records}) == len(records)
for record in records:
    assert re.fullmatch(r"[\w.-]+/[\w.-]+", record["repository"]), record
    assert re.fullmatch(r"[0-9a-f]{40}", record["commit"]), record
    assert record["evidence"] and record["license"] and record["assessment"], record

with tempfile.TemporaryDirectory() as directory:
    database = Path(directory) / "state.db"
    with sqlite3.connect(database) as connection:
        connection.execute("CREATE TABLE smoke (value INTEGER)")
        connection.execute("INSERT INTO smoke VALUES (42)")
    with sqlite3.connect(database) as connection:
        assert connection.execute("SELECT value FROM smoke").fetchone() == (42,)

child = subprocess.run(["node", "-e", "process.stdout.write('vision'); process.exit(7)"],
                       capture_output=True, text=True, timeout=5)
assert (child.stdout, child.returncode) == ("vision", 7)
print(f"Validated {len(records)} donor records, SQLite persistence, and subprocess execution.")
PY
