# Job 165: Arbor Terrace Middletown, Eagle Eye cameras (ClickUp 86ac7y9ju)

- Job: jobs/Arbor Terrace/. Built Nov 15 on 8afaaded from EDC's 2-page System Surveyor layout (Oct 15 2025, raster, on the community's marketing floor plans) and the BOM tab of the Eagle Eye calc (i-PRO calc 3.3). 11 Pages, `job check` passes.
- Built: B01 Level 1, B02 Level 2; MDF where EDC drew it (behind the Fireside Lounge), riser mark on B02. Icons found by legend colour (counts match the legend): 6 Eagle Eye DF04 fisheyes (3 per floor), 1 DX01 panoramic bullet outside, 9 existing domes marked Existing (6 on B01, 2 on B02, the kitchen one unplaced as EDC says its spot is not known), and the existing multi-sensor marked Relocate to the hallway by IFE-01, as EDC's note says.
- Scale: none. Guessed 15 ft unit widths (1.25 pt/ft), snapped to 1" = 60'-0" on both floors. C-2-03 then runs about 330 ft, so it has `--extender yes`.

1. GAP (again, job 160) No Eagle Eye products: DF04, DX01, CMVR 520 (EN-BR520), SW28g switch, PR1 cloud licences and the BX004 / BX12 boxes are all missing. The C Block with a typed model now prints maker TBD (better than job 160's "Axis"), but it still buys 8 Axis TP3202 recessed mounts, and Plot buys no recorder or switch.
2. GAP The C Block draws every camera as "N1 Interior Fixed Mini-Dome", so a fisheye and an outdoor bullet print as interior mini-domes in the BOM, the schedule and the detail. There is no generic fisheye or bullet Block to type a model onto.
3. GAP A relocated camera whose old cable is pulled back or extended (EDC's note) has no option: `--reuse-cable` only works with replace, so the BOM line reads "move and run new cable".
4. GAP Licence count: the calc buys 16 PR1 licences (7 new + 9 existing domes moved onto Eagle Eye). Plot has no licence line for existing cameras going onto the new recorder, and the relocated multi-sensor makes 17 cameras against EDC's 16. Not clear from the files whether the multi-sensor gets a licence.
5. NOTE The marketing plans are not to scale, and the blue studio fills are close to the MDF legend blue (129 false MDF hits). The red, purple and orange camera colours were clean.

## FIXED (KAL-606 thread, Nov 16)

1. Fixed with 160-1 (Eagle Eye switches, CMVR, PR1). 4. Partly: an existing camera whose words say Eagle Eye, CMVR or bridge buys a PR1 too. Whether the relocated multi-sensor takes one is still open (design call).

## FIXED (KAL-606 hand-fix thread, Nov 16)

3. Fixed: `device status <tag> relocate --reuse-cable` keeps the old cable (A1 to A1X, off the BOM), as replace does. Its Relocate line reads "Existing Cameras: move and reuse the old cable (pull back or extend)", apart from moves on new cable. Test: test/rebuild-gaps-165-reuse.test.ts.

## FIXED (KAL-606 hand-fix thread, round 2)

2. Fixed: two new Blocks beside the generic C, "Fisheye camera" (library P9, Fisheye Camera – Surface Ceiling) and "Bullet camera" (library Q14, Bullet Camera – Exterior Wall). Their camera row names no maker or part, so a typed model is the one bought, with its maker read from the model (EN- is Eagle Eye). The BOM, the Camera Schedule (Camera Type Fisheye or Fixed, Block Description, Indoor or Outdoor, Manufacturer) and the detail read right. A fisheye with no model aims a full circle on the plan. Use `--block "Fisheye camera"` on the six DF04s and `--block "Bullet camera"` on the DX01. Test: test/rebuild-gaps-165-generic.test.ts.
