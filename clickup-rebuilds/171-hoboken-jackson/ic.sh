#!/bin/bash
# Check and issue both options of Hoboken Jackson St, render each page to PNG and print the BOM for a look.
# usage: ic.sh [out dir] [A|B|AB]  (default: a temp folder; the issued PDF also lands beside each PLT)
set -e
R=$(cd "$(dirname "$0")/../.." && pwd); cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
OUT=${1:-$(mktemp -d)}; OPTS=${2:-AB}; mkdir -p "$OUT"
for O in A B; do
  [[ $OPTS == *$O* ]] || continue
  J="Hoboken Jackson St/Jackson Street Pre-K School Option $O.plt"; D=$OUT/$O; mkdir -p $D
  node bin/plot.mjs job check "$J" > "$D/check.json" || true
  node bin/plot.mjs job issue "$J" --out "$D/set.pdf" > "$D/issue.json"
  node bin/plot.mjs job issue "$J" > /dev/null    # the set beside the PLT too
  node bin/plot.mjs schedule show "$J" bom > "$D/bom.json"
  python3 -I - "$D" <<'EOF'
import json, sys, pymupdf
o = sys.argv[1]; c = json.load(open(f'{o}/check.json')); i = json.load(open(f'{o}/issue.json'))
ck = c.get('result', {}).get('checks', {}); print(o, 'check', c.get('result', {}).get('ok'), {k: v.get('failing', False) for k, v in ck.items() if not v.get('ok')})
print('warnings', json.dumps(i.get('result', {}).get('warnings'))[:3000])
d = pymupdf.open(f'{o}/set.pdf'); print('pages', len(d))
for n, p in enumerate(d, 1): p.get_pixmap(dpi=60).save(f'{o}/p{n:02d}.png')
EOF
done
echo "$OUT"
