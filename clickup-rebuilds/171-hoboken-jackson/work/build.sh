#!/bin/bash
# Hoboken Jackson St Pre-K (ClickUp 86achdvt1, KAL-710): EDC's design for the new building, priced two ways.
# One job folder, two PLTs from this one script: Option A (Verkada AL54 locks on WH32 hubs) and Option B
# (Schlage LEBMS locks on Verkada ACCX-HUB-GWE hubs). EDC prices an alternate as its own calculator, so each
# option is a whole set of its own (gaps/171-hoboken-jackson.md gap 2).
# usage: build.sh <scratch dir holding orig/> [A|B|AB]   Run into an empty jobs root; ic.sh then issues both.
# Hand fixes Plot forced are marked HAND (each is a gap in gaps/171-hoboken-jackson.md).
set -e
S=$(cd "$1" && pwd); OPTS=${2:-AB}; R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/171-hoboken-jackson/work; cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
P="node bin/plot.mjs"; F="Hoboken Jackson St"; PS=$S/orig/plan-set-it-markups.pdf; W=$S/w; mkdir -p $W
q() { "$@" > $W/last.json || { cat $W/last.json; exit 1; }; }     # quiet: stop on a refusal
# Read the sources once: the 29 doors off the plan set, EDC's 6 cameras off the System Surveyor markup.
python3 -I $H/doors.py $PS > $W/doors.json
python3 -I $H/markup_img.py $S/orig/camera-markup.pdf $W > $W/blobs.txt
python3 -I $H/fit_markup.py $W/markup-1.png $PS 1 > $W/fit1.txt
python3 -I $H/fit_markup.py $W/markup-2.png $PS 2 > $W/fit2.txt
python3 -I $H/cones.py $W > $W/cameras.txt

build() {   # build <A|B> <project name>
  O=$1; J="$F/$2.plt"
  q $P job new "$F" --name "$2" --systems "Access Control and Video Surveillance"
  q $P sheet add "$J" --section B --name "Floor Plan - Level 2" --floor 2
  # A1.11 cropped to the Pre-K and the MDF (the limit of work); A1.12 cropped to Lobby #2, the only scope on Level 2.
  q $P sheet plan "$J" B01 --file $PS --page 1 --crop 60,40,2160,2030
  q $P sheet plan "$J" B02 --file $PS --page 2 --crop 1100,1580,2110,2012
  q $P sheet key-plan "$J" B02 --from-plan 100,70,2430,2050
  q $P sheet display "$J" all --tone auto
  q $P sheet title "$J" B01 --field site --value "Jackson Street Pre-K School"
  q $P sheet title "$J" B01 --field address --value "38 Jackson Street, Hoboken, NJ 07030"
  q $P sheet title "$J" B01 --field drawingTitle --value "Floor Plan - Level 1"
  q $P sheet title "$J" B02 --field drawingTitle --value "Floor Plan - Level 2 (Lobby #2)"
  # True north 65 degrees clockwise from sheet up, off the architect's north arrow (job 33); project north is up.
  q $P sheet north "$J" B01 --deg 65
  q $P sheet north "$J" B02 --deg 65
  $P sheet list "$J" > $W/sheets.json
  python3 -I $H/spots.py $W $O
  python3 -I $H/build-job.py $W "$J" $O
  q $P closet land-all "$J"
  q $P typical renumber "$J"
  # The calcs: 3-year door licenses, and the camera calc buys no camera license (an EDC mistake, see the gap file).
  q $P schedule licenses "$J" 3 --count LIC-CAM-3Y-CAP=0
  # Loose items the calcs buy that no Device stands for: the credentials and Schlage's install jig (both calcs).
  q $P bom add "$J" --item Cards --description "EV3 Credentials, 100 Pack (part TBD in EDC's calc)" --maker Verkada --part EV3 --qty 1 --system "Access Control"
  q $P bom add "$J" --item Tool --description "Install Jig Kit" --maker ProLock --part "LEB JIG KIT" --qty 1 --system "Access Control"
  q $P front revision "$J" --number A --date 10/27/25 --description "Budgetary design (EDC, rebuilt in Plot)" --by EDC
}
[[ $OPTS == *A* ]] && build A "Jackson Street Pre-K School Option A"
[[ $OPTS == *B* ]] && build B "Jackson Street Pre-K School Option B"
echo done
