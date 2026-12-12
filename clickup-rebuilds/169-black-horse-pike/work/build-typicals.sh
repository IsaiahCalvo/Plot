#!/bin/bash
# Rebuild Black Horse Pike's wiring specs m1..m8.json from Plot's library M7 (Nov 17; the Nov 15 copies were lost).
# usage: build-typicals.sh <scratch dir>   (writes <scratch>/w/m1..m8.json; uses a throwaway jobs root <scratch>/jobs)
set -e
S=$1; R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/169-black-horse-pike/work
P="node $R/bin/plot.mjs"; export PLOT_JOBS_ROOT=$S/jobs
mkdir -p $S/jobs $S/w/nv
$P job new Chain --name Chain >/dev/null; $P typical new Chain --kind misc --from-library M7 >/dev/null
$P spec from Chain M7 --out $S/w/m7lib.json >/dev/null
python3 -I $H/rewire-103.py $S/w/m7lib.json $S/w/m7-woodbury.json            # job 103's rewiring
python3 -I $R/clickup-rebuilds/106-northern-valley-cellular/work/make-specs.py $S/w/nv $S/w/m7-woodbury.json
$P job new NV --name NV >/dev/null
for m in 1 2 3 4 5 6; do
  $P typical new NV --kind misc --wiring $S/w/nv/m$m.json >/dev/null
  $P spec from NV M$m --out $S/w/nv-M$m.json >/dev/null                     # Northern Valley's specs as the job held them
done
python3 -I $H/make-specs.py $S/w
for m in 1 2 3 4 5 6 7 8; do $P spec check $S/w/m$m.json | python3 -c "import json,sys; r=json.load(sys.stdin)['result']; print('m$m', 'pass' if r['pass'] else r)"; done
