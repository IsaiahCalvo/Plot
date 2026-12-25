# Job 54: Borough of Harrington Park, municipal building cameras and intercom (ClickUp 86ak3y5z7)

- ClickUp: read only. Originals in 54-harrington-park/originals/: layout.pdf (System Surveyor export on a street photo of the building front, John Melluso, Aug 28), sow-cameras.docx. Not downloaded: the access control SOW (a blank template).
- Job: jobs/Harrington Park/ ("Borough of Harrington Park, Municipal Building Cameras and Intercom.plt", "Harrington Park Municipal Building.pdf"). Built Nov 14 on 0f45956b.
- 10 pages on 11x17. `job check` passes 10/11: the cones check fails because the two cameras sit on a photo of the front, where a cone has no meaning (gap 1).
- Scope (survey + SOW): CF83-E fisheye over the front entrance, CH53-E multisensor on the east wall by the ramps, a TD63 intercom at the front door with door release, an ACCX-TBL desk station, new CAT6 to a new EDC switch in the basement, conduit basement to first floor.

## How it was built
1. Plan: the survey photo placed --fit, NTS, titled "Front Elevation (Survey Photo)". No working scale, so cable lengths typed by hand (60, 120, 60 ft: my guess, through the basement).
2. Devices at the survey's markers: C-1-01 CF83-E (P1 surface ceiling), C-1-02 CH53-E (R1 = library R9 large arm), IC-1-01 TD63 (A1 = library A9 retyped TD63; electric strike and contact by others, REX motion).
3. IDF in the basement (room by the owner's IT, wall and rack existing); switch set to EDC per the SOW. Desk station as a BOM row. Cameras on A7.

## Plot vs the design
- No calculator on the task; the scope matches the SOW and survey device for device.
- Plot adds a 90 W PoE injector for the CH53-E (from its Typical) and a switch the SOW says EDC provides (model is Plot's pick, JL677A; a 4-port PoE switch would do).
- Beyond the design: riser, system diagram, schedules, door detail with wiring.

## Plot gaps and faults
Broken
1. No elevation or photo Sheet kind: a photo of a building front is treated as a floor plan, so it prints a north arrow, the cones check fails for cameras with no view, and the coverage layer has nothing true to show.
2. The riser still prints "SW (by others)" after `gear set IDF sw1 --by edc` (same as job 51).
3. A9 retyped to TD63 still draws the TD53 (Issue warns); no TD63 in the library.
4. The riser runs the intercom door's local cables (L4 strike, E1, E2) back to the IDF with the A1; only the A1 goes there.

Missing
5. No desk station / tablet stand (ACCX-TBL) Block or Typical; BOM row.
6. The Camera Schedule calls a fisheye under an open portico "Indoor".
7. A new job buys no Verkada licenses until `schedule licenses` is run; nothing warns that a Verkada camera has none.

## Open (EDC's picks, logged, never asked)
- Cable lengths 60/120/60 ft; IDF in the basement; door hardware by others (SOW template blank).
- Licenses 5 years (EDC's usual; no calculator). A new job buys no Verkada licenses until `schedule licenses` is run.
- Not judged in a separate look pass yet.

## Fixed in Plot (Nov 14, PR #383)
- Gap 1: `sheet elevation <job> <sheet> on` marks a plan Sheet as an elevation or photo. Cones are not drawn, no north arrow or bar scale prints, and the cones and plans checks skip it. On a copy of this job, `sheet elevation H B01 on` makes `job check` pass 11/11.
- Gap 3: TD63 is in the library: part verkada-td63 and Typical A20 (TD63 door, keypad notes). Swap A1's drawn part to clear the Issue warning.
- Gap 2: `gear set <job> <closet> <switch> --by edc` now also sets the closet's network choice, so the riser prints "SW (By EDC)".
- Gap 6: a camera whose Location says portico, canopy, soffit, exterior, outside or pole reads Outdoor on the Camera Schedule.
- Gap 7: not a fault on today's build. A new job buys 3-year Verkada licenses with no `schedule licenses` step (checked: LIC-CAM-3Y-CAP on a fresh job).
- Gap 4: Plot homes L4, E1, E2 to the lock power supply in the IDF (Cable Schedule agrees), but the riser draws no LPS box for them to land on. Handed to the riser thread.
- Left: 5 (desk station Block).
