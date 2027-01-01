#!/bin/bash
# job.sh "<job folder>" outname
J="$1"; N="$2"; S=/tmp/claude-0/walk; O=$S/out/$N; mkdir -p "$O" "$S/jobs/$J"
rm -f "$S/jobs/$J/"*.plt; cp "/mnt/project-files/clickup-rebuilds/jobs/$J/"*.plt "$S/jobs/$J/"
P=$(cd "$S/jobs/$J"; ls *.plt | head -1)
export PLOT_JOBS_ROOT=$S/jobs
cd /home/user/Plot
SHEETS=$(node bin/plot.mjs sheet list "$J" | python3 -c "
import json,sys;d=json.load(sys.stdin)['result']
print(','.join(s['sheet'] for s in d if s['kind']=='plan' and s['inSet']))")
echo "$J :: $P :: $SHEETS"
IFS=',' read -ra AR <<< "$SHEETS"
for s in "${AR[@]}"; do node bin/plot.mjs page render "$J" $s --dpi 75 --png "$O/pdf75-$s.png" | grep -q '"ok": true' || echo "render fail $s"; done
M1=$(md5sum "$S/jobs/$J/$P" | cut -c1-32)
timeout 600 node $S/bin/walk.mjs "$J" "$P" "$O" "$SHEETS" 2>&1 | grep -E "no tab|ERRORS"
M2=$(md5sum "$S/jobs/$J/$P" | cut -c1-32); [ "$M1" != "$M2" ] && echo "DESK SAVED THE JOB ON OPEN"
cd "$O"; for s in "${AR[@]}"; do echo "== $s"; python3 $S/bin/diff.py desk-$s.png pdf75-$s.png $s > diff-$s.txt; head -12 diff-$s.txt; python3 $S/bin/pair.py desk-$s.png pdf75-$s.png full-$s.png 0 0 1 1 $(python3 $S/bin/box.py desk-$s.png pdf75-$s.png); python3 -c "
from PIL import Image
im=Image.open('full-$s.png'); im.resize((im.width*6//10,im.height*6//10)).save('fullS-$s.png')"; done
