#!/bin/bash
# Dover Public Schools, new Sixth Grade Annex, wireless clocks (ClickUp 86afyha2q, KAL-790). EDC's one-page System
# Surveyor layout (PRELIMINARY - WIRELESS CLOCKS - Annex - Dover PS, Rachel Bonnema, 3/9/2026): 32 Sapling 16 in
# wireless clocks and one controller ("Bell/Clock controller equipment to be housed in IT Area in Mechanical Room"),
# drawn over the architect's site plan A-004 (1/16" = 1'-0", shown shrunk). A new kind: a whole new clock system with
# its master; job 105 hung 10 clocks on an existing master with no plan.
# usage: build.sh <scratch dir holding orig/layout.pdf>   Run into an empty jobs root; ic.sh then checks and issues it.
# Hand fixes Plot forced are marked HAND (each is a gap in gaps/175-dover-clocks.md).
set -e
S=$(cd "$1" && pwd); R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/175-dover-clocks/work; cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
P="node bin/plot.mjs"; F="Dover Annex"; N="Dover 6th Grade Annex Clocks"; J="$F/$N.plt"
D=$S/orig/layout.pdf; W=$S/w; mkdir -p $W
q() { "$@" > $W/last.json || { cat $W/last.json; exit 1; }; }     # quiet: stop on a refusal

q $P job new "$F" --name "$N" --systems "Clock"
# The layout's plan picture shows the architect's whole 30 x 42 sheet in a 1234 pt wide frame (89.5 to 1323.5 pt):
# 41% of its printed size. The sheet size is a guess from the frame's shape (1.39, as 30 x 42); it gives 27 to 28 ft
# classrooms, which fits. Cropped to the annex and EDC's controller callout so the tags read at 1" = 30'-0".
q $P sheet plan "$J" B01 --file $D --page 1 --crop 430,170,1100,580 --printed '1/16" = 1'"'"'-0"' --shrunk 41%
read BX BY K < <(python3 -I -c "import json; p=json.load(open('$W/last.json'))['result']['plan']; print(p['box']['x'], p['box']['y'], p['pointIn'])")
q $P sheet title "$J" B01 --field site --value "Dover Public Schools, Sixth Grade Annex"
q $P sheet title "$J" B01 --field drawingTitle --value "Annex Plan, Wireless Clocks"
q $P front set "$J" --status Custom --customStatus "Preliminary"    # EDC heads its page PRELIMINARY

# EDC's icons are pixels in the plan picture: find them by the legend icons' colour (job 163's script), then turn
# page points into Sheet inches. 32 GEN clocks and 1 ENCL controller, as the legend counts.
python3 -I "$R/clickup-rebuilds/163-great-meadows/work/ssblob.py" "$D" "$W/blobs.json" > /dev/null
MC=$(python3 -I "$H/spots.py" "$W/blobs.json" "$W/spots.json" "$BX" "$BY" "$K")

# The IT area in the Mechanical Room: the district's network (switch by others), an existing room with no wall layout.
q $P closet add "$J" --floor 1 --name "IT Area" --room "Mechanical Room" --wall existing
q $P closet wall "$J" "IT Area" --wall existing --network others
# EDC's controller: Plot's MC is the Sapling SMA 3000 wall master with the 900 MHz transmitter and 4 relays.
q $P device add "$J" --block MC --sheet B01 --at $MC --location "IT Area, Mechanical Room" --oldTag ENCL-001
q $P device add "$J" --from "$W/spots.json"
# The closet's tag on the controller: Plot stands its words on a clear spot nearby with a leader.
q $P closet spot "$J" "IT Area" --sheet B01 --at $MC
# EDC buys two plain 16 in clocks in the multipurpose room (GEN-008, GEN-009), no guards: the checker made that a must
# fix (gap 1, FIXED: a note for a multipurpose room, still a must in a gym). Its bells note failed job check (gap 2, FIXED).
q $P closet land-all "$J"
# HAND (gap 3, OPEN): EDC calls the controller "Bell/Clock controller", so the master runs the bells, but the page
# shows no relay run to the paging system (the task's paging layout is a separate preliminary). Plot's Z1 note says
# bells run from the paging schedule; nothing on this job says that, and no relay cable is drawn.
# HAND (gap 4, OPEN): the icons and GEN tags are pixels, read by job 163's ssblob.py and by eye (spots.py).

# EDC's red callout, as a plan note in EDC's words.
q $P sheet notes "$J" B01 --add "Bell/Clock controller equipment to be housed in IT Area in Mechanical Room."
q $P front revision "$J" --number A --date 3/9/26 --description "Preliminary wireless clocks (EDC, rebuilt in Plot)" --by EDC
