# Job 40: Adelphi University, Garden City campus, Verkada access control (ClickUp 86ajkcq44)

- ClickUp: read only. Originals in 40-adelphi/originals/ (adelphi-design.pdf: one Arch D sheet AC-001, campus map + 30-building controller schedule + general notes; sow.docx). Not downloaded: the Visio .vsdm, calculator .xlsm, questions .docx/.pdf.
- Job: jobs/Adelphi University/ ("Adelphi University Garden City Campus.plt" and .pdf). Built Nov 14 on Plot PR #356 head db2a8340.
- 99 pages on 11x17. `job check` passes 11/11. 390 Devices: 348 doors, 42 panels (29 building ACPs + 13 gate AC12s).
- The design is a controller allowance, not a door layout: 350 five-year licenses, 15 AC12, 16 AC43, 21 AC62, 4 AX11, 32 AL600. Readers, locks, contacts, REX and cable are existing and reused; AD34 is an alternate. Opening spots and panel rooms are TBD (survey).

## How it was built
1. Plan: the design's campus map (vector, colored) cropped as B01 "Campus Controller Plan", working scale off South Ave to Cambridge Ave (~2100 ft, my guess) and printed NTS; tone color; color symbol set.
2. One closet per building ("AHE Panel Room", room TBD, building "AHE Alumni House"...), riser sites separate (each building on the owner's network, no new backbone), wall existing, network by others, rack existing.
3. One ACP per building at its map tag (above the blue number box). Doors as schedule-only Devices, one per license, tags D-AHE-01.., location "Opening NN (owner to locate at field survey)", cable length TBD.
4. Typical A1 (from library A6): Verkada door, existing reader, lock, contact and REX reused. Key rows marked existing (no BOM), cables L1-L4 marked existing, notes for test-before-cutover and AD34 alternate.
5. Public Safety / Gates: 13 AC12, one per gate (typed model, `panel assign --pairs`), at the gate, homed to the PSB booth.
6. BOM rows from the design notes: AX11 x4 (elevators), AC12 x2 + 2 licenses (remote centers), AL600ULACMCB x32, C13 adapters x37 (part ACC-C13 is my guess).

## Plot vs the design
- Plot's own controller picks (blank model) match the design on 28 of 29 buildings: 4-8 doors get one or two AC43, 9-16 one AC62, 26-32 two AC62.
- SWL Swirbul Library: 17 licenses on 1 AC62 in the design, but an AC62 takes 16 doors. Plot adds an AC12 for the 17th. Plot is right; the design is one door short (or one point is a reader-only/elevator).
- Batteries: Plot buys 16 x 4 Ah and 21 x 18 Ah from the boards; the design carries 20 x 4 Ah (likely 4 more for the AX11s).
- Power: Plot buys no AL600 (AC43/AC62 power their locks from the board, wet relays, and the locks are existing). The design carries 32 AL600ULACMCB; kept as BOM rows.
- Beyond the design: per-building riser, panel layouts (types A-F), board schedule, door point schedule, door detail, wall equipment lists per panel room. The design has none of these (a one-page allowance sheet).

## Plot gaps and faults
Broken
1. Panel list and Section H name doors by floor number, not by the Device's tag: D-AHE-01 shows as "D-1-01", D-PSB-01 as "D-1-336" (`panel list`, panel show landings, H termination schedules). Cable conductor tags too: CR-D-01-01 for D-AHE-01. **Fixed Nov 14 (PR #383): a Door Block tag not in floor form (D-AHE-01) is the door's point name on the panel pages, I01 and H. Conductor tags still follow the label rule.**
2. `spec check` crashes ("Cannot read properties of undefined (reading 'find')") when notes is a list of strings; `typical wiring` takes the same file. (Job 38's gap 3 fixed `typical new`, not `spec check`.) **Fixed by Nov 14: spec check takes notes as a list (checked on a copy of X5 with list notes).**
3. A6's card reader swapped with `swap-part --from A1` brings an SE-011 reader whose terminals the L1 landings miss: the Typical fails its check (unpowered reader, missing RS485 terminals). Swap keeps the old landings with no warning at swap time.
4. Cable Schedule for unplaced AC12s at gates (first issue): Termination Location read "AHE Panel Room (TBD)" (the first closet) while To read the PSB switch. Right after `closet land-all PSB` (now PSB room, switch port 2..). Unlanded cables should not borrow the first closet. The Location column of an unplaced AC12 still shows its closet, not its own location field.

Missing
5. No controller-allowance plan: Plot can't say "N doors at this building, spots TBD". Doors had to be 348 schedule-only Devices, and job check's counts test only passes with "owner to locate" wording in each location.
6. A typed panel model is one board: "2x AC43" or a panel of two AC62 can't be typed (`verkadaBoards` returns [typed]); only the blank pick gives two.
7. At-door AC12s draw inside the closet on the riser (C05 draws 13 AC12 inside the PSB Panel Room box), not at their gates.
8. ACP symbols on the site plan print "ACP" with no tag: 30 identical boxes on the campus map; the reader has to match them to the map numbers.
9. No AX11 (elevator I/O) on a panel and no elevator Typical: bought as a BOM row.
10. Existing reused cable is listed per conductor: 1,392 rows, 44 of 99 pages of "existing, length to be verified in field". Wants an option to list existing cable once per door or leave it off. **Fixed Nov 14 (PR #383): `plot schedule existing <job> device|off|each`. Not set on the job (job files are the rebuild thread's to change).**

Awkward
11. `device add --from` with 359 rows took 3 min; 360 `setDevicesField` actions through `plot act` took 53 s.
12. Wall existing + network by others still puts an existing rack, patch panel, cable manager, switch, PDU and UPS in every panel room: 30 of each as (by others) BOM rows and 10 G pages of equipment lists for TBD rooms. An owner network with nothing to add wants no closet gear at all.
13. Typical drawing still shows new 3/4" conduit for existing cable.

## Open (EDC's picks, logged, never asked)
- Panel spots at the map tags; all panel rooms TBD; cable lengths TBD.
- Working scale ~2100 ft across the map (NTS printed).
- Door tags D-<building>-NN (Isaiah's D-4-06 vs CR question still open).
- Not judged in a separate look pass yet.
