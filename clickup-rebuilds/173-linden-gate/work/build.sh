#!/bin/bash
# City of Linden Municipal Garage, exterior gate add-on to the i-PRO MonitorCast access control (ClickUp 86agrbzw3,
# KAL-742). EDC's one-page aerial design (REV A, 4-30-2026): a new MT11 reader at an electrified pedestrian gate (the
# gate and its lock by the fencing contractor), a composite run in conduit to a new i-PRO Trove1 with one MR52 inside
# the garage, and a shielded RS-485 run from the existing Trove (LP1502) to it. A gate control job: no Plot job before
# this one put a gate on a Mercury bus.
# usage: build.sh <scratch dir holding orig/>   Run into an empty jobs root; ic.sh then checks and issues it.
# Hand fixes Plot forced are marked HAND (each is a gap in gaps/173-linden-gate.md).
set -e
S=$(cd "$1" && pwd); R=$(cd "$(dirname "$0")/../../.." && pwd); H=$R/clickup-rebuilds/173-linden-gate/work; cd "$R"
export PLOT_JOBS_ROOT=${PLOT_JOBS_ROOT:-/mnt/project-files/clickup-rebuilds/jobs/}
P="node bin/plot.mjs"; F="City of Linden"; N="Municipal Garage Gate"; J="$F/$N.plt"
D=$S/orig/design.pdf; W=$S/w; mkdir -p $W
q() { "$@" > $W/last.json || { cat $W/last.json; exit 1; }; }     # quiet: stop on a refusal

q $P job new "$F" --name "$N" --systems "Access Control"
# EDC's page: an oblique aerial (108,396 to 1702.55,1435.05 pt, a 54 ppi picture) with two photos laid over it.
# No scale anywhere: NTS, as EDC's page.
q $P sheet plan "$J" B01 --file $D --page 1 --crop 108,396,1702.55,1435.05
q $P sheet scale "$J" B01 --nts
q $P sheet title "$J" B01 --field site --value "City of Linden Municipal Garage"
q $P sheet title "$J" B01 --field address --value "1901 Lower Rd, Linden, NJ 07036"
q $P sheet title "$J" B01 --field drawingTitle --value "Site Plan, Gate Add-On"
q $P front set "$J" --status Custom --customStatus "Proposed"    # EDC heads its page "Proposed Access Control"

# Spots are EDC's symbols in page points through the plan's box (-2.186,-7.075) and 0.020239 in a point:
# reader (blue cross) 1341,498; new Trove (orange T) 1267,686; existing Trove 562,1020.
# The existing Trove with its LP1502 in the closet area by the Auto Shop: kept, no work on it.
q $P device add "$J" --block ACP --sheet B01 --at 9.188,13.569 --location "Closet Area"
q $P panel set "$J" ACP-1-01 --model MonitorCast
q $P device status "$J" ACP-1-01 existing
# The new Trove1 kit with one MR52 on the inside wall by the boiler room, on the old controller's RS-485.
# Naming an Existing ACP as the controller was refused (gap 1, FIXED).
q $P device add "$J" --block ACP --sheet B01 --at 23.457,6.809 --location "Garage, by the Boiler Room"
q $P panel set "$J" ACP-1-02 --model MonitorCast --controller ACP-1-01 --enclosure MC-T1MK1F4SMC
# The gate: MT11, GRI 4460A, the fencing contractor's electrified lock on the Trove's lock supply, no REX.
# No Mercury gate Typical: A33 bought an HES 9500, a rim exit device and an EPT-2 (gap 2, FIXED: library A38).
q $P device add "$J" --block CR --sheet B01 --at 24.955,3.004 --location "Exterior Gate" --typical A38
q $P device set "$J" CR-1-01 --door "AC-ADDON-1"

# Composite in conduit, "roughly 50-100' away"; the calc buys 100 ft of banana cable.
q $P device set "$J" CR-1-01 --cableLength 100
# The new Trove's MR52 runs on the old Trove's RS-485: Plot gave the subpanel an A1 to a switch it has no use for and
# no RS-485 run at all, since the two Troves share no closet pair (gap 3, FIXED: its own G1 run to ACP-1-01).
# HAND (gap 4): EDC gives no length for the shielded RS-485 and the page has no scale. On EDC's picture the RS-485
# line is 797 pt and the composite 237 pt, which EDC calls 50 to 100 ft: 250 ft at the middle of that range.
q $P device set "$J" ACP-1-02 --cableLength 250

# EDC's two callouts beside the gate and the new Trove, as plan notes (EDC's words, spelling fixed).
q $P sheet notes "$J" B01 --add "AC-ADDON-1: Access controlled gate with new hardware and wiring. The fencing contractor provides the electrified gate. EDC installs a new MT11 reader and all new wiring, in conduit. The gate joins the existing MonitorCast system."
q $P sheet notes "$J" B01 --add "The composite cable runs to a new i-PRO Trove1 inside the garage, roughly 50 to 100 ft away. Its one Mercury MR52 runs on shielded RS-485 from the existing Trove's LP1502, which continues the bus."
# EDC's two site photos, on the Devices they show (Section P).
python3 -I "$H/photos.py" "$D" "$W"
q $P device photo "$J" CR-1-01 --file "$W/gate.jpg" --note "The gate in the fence by the garage's north corner."
q $P device photo "$J" ACP-1-02 --file "$W/trove-wall.jpg" --note "The new Trove1 goes on this wall by the boiler room."
# HAND (gap 5): the calc buys 50 ft of conduit for the outdoor composite run; no Plot rule buys conduit for a run.
q $P bom add "$J" --item "Conduit" --description "Conduit for the gate's composite cable, 50 ft" --qty 1 --system "Access Control"
q $P typical renumber "$J"
q $P front revision "$J" --number A --date 4/30/26 --description "Proposed gate add-on (EDC, rebuilt in Plot)" --by EDC
# The notes block over the open lot, clear of the gate's tag (top right put it beside CR-1-01).
q $P sheet notes "$J" B01 --move 23.5,14.5
