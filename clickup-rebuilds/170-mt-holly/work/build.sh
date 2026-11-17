#!/bin/bash
# Mt Holly Schools, the whole job from EDC's 3-page design PDF (KAL-699, Nov 17).
# usage: build.sh <scratch dir holding orig/design.pdf>   Run once into an empty jobs root; ic.sh then issues it.
# Hand fixes Plot forced are marked HAND (each is a gap in gaps/170-mt-holly.md).
set -e
S=$1; R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/170-mt-holly/work; cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
P="node bin/plot.mjs"; J="Mt Holly Schools"; D=$S/orig/design.pdf; W=$S/w; mkdir -p $W
q() { "$@" > $W/last.json || { cat $W/last.json; exit 1; }; }     # quiet: stop on a refusal
pt() { python3 -I $H/pt.py "$J" "$@"; }
BR="John Brainerd School"; FW="Gertrude C. Folwell Elementary School"; HB="Holbein Middle School / BOE Offices"
python3 -I $H/read_doors.py $D $W/doors.json > $W/doors.txt          # 46 doors: Rdr label, reader and hardware squares
python3 -I $H/extract.py $D $W                                        # EDC's aerials and closet photos, as PNG
q $P job new "$J" --name "Mount Holly Schools Verkada Access Control Updates 2025" --systems "Access Control"
# One Sheet per school (Folwell's Equipment Garage inset gets its own). Each plan is EDC's own page, cropped to the
# floor plan picture, with EDC's marks hidden; Devices then go where EDC's squares sat.
q $P sheet add "$J" --section B --name "Folwell First Floor" --floor 1
q $P sheet add "$J" --section B --name "Folwell Equipment Garage" --floor 1
q $P sheet add "$J" --section B --name "Holbein First Floor" --floor 1
q $P sheet plan "$J" B01 --file $D --page 1 --crop 372.9,278.2,1744.3,1476.7 --fit
q $P sheet plan "$J" B02 --file $D --page 2 --crop 443.0,286.3,1834.0,1510.6 --fit     # stops short of the Location 1 photo
q $P sheet plan "$J" B03 --file $D --page 2 --crop 100,290,330,695 --fit
q $P sheet plan "$J" B04 --file $D --page 3 --crop 447.0,317.7,1624.6,1546.3 --fit     # starts right of the Location 1 photo
# No scale on any page. Guessed from the classroom pitch, taken as 30 ft (approximate), snapped to a standard scale.
q $P sheet scale "$J" B03 --from $(pt B03 288,324) --to $(pt B03 288,684) --length "36'"     # garage, 3 bays of about 12 ft
q $P sheet scale "$J" B03 --nts
q $P sheet scale "$J" B01 --from $(pt B01 583.1,1021) --to $(pt B01 834.3,1021) --length "60'" --snap '1" = 30'"'"'-0"'
q $P sheet scale "$J" B02 --from $(pt B02 1413.0,1202.7) --to $(pt B02 1812.0,1202.7) --length "90'" --snap '1" = 30'"'"'-0"'
cp $W/last.json $W/scale-b02.json
q $P sheet scale "$J" B04 --from $(pt B04 470,560) --to $(pt B04 802,560) --length "150'" --snap '1" = 60'"'"'-0"'
q $P sheet layer "$J" all "Plan marks" --hide
# Buildings: one per school, each its own site and address (tags restart per building, Isaiah's ruling).
for s in B01:"$BR" B02:"$FW" B03:"$FW" B04:"$HB"; do q $P sheet building "$J" ${s%%:*} --building "${s#*:}"; done
for s in B01 B02 B04; do q $P sheet own-site "$J" $s; done
q $P sheet title "$J" B01 --field site --value "$BR"
q $P sheet title "$J" B01 --field address --value "100 Wollner Dr, Mt Holly, NJ 08060"
q $P sheet title "$J" B02 --field site --value "$FW"
q $P sheet title "$J" B02 --field address --value "455 Hedding Jacksonville Rd, Mt Holly, NJ 08060"
q $P sheet title "$J" B04 --field site --value "$HB"
q $P sheet title "$J" B04 --field address --value "333 Levis Dr, Mt Holly, NJ 08060"
q $P sheet title "$J" B01 --field drawingTitle --value "Brainerd School Floor Plan"
q $P sheet title "$J" B02 --field drawingTitle --value "Folwell School First and Second Floor Plan"
q $P sheet title "$J" B03 --field drawingTitle --value "Folwell School Equipment Garage"
q $P sheet title "$J" B04 --field drawingTitle --value "Holbein Middle School / BOE Offices Floor Plan"
# EDC's north arrows point down and to the left.
q $P sheet north "$J" B01 --deg 200
q $P sheet north "$J" B02 --deg 225
q $P sheet north "$J" B03 --deg 225
q $P sheet north "$J" B04 --deg 200
# HAND: EDC's black north arrow sits inside the B01 and B02 plan crops and stays when Plan marks hide.
for s in B01 B02; do
  read a b <<< "$(pt $s 1728,1444 1816,1532)"
  q $P shape wipeout "$J" $s --box $(python3 -c "a,b='$a'.split(','),'$b'.split(','); print(f'{a[0]},{a[1]},{float(b[0])-float(a[0]):.3f},{float(b[1])-float(a[1]):.3f}')") --color paper
