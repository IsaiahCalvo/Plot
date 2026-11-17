#!/bin/bash
# Black Horse Pike Timber Creek, the whole job from EDC's design PDF (rebuilt Nov 17; the Nov 15 job was lost).
# usage: build.sh <scratch dir holding orig/design.pdf>   Run once into an empty jobs root; ic.sh then issues it.
# Hand fixes Plot forced are marked HAND (each is a gap in gaps/169-black-horse-pike.md).
set -e
S=$1; R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/169-black-horse-pike/work; cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
P="node bin/plot.mjs"; J="Black Horse Pike Timber Creek"
python3 -I $H/extract.py $S/orig/design.pdf $S                       # lower.png, second.png, aerial.png
python3 -I $H/bh_spots.py $S/orig/design.pdf $S/spots.json            # 41 antennas (labels matched to icons), 28 taps
bash $H/build-typicals.sh $S                                          # m1..m8.json in $S/w (library M7 -> 103 -> 106 -> 169)
# Project name: EDC writes "Black Horse Pike /Timber Creek"; Plot refuses / in a name (HAND, gap 9).
$P job new "$J" --name "Black Horse Pike - Timber Creek Regional High School" --systems "Cellular Signal Booster"
for m in 1 2 3 4 5 6 7 8; do $P typical new "$J" --kind misc --wiring $S/w/m$m.json; done
$P block add "$J" --name BDA --figure equipment --prefix WP --category Cellular --typical M1
$P block add "$J" --name ANT --figure repeater --prefix ANT --category Cellular --typical M4
$P block add "$J" --name PAN --figure repeater --prefix PAN --category Cellular --typical M6
$P block add "$J" --name LPA --figure repeater --prefix LPA --category Cellular --typical M8
# B01 lower level: gym taken as 150 ft (approximate), snapped to 1" = 40'-0"; blank margins cropped off.
$P sheet plan "$J" B01 --file $S/lower.png --fit
$P sheet scale "$J" B01 --from 4.058,16.621 --to 12.036,16.621 --length "150'" --snap '1" = 40'"'"'-0"'
$P sheet plan "$J" B01 --crop 0,25,1024,815
# B02 second floor: drawn 1.45x the lower plan (B corridor rooms matched), snapped to 1" = 30'-0".
$P sheet add "$J" --section B --name "Second Floor" --floor 2
$P sheet plan "$J" B02 --file $S/second.png --fit
$P sheet scale "$J" B02 --from 2.151,11.189 --to 30.123,11.189 --length "359'" --snap '1" = 30'"'"'-0"'
# B03 roof aerial, NTS. --nts on a plan with no scale changed nothing and Issue kept warning (HAND, gap 7):
# a working scale off the tennis courts (3 court pitches = 144 ft, approximate) first, then --nts.
$P sheet add "$J" --section B --name "Roof Plan" --floor R
$P sheet plan "$J" B03 --file $S/aerial.png --fit
$P sheet scale "$J" B03 --nts
$P sheet scale "$J" B03 --from 3.674,22.325 --to 9.765,22.325 --length "144'"
$P sheet scale "$J" B03 --nts
$P sheet title "$J" B01 --field drawingTitle --value "Lower Level Plan"
$P sheet title "$J" B02 --field drawingTitle --value "Second Floor Plan"
$P sheet title "$J" B03 --field drawingTitle --value "Roof Plan (Aerial)"
$P sheet title "$J" B01 --field site --value "Black Horse Pike / Timber Creek Regional High School"
$P sheet title "$J" B01 --field address --value "501 Jarvis Rd, Sicklerville, NJ 08081"
$P sheet list "$J" > $S/w/sheets.json
python3 -I $H/spots.py $S/w/sheets.json $S/spots.json $S/w          # devices.json, closets.json
python3 -I $H/build-job.py $S/w                                       # 4 closets, riser spots, 45 Devices
python3 -I $H/roof.py $S/w/sheets.json                                # B03 donor words (HAND, gap 8)
# Riser tags on B02 moved off the antennas they covered.
$P closet spot "$J" "IDF B Corridor" --sheet B02 --at 10.843,15.599 --label 14.834,17.373 --width 2 --riser
$P closet spot "$J" "IDF D Corridor" --sheet B02 --at 20.836,9.094 --label 24.000,9.981 --width 2 --riser
# HAND (gap 2): plan note 1 says home run each cable; a booster's coax is a tap trunk.
for s in B01 B02 B03; do $P sheet notes "$J" $s --edit 1 --text "Each head end's coax (J2) runs out of its INSIDE ports as a trunk: from tap to tap, a short jumper from each tap to its antenna, ending on the last antenna of the run. Label both ends of each cable with its tag."; done
# HAND (gap 5): the Legend names the repeater and equipment figures "LENS-3 Antenna", "Clock Repeater", "Gateway".
$P front legend "$J" BDA show --words "WilsonPro Amplifier (Head End)"
$P front legend "$J" ANT show --words "Ceiling Mounted Dome Antenna"
$P front legend "$J" PAN show --words "Wall Mounted Panel Antenna"
$P front legend "$J" LPA show --words "Low Profile Dome Antenna with Reflector"
$P front abbreviation "$J" ANT --meaning "Antenna"; $P front abbreviation "$J" PAN --meaning "Panel Antenna"
$P front abbreviation "$J" WP --meaning "WilsonPro Amplifier"; $P front abbreviation "$J" LPA --meaning "Low Profile Dome Antenna"
# HAND (gap 6): the riser printed a patch panel and switch in each closet; it now names the head end.
$P closet edit "$J" MDF --contents "WP-1-03 (M1)"; $P closet edit "$J" "IDF B Corridor" --contents "WP-1-01 (M1)"
$P closet edit "$J" "IDF C Corridor" --contents "WP-1-02 (M2)"; $P closet edit "$J" "IDF D Corridor" --contents "WP-1-04 (M1)"
# EDC legend items Plot has no part for.
$P bom add "$J" --item "Roof Mount Kit" --description "Non-Penetrating Roof Mount Kit for the donor mast (one per head end, EDC legend)" --part NP-60-200 --qty 4 --system Cellular --where "Roof, WP-1 to WP-4"
$P bom add "$J" --item "Jumper" --maker WilsonPro --description "Wilson-400 Jumper, 2 ft, N-Male to N-Male, tap to antenna (Types M3, M5, M7 note 1)" --part 952302 --qty 28 --system Cellular --where "Each tap"
$P front revision "$J" --number A --date 02/20/25 --description "Design (EDC Rev A, rebuilt in Plot)" --by EDC
