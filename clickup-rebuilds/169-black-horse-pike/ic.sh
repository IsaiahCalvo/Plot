#!/bin/bash
# Issue Black Horse Pike Timber Creek and render every page to PNG for a look.
# usage: ic.sh [out dir]   (default: a temp folder; the issued PDF also lands beside the PLT)
set -e
R=$(cd "$(dirname "$0")/../.." && pwd); cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
J="Black Horse Pike Timber Creek"; OUT=${1:-$(mktemp -d)}; mkdir -p "$OUT"
node bin/plot.mjs job check "$J" > "$OUT/check.json" || true
node bin/plot.mjs job issue "$J" --out "$OUT/set.pdf" > "$OUT/issue.json"
node bin/plot.mjs job issue "$J" > /dev/null    # the set beside the PLT too
python3 -I - "$OUT" <<'EOF'
import json, sys, pymupdf
o = sys.argv[1]; c = json.load(open(f'{o}/check.json')); i = json.load(open(f'{o}/issue.json'))
ck = c.get('result', {}).get('checks', {}); print('check', c.get('result', {}).get('ok'), {k: v.get('failing', False) for k, v in ck.items() if not v.get('ok')})
print('warnings', json.dumps(i.get('result', {}).get('warnings'))[:3000])
d = pymupdf.open(f'{o}/set.pdf'); print('pages', len(d))
for n, p in enumerate(d, 1): p.get_pixmap(dpi=60).save(f'{o}/p{n:02d}.png')
EOF
echo "$OUT"
