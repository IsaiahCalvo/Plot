#!/bin/bash
# Trenton Public Schools, Darlene C. McKnight ES (ClickUp 17tn9ea1ht5, KAL-725): EDC's Wi-Fi structured cabling design.
# A cabling-only job: new Cat 6A to 57 TPS-supplied access points (EDC takes each down and puts it back), an OS2
# fiber backbone from the 1st floor MDF to two 2nd floor IDFs, patch panels at each closet. TPS does the switching.
# One of seven school packages in the task; this one is the smallest (2 floors, 3 closets).
# usage: build.sh <scratch dir holding orig/>   Run into an empty jobs root; ic.sh then checks and issues it.
# Hand fixes Plot forced are marked HAND (each is a gap in gaps/172-trenton-wap-cabling.md).
set -e
S=$(cd "$1" && pwd); R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/172-trenton-wap-cabling/work; cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
P="node bin/plot.mjs"; F="Trenton McKnight"; N="Darlene C. McKnight Elementary School"; J="$F/$N.plt"
D=$S/orig/design.pdf; W=$S/w; mkdir -p $W
q() { "$@" > $W/last.json || { cat $W/last.json; exit 1; }; }     # quiet: stop on a refusal

q $P job new "$F" --name "$N" --systems "Wireless Access Point Structured Cabling"
q $P sheet add "$J" --section B --name "Second Floor" --floor 2
# EDC's two pages: one floor each, the plan inside the 1:1 Visio frame (169,110 to 1027,614 pt). No scale anywhere.
q $P sheet plan "$J" B01 --file $D --page 1 --crop 169,110,1027,614
q $P sheet plan "$J" B02 --file $D --page 2 --crop 169,110,1027,614
q $P sheet title "$J" B01 --field site --value "Darlene C. McKnight Elementary School"
q $P sheet title "$J" B01 --field address --value "175 Girard Ave, Trenton, NJ 08638"
q $P sheet title "$J" B01 --field drawingTitle --value "First Floor Plan"
q $P sheet title "$J" B02 --field drawingTitle --value "Second Floor Plan"
q $P front set "$J" --status "Budgetary"
q $P sheet list "$J"; cp $W/last.json $W/sheets.json

# EDC's WAP is a ringed white disc with the Wi-Fi mark; its legend reads "Exisitng WAP". --edc-visio now reads that ring
# stencil and names the kind from the legend (gap 1, FIXED), so the 58 icons land as WAP Devices, old tags kept.
q $P device import "$J" --edc-visio $D --sheet B01 --page 1; cp $W/last.json $W/import-b01.json
q $P device import "$J" --edc-visio $D --sheet B02 --page 2; cp $W/last.json $W/import-b02.json
# Scope: Cat 6A to each TPS-supplied WAP, "terminated at the WAP end in a single-port surface-mount biscuit". W5 is that
# detail (gap 2, FIXED: W3 keyed no jack and no box), its AP keyed as the owner's, by others, so no status is needed.
q $P block typical "$J" WAP --typical W5
# The import brought in the Block's default W1; the swap leaves it unused, and job check then asks to renumber. HAND (gap 7).
q $P typical delete "$J" W1

