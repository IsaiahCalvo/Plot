#!/bin/bash
# Check and issue Northern Valley Demarest ERCES, render each page to PNG and print the BOM for a look.
# usage: ic.sh [out dir]  (default: a temp folder; the issued PDF also lands beside the PLT)
set -e
R=$(cd "$(dirname "$0")/../.." && pwd); cd "$R"; H=$R/clickup-rebuilds/174-nv-erces/work
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
OUT=${1:-$(mktemp -d)}; mkdir -p "$OUT"
J="Northern Valley Demarest ERCES/Northern Valley Regional HS at Demarest ERCES.plt"
node bin/plot.mjs check "$J" > "$OUT/typicals.json" || true
node bin/plot.mjs job check "$J" > "$OUT/check.json" || true
node bin/plot.mjs job issue "$J" --out "$OUT/set.pdf" > "$OUT/issue.json"
node bin/plot.mjs job issue "$J" > /dev/null    # the set beside the PLT too
node bin/plot.mjs schedule show "$J" bom > "$OUT/bom.json"
node bin/plot.mjs schedule show "$J" cable > "$OUT/cable.json"
python3 -I "$H/look.py" "$OUT"
echo "$OUT"