done
$P sheet list "$J" > $W/sheets.json
python3 -I $H/spots.py $W/doors.json $W/sheets.json $W                 # doors-rows, acp-rows, closets
python3 -I $H/build-job.py $W                                         # 6 closets, 9 controllers, 46 doors
q $P typical renumber "$J"                                            # A6, A28, B5 -> A1, A2, B1
q $P closet land-all "$J"                                             # each controller's network drop on its closet switch
# HAND: a takeover door ("Existing, reused (owner)") reuses its wiring, but its L cables print as new runs with
# estimated lengths (and 250 ft reader warnings); every door here is one, so mark L existing job-wide.
q $P cable edit "$J" L --existing yes
# HAND: the calcs buy no Cat6 for controllers (the old Trove controllers' drops are reused); A1 is only on the ACPs.
q $P cable edit "$J" A1 --existing yes
# Licenses as the calcs buy them: a 3-year door license plus two 1-year licenses per door (HAND: Plot buys one term).
q $P schedule licenses "$J" 3
q $P bom add "$J" --item "License" --maker Verkada --part LIC-AC-1Y-CAP --description "1-Year Door License, Capacity Increase (two per door, after the 3-year license; EDC calc)" --qty 92 --system "Access Control" --where "Brainerd: 18, Folwell: 32, Holbein: 42"
# HAND: the AD34 back plate the calcs buy at every reader; Plot buys the reader alone.
q $P bom add "$J" --item "Back plate" --maker Verkada --part ACC-AD-BP --description "AD34 Single Gang Anodized Aluminum Backplate" --qty 46 --system "Access Control" --where "Brainerd: 9, Folwell: 16, Holbein: 21"
# HAND: Plot has no Sure-Fi wireless reader link; the 3 garage doors' kits go in as loose items.
q $P bom add "$J" --item "Sure-Fi kit" --maker Sure-Fi --description "Access Pro wireless reader link kit, OSDP: Remote Interface at the garage door, Controller Interface at the Trove closet" --qty 3 --system "Access Control" --where "Folwell Equipment Garage, Rdr-1 to Rdr-3"
python3 -I $H/notes.py $W                                             # EDC's closet callouts, markers at the closets
# EDC's aerial of each school as its key plan, and EDC's photos of the existing Trove closets.
q $P sheet key-plan "$J" B01 --file $W/aerial-brainerd.png --width 3
q $P sheet key-plan "$J" B02 --file $W/aerial-folwell.png --width 3
q $P sheet key-plan "$J" B04 --file $W/aerial-holbein.png --width 3
q $P shape picture "$J" B02 --file $W/photo-folwell-loc1.png --box 29.3,8.5,2.7
q $P shape picture "$J" B02 --file $W/photo-folwell-loc2.png --box 0.4,9.5,4.2
q $P shape picture "$J" B04 --file $W/photo-holbein-loc1.png --box 0.4,1.0,3.4
q $P front revision "$J" --number A --date 11/18/25 --description "Design (EDC Rev A, rebuilt in Plot)" --by EDC