# The three closets EDC drew: MDF on floor 1, IDF 1 (west) and IDF 2 (east) on floor 2. Spots are the closet labels'
# page points through the plan's box (-6.357,-2.162) and 0.037614 in a point: MDF 597.5,514.8; IDF 1 353.1,372.1;
# IDF 2 677.3,460.2. The nearest-closet split gives 23 / 23 / 12 WAPs, one 24-port panel each, as EDC's 3 panels.
# A closet's riser words default to "PP (C6)" though its panel takes CAT6A. HAND (gap 9): typed "PP (C6A)".
q $P closet add "$J" --floor 1 --name MDF --contents "PP (C6A)" --contents "SW (By Others)"
q $P closet add "$J" --floor 2 --name "IDF 1" --contents "PP (C6A)" --contents "SW (By Others)"
q $P closet add "$J" --floor 2 --name "IDF 2" --contents "PP (C6A)" --contents "SW (By Others)"
q $P closet spot "$J" MDF --sheet B01 --at 16.117,17.202
q $P closet spot "$J" "IDF 1" --sheet B02 --at 6.925,11.834
q $P closet spot "$J" "IDF 2" --sheet B02 --at 19.119,15.148
# Fiber: 12-strand OS2 armored plenum, LC (scope 8, EDC BOM). Plot's codes stop at N2, 6-strand single mode. HAND (gap 3).
# The IDFs are on B02 and the MDF on B01, so Plot measures each backbone as the floor rise only (24 ft). HAND (gap 8):
# EDC's calc, 350 ft for the two, split even.
q $P cable add "$J" --code N3 --description "12 Strand, Single Mode OS2, Armored" --application "Fiber Optic Backbone" --installation "Plenum, Indoor"
q $P riser backbone edit "$J" --from "IDF 1" --cables N3 --length 175
q $P riser backbone edit "$J" --from "IDF 2" --cables N3 --length 175
# The racks are TPS's and so is the switching; EDC puts new fiber and Cat 6A patch panels in them (scope 1 and 2.1).
# Plot reads an existing rack with network by others as panels by others too. HAND (gap 4).
for C in MDF "IDF 1" "IDF 2"; do
  q $P closet wall "$J" "$C" --wall existing --rack existing --network others
  q $P gear set "$J" "$C" PP-1 --by edc
done
q $P closet land-all "$J"

# EDC's plans carry no scale and no dimension. HAND (gap 5): a classroom bay, 82.8 pt between corridor walls on page 1,
# taken as 30 ft so Plot can measure runs; EDC's calc assumes 200 ft a drop instead (15,000 ft for 57 drops with waste).
q $P sheet scale "$J" B01 --from 10,10 --to 13.114,10 --length "30'"
q $P sheet scale "$J" B02 --from 10,10 --to 13.114,10 --length "30'"

# Loose items EDC's calc and BOM buy that no Device stands for (gap 6). Fiber: 2 backbones x 12 strands x 2 ends = 48 LC
# (calc 48); the calc's 3 six-position panels hold 36 of the 48 strands, so 4 twelve-fiber LC panels (EDC mistake 4).
q $P bom add "$J" --item "Fiber Connector" --description "LC Connector, Single Mode" --qty 48 --system "Structured Cabling"
q $P bom add "$J" --item "Fiber Adapter Panel" --description "LC Duplex Adapter Panel, 12 Fiber, Single Mode" --qty 4 --system "Structured Cabling"
q $P bom add "$J" --item "Fiber Patch Cord" --description "LC-LC Duplex Patch Cord, Single Mode, 3 m" --qty 6 --system "Structured Cabling"
# Copper cords at both ends of each drop, 5 ft and 7 ft. The calc says Cat 6 on a Cat 6A channel: built as Cat 6A (mistake 3).
q $P bom add "$J" --item "Patch Cord" --description "CAT6A Patch Cord, 5 ft" --qty 58 --system "Structured Cabling"
q $P bom add "$J" --item "Patch Cord" --description "CAT6A Patch Cord, 7 ft" --qty 58 --system "Structured Cabling"
q $P bom add "$J" --item "J-Hook" --description "J-Hook, 2 in" --qty 19 --system "Structured Cabling"
q $P bom add "$J" --item "Firestop" --description "Penetrations, sleeves, core drilling and fire-stop (EDC's own penetrations)" --qty 1 --system "Structured Cabling"
# Scope 7: Option A runs exposed where no ceiling or pathway is; Option B covers those runs in Panduit raceway (BOM 800 ft).
q $P bom add "$J" --item "Raceway (ft)" --description "Panduit surface raceway, hallway and room branch, Option B" --qty 800 --system "Structured Cabling" --option
q $P typical renumber "$J"
q $P front revision "$J" --number A --date 6/11/26 --description "Budgetary design (EDC, rebuilt in Plot)" --by EDC
