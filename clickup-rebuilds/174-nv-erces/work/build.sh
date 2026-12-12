#!/bin/bash
# Northern Valley Regional HS at Demarest, public safety ERCES (ClickUp 17tn9e9jn1p, KAL-778). A new kind: an emergency
# responder radio system for the fire code (NFPA 1221, IFC 510), Bergen County P25 700 MHz. One Wilson Public Safety BDA
# (770001, Class A 1 W) with a 24-hour battery kit and a remote annunciator in the 2nd-floor JC, a roof donor, and a passive
# coax DAS on floor 1: 29 omni antennas, 5 two-way splitters, 22 antenna taps and one spur tap (Wilson's RoMBoM, Oct 26).
# Jobs 106 and 169 were commercial cellular boosters (WilsonPro); none had a BDA, battery, annunciator or splitters.
# usage: build.sh <scratch dir holding orig/wilson.pdf>   Run into an empty jobs root; ic.sh then checks and issues it.
# Hand fixes Plot forced are marked HAND (each is a gap in gaps/174-nv-erces.md).
set -e
S=$(cd "$1" && pwd); R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/174-nv-erces/work; cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
P="node bin/plot.mjs"; F="Northern Valley Demarest ERCES"; N="Northern Valley Regional HS at Demarest ERCES"; J="$F/$N.plt"
W=$S/w; mkdir -p $W $S/chain
q() { "$@" > $W/last.json || { cat $W/last.json; exit 1; }; }     # quiet: stop on a refusal

# Typicals: Black Horse Pike's chain (library M7 -> 103 -> 106 -> 169), then this job's make-specs.py.
[ -f $S/chain/w/m4.json ] || bash clickup-rebuilds/169-black-horse-pike/work/build-typicals.sh $S/chain > /dev/null
python3 -I $H/make-specs.py $S/chain/w $W > /dev/null
python3 -I $H/plans.py $S/orig/wilson.pdf $S                                  # f1.png, f2.png (Wilson's plan pictures)

q $P job new "$F" --name "$N" --systems "Emergency Responder Radio (ERCES)"
for m in 1 2 3 4 5 6 7 8 9 10 11 12; do q $P typical new "$J" --kind misc --wiring $W/m$m.json; done
q $P block add "$J" --name BDA --figure equipment --prefix BDA --category Cellular --typical M1
q $P block add "$J" --name ANT --figure repeater --prefix ANT --category Cellular --typical M10
q $P block add "$J" --name SPL --figure repeater --prefix SPL --category Cellular --typical M11

# B01 floor 1: Wilson's plan picture, no scale; the main gym's court taken as 84 ft (a high school court), snapped to 1" = 50'.
q $P sheet plan "$J" B01 --file $S/f1.png --fit
q $P sheet scale "$J" B01 --from 25.284,5.0 --to 29.137,5.0 --length "84'" --snap '1" = 50'"'"'-0"'
# B02 floor 2: the same slide scale as floor 1 (both plans sit on Wilson's slides at one size): 100 slide pt = 101.78 ft.
q $P sheet add "$J" --section B --name "Second Floor" --floor 2
q $P sheet plan "$J" B02 --file $S/f2.png --fit
q $P sheet scale "$J" B02 --from 5,10 --to 9.679,10 --length "102'" --snap '1" = 50'"'"'-0"'
q $P sheet title "$J" B01 --field drawingTitle --value "First Floor Plan, ERCES DAS"
q $P sheet title "$J" B02 --field drawingTitle --value "Second Floor Plan, ERCES Head End"
q $P sheet title "$J" B01 --field site --value "Northern Valley Regional High School at Demarest"
q $P sheet title "$J" B01 --field address --value "150 Knickerbocker Rd, Demarest, NJ 07627"
q $P front set "$J" --status Custom --customStatus "Conceptual"    # Wilson and EDC: conceptual, not construction drawings
$P sheet list "$J" > $W/sheets.json
python3 -I $H/spots.py $W/sheets.json $W > /dev/null

# The head end's closet: Wilson's proposed 2nd-floor JC, stacked over the 1st-floor JC; riser R down to floor 1.
q $P closet add "$J" --floor 2 --room JC --backbone none
bash $W/closet.sh "$J" > $W/closet.json
# Gap 4, FIXED: the SPL Devices branch the trunk (BDA INSIDE to S1, S1's outputs to the spur tap and S3, and so on).
# Gaps 3, 5 and 6, FIXED: the Legend names the BDA and splitters, the splitters ask for no back box, plan note 1 says trunk.
q $P device add "$J" --from $W/devices.json
q $P device part "$J" --from $W/donor-part.json

# The coax EDC buys (Nov 10 BOM): Wilson 952003 plenum for the DAS and 952006 outdoor foam for the donor run, each on
# a 500 ft spool. Gap 2, FIXED: a Cable Type that names its spool is bought in whole spools.
# HAND (gap 11): Plot's J2 and J3 say "Cellular Booster"; an ERCES is no cellular booster.
q $P cable edit "$J" J2 --maker "Wilson Connectivity" --partNumber 952003 --description "1/2 in, 50 Ω, Plenum, 500 ft spool" --application "Coax, ERCES DAS (Indoor Runs)"
q $P cable edit "$J" J3 --maker "Wilson Connectivity" --partNumber 952006 --description "1/2 in, 50 Ω, Outdoor Foam, 500 ft spool" --application "Coax, ERCES Donor Run"

Y=(--system Cellular)
# HAND (gap 7): Plot buys no coax connectors, jumpers or transitions, and no flare tool.
q $P bom add "$J" --item "Connectors" --description "Half-inch plenum N-male field connectors, 10-pack" --maker "Wilson Connectivity" --part 970014-10 --qty 13 "${Y[@]}"
q $P bom add "$J" --item "Jumpers" --description "Six-foot plenum jumper, N-male to N-male" --maker "Wilson Connectivity" --part W603-0016 --qty 28 "${Y[@]}"
q $P bom add "$J" --item "Transitions" --description "BDA transition jumper, 4.3-10 male to N female" --part TBD --qty 2 "${Y[@]}"
q $P bom add "$J" --item "Tool" --description "Half-inch coax preparation and flare tool" --maker "Wilson Connectivity" --part 992208 --qty 1 "${Y[@]}"
# HAND (gap 8): the annunciator's CAT6 lands inside the head end's own Typical, so no field run buys it; and no EPO part.
q $P bom add "$J" --item "Annunciator cable" --description "Annunciator and local EPO / interface cable" --qty 1 "${Y[@]}"
q $P bom add "$J" --item "EPO" --description "Emergency power off station and interface" --qty 1 "${Y[@]}"
# HAND (gap 9): the roof work around the donor: ballast, outdoor box, sleepers and conduit.
q $P bom add "$J" --item "Ballast" --description "Ballast blocks for the nonpenetrating sled" --qty 1 "${Y[@]}"
q $P bom add "$J" --item "Enclosure" --description "Outdoor NEMA 4 enclosure" --qty 1 "${Y[@]}"
q $P bom add "$J" --item "Sleepers" --description "Rooftop sleepers / cable supports" --qty 35 "${Y[@]}"
q $P bom add "$J" --item "Conduit" --description "Rooftop conduit with fittings, ft" --qty 60 "${Y[@]}"
# HAND (gap 10): grounding beyond the ground bar: the donor coax ground kit, C-taps and the conductors.
q $P bom add "$J" --item "Coax ground kit" --description "Half-inch coax ground kit" --qty 1 "${Y[@]}"
q $P bom add "$J" --item "C-taps" --description "Listed grounding C-tap" --qty 2 "${Y[@]}"
q $P bom add "$J" --item "Ground wire" --description "No. 6 solid copper grounding conductor, ft" --qty 25 "${Y[@]}"
q $P bom add "$J" --item "Ground wire" --description "No. 2 stranded copper grounding conductor, ft" --qty 150 "${Y[@]}"
q $P bom add "$J" --item "Consumables" --description "Labels, fasteners, weather seals and firestop" --qty 1 "${Y[@]}"
q $P front revision "$J" --number A --date 11/17/26 --description "Conceptual ERCES DAS after Wilson's RoMBoM (rebuilt in Plot)" --by EDC
