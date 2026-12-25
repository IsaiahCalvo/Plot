# St Leos gap log

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- Desk saved on open: Notes moved on all six plan Sheets (B01 to 11.2,7.0; B02 12.9,19.8; B03 1.3,21.4; B04 20.9,19.3; B05 1.4,20.3; B06 14.9,11.3). Issue prints all six top right. On the aerial/colored plans the desk puts them over buildings (B01 over a white roof, B06 over the Church).


## Nov 9 look pass 2 fixes

See 16-st-leos.md (same heading).

## Nov 10 backdrops merged from the camera layouts

Backup of the .plt and the issued PDF before this round: scratchpad fixbak/leos-merge/. Scripts, merged colour pictures and residual masks: 16-st-leos-lincroft/work/merge1/ (reg.py, crops.py, blobs.py, merge.py with hand boxes in boxes.py; tone step mapclean2.py with wipes.py).

Sources: originals/layout.pdf (access control marks), camera-layout-2025-12-15.pdf, camera-layout-parish-2026-03-30.pdf. Page pictures pulled with `pdfimages -png`. Registration checked by template match on 15 to 39 patches per plan: every pair is pixel aligned, shift 0,0, scale 1 (the taller pages only add rows at the bottom).

Method: base is the access layout. Where it carries an icon, label, note box or arrow, the pixel comes from the December camera layout, which has no mark inside the buildings at those spots. Base marks found by rule (a difference blob whose outline is an edge in the base only) plus hand boxes; the camera layout's own cones, icons and labels are listed by hand and never taken. Then the same tone step as the current pictures (white ground, dark walls, 3x), same pixel size and framing.

- B02 School first floor: new picture plans-clean3/school-first-line-merge1.png (4554x3345). Now whole: the lobby by the east door, "Secur.", "Off.", the second "VP", "B", "G", the E11 stair and the room walls round ACP-1-02 and CR-1-01.
- B03 Parish lower level: plans-clean3/parish-lower-line-merge1.png (2871x2922). The December camera layout has no mark at all on this plan. Now whole: the Boiler room outline and the name "Boiler".
- B04 Parish and gym first floor: plans-clean3/parish-first-line-merge1.png (3900x3300). Now whole: "Chapel", "Confess.", "Vesting", "S." (two), "CCD Off.", "Kitchen", "Girls Lock.", "AAC13", the west rooms' walls, the kitchen, both stairs, the gym door wall with its door swing.
- B05 Early Learning Center: NOT changed. Its backdrop (plans-clean/eclc-aerial.png) is a straight-down aerial from another source, not a cut of these layouts (the layouts show an oblique aerial), and it carries no marks.
- B06 School second floor: NOT changed. The access layout has no mark on that plan (the old mask was empty), so there is nothing to merge.
- The March parish layout (third reading) was lined up and checked. It gave nothing the December one lacks: inside the building it has more marks, and at the gym door it has the same cone.

DECIDED:
- At the gym door (B04, CR-1-06) both the access layout (door icon and label) and both camera layouts (a see-through blue cone) are marked. Used the December camera pixel with the flat cone tint taken back out (alpha 0.49, cone colour BGR 216,111,28, measured on the white floor and the blue lettering under the same cone). This is the designer's own pixel with a tone change; nothing drawn. To undo: empty UNTINT in boxes.py, the spot then prints white.
- Hand boxes dropped from the old tone step where they took out names cut by access marks ("Secur." S, "VP", "B", "Confess./Vesting", "CCD", "Kitchen", "S.", "Girls Lock."): the names are whole now.
- Hand boxes added to the tone step: map tags that the access marks used to hide are taken out as the other tags are (B02 the 1A star and the WATER SHUT OFF stamp by the east door, the lower door swing at the Church Entrance; B03 the WATER SHUT OFF stamp; B04 the Main Entrance star and the entry arrow at the north-west stair); a watermark over the corridor is not an exit tag (B04 by the kitchen); "Kitchen" runs wall to wall and is kept inside the building.
- The Nov 10 "y11" white patches are not carried over: the smears they covered came from the access marks and are gone.

Marks left (white in the new pictures), raw plan pixels:
- B02: door icon 1DR-014 and its label on the wall south of the Boiler room (661,691 to 716,754 and 637,760 to 746,776). The camera layout has FCAM-007's icon and label on the same spot. The wall has a gap of about 24 px there. A sliver by "G" (985,1045, 15x15) where the ACSCTL label meets a camera cone.
- B04: top of the ICMS-001 icon under the MCAM-001 label in the Chapel (398,146, 48x10); a 3 px line at the cone edge by AAC13 (993,847).
- Not marks, in the map itself: letters cut by the map's grid lines and grid labels ("Meeting", "Confess.", "Vesting", "Girls Lock.", "AAC12", "Secur.", "Off.", "104"); "O." under grid label C2 and the faint "Admin. Off." on B04 are taken out as unreadable scraps; "Kitchen" on B04 prints heavy.

Swap: `sheet plan "St Leos" B02|B03|B04 --file ...-merge1.png`. Box, crop and Drawing Scale (1/8") came back unchanged; contrast reset to 27 and was put back with `sheet display "St Leos" B02,B03,B04 --tone color --opacity 100 --contrast 40`. `sheet list` differs only in the three file names; `device list` and `schedule show cable` are the same byte for byte before, after the swap and after the re-issue.

Re-issued `bash sweep/run.sh "St Leos"`: St Leos-check.pdf, 29 pages, 3 warnings (the three existing walls, known). `job check` passes (as before). Pictures: audit-nov9/bg-nov10/leos-merge-B02..B06-before.png and -after.png (B05 and B06 identical before and after).

Still wrong: B03 the IDF 1 closet tag now sits on the "B" of "Boiler" (the name was not there before); not moved, since moving a closet tag changes run lengths. Corridor sides of some rooms are open where the map shows them only as a colour edge. The .plt grew from 3.9 MB to 4.6 MB with the three new pictures.
- Nov 10 hub: B03 (Parish lower level) drawn at 1/4" (was 1/8", a small plan on a blank Sheet) with sheet resize-plan --by 2 and move-plan --by -2,8.3; cable rows identical. The key plan's four Shapes rode off the Sheet with the resize, so their geometry was put back from the backup in the .plt. IDF 1 tag now sits clear of 'Boiler'.

## Nov 10 look pass 12 fixes

Backup before the first change: scratchpad fixbak/look12C/St Leos/. Cable Schedule 53 rows, 0 differ, 2,969 ft before and after; 22 Devices, none moved.

Fixed (job data):
- Door tags (G02, H Sheets, I01): the 13 doors carried the customer's old tags as their door names, some of them twice (1DR-001 on four doors, 1DR-002 on two). Each door's own name is cleared (`device set <tag> --door ""`) so it prints as the set's D-P1-01, D-1-01 to D-1-12, matching the cable tags (CR-D-01-01 ...), and the customer's label pair goes in Old Tag as the layout prints it (`--oldTag "1DR-006 AC13"`). Ports unchanged.
- Bill of Materials, Other Items: rows AC13 and AC2 now read Where "Gym (CR-1-06)" / Item D-1-06 and "Church Entrance (CR-1-02)" / Item D-1-02.
- H01 "Typical for ACP-1-02": ACP-1-02 (the maglock door, Typical B1) was grouped with ACP-1-01 because Plot groups panels by parts only. `panel port "St Leos" CR-1-02 --board A --port "Door 1"` (the port it already had) pins it and gives it its own Panel Type page. Types now: A H01 ACP-1-01, B H02 ACP-1-02, C H03 ACP-1-03, D H04 ACP-1-04, E H05 ACP-P1-01. The set is 30 pages (was 29); the sweep script put H02 in revision 0.

Fixed (backdrops, round 6; scripts in 16-st-leos-lincroft/work/round6/, pictures audit-nov9/bg-nov10/leos6-B02|B03|B04|B06-before/-after.png):
- New pictures plans-clean3/school-first-line-r6.png (B02), parish-lower-line-r6.png (B03), parish-first-line-r6.png (B04), school-second-line-r6.png (B06), same pixel sizes; box, crop and scale unchanged; display put back to color 100/40.
- Method: the names were bitten where the map's see-through white grid lines cross them. The line's wash is taken back out of the original scan's pixels (work/merge1 cuts; for B06 the cut of originals/layout.pdf page 3) and the name ink put back, only in the line bands, only within 16 px of name ink already there, darken only. Nothing drawn.
- Whole now: B02 "Secur.", "Off.", "O.", "Cafeteria", "G", "104", "Admin."; B03 "Parish Meeting Rm." (a false traced bulge round "Me" replaced with the scan's own wall and name pixels); B04 "Meeting", "Confess.", "Vesting", "Work", "Living Room", "AAC13"; B06 "Candle Rm.", "Loft", "Priest Dress.", "Confess.", "Vest.", "T. T.", "Mech." print bolder and readable.
- Not whole, the scan itself is covered there: B04 "Girls Lock." under grid label E3, "AAC12" (the 2 partly), the K of "Kitchen" against the wall, "Admin. Off." a faint scrap. B03 letters under the lines are a little heavy.

Not fixed, code faults:
- I01 Termination Location reads "MDF (2nd Floor IDF)" for ACP-1-01 and ACP-1-02 and "IDF 1 (Boiler Room)" for ACP-1-03. The customer's layout puts these three controllers at their doors, as G01 and G03 say. The column is Plot's own (schedule set refuses it: read from the closet the door's panel is in). Code: src/document/set-schedules/access.ts terminationText() ignores panelAtDoor.
- G01 Enclosure Schedule has no row for LPS-1-03 (nor for the three AC12 at their doors). Code: the schedule lists closet-wall gear only (src/document/gear-model/enclosure-schedule.ts). Tried on a scratch copy: assigning IC-1-01/-02 to ACP-P1-01 gives no row either and breaks the Cable Schedule (To and Termination Location disagree, lengths change); not applied.
- G03 prints the tag "CR-D-01-02" on three rows (L1, D1, E1). D1 and E1 are library Typical B1's in-box cables with no label; code (src/document/set-schedules/cable.ts) falls back to the rule tag. Typing a tag would invent a name; no name is given.
- H01 cause: src/document/panel-layout/index.ts partsSignature() groups panels by parts only; a door with another Typical does not split the type. Worked round by the pin above.
- Seen, not changed: B01 note 3 names C01 where the other plan Sheets name C02.

Re-issued `bash sweep/run.sh "St Leos"`: St Leos-check.pdf, 30 pages, 3 warnings (the three existing walls MDF, IDF 1, IDF 2; known). `job check` passes, all 11 checks.

## Nov 10 traced line plans (drawn by us)

- Sheets traced: B02, B03, B04, B06. Each plan is now Plot's own shapes drawn over the customer's layout: walls (Wall tool, 6 in thick at the Sheet's scale, solid black), door swings (Opening tool), stairs, lifts and colour-edge boundaries (thin Line and Polyline), room names (Text, plain caps). The scan is hidden on each (Trace > PDF: No photo); it stays in the job and can be shown again.
- Traced in place: plan not moved, turned or rescaled; scale and crop kept; every Device, closet tag and note kept where it was. B01 and B05 not touched.
- Read from the colour layout pages (originals), not the cleaned line scan, because the cleaned scan drops walls under icons and on B04 had a grid line traced as a wall at the entry stair.
- Cable Schedule: `schedule show "St Leos" cable` byte for byte the same before and after each Sheet (compared on the same build; the build moved to PR #331 part way through, which by itself changed two tags, CR-D-01-02 to CR-D-01-02-D1 and -E1; not from the tracing).
- Doors drawn: B04 two east exit doors, gym north door, C. room west door; B02 the two pairs at the main entrance (1A). Nowhere else does the layout draw a swing.
- Names left out:
  - B02: "204" is not on this Sheet's part; site labels "Staff Parking", "Church Entrance", "Exterior Stairs"; icon words (FACP, AED, shut-offs, Key Box, Elev.).
  - B03: "Meeting Rm. 2" (above the Sheet's frame).
  - B04: "S" at the right crop edge (cut), "Parish Center Staff Parking", the unnamed room below T. T.; the gym has no name in view.
  - B06: "IDF" (the closet tag "MDF (2nd Floor IDF)" sits on that room), "204" (cut by the top edge), "Parking", "Stair up to Loft & HVAC/DVR", icon words (Roof Access, AED, Elev.).
- Names set level where the layout turns them: B02 "Admin." and "Kitchen", B04 "Confess." and "Vesting" (the Text tool does not turn text).
- What the layout does not show, so not drawn: door swings on B03 and B06 and at most B02 rooms (gaps in the walls are left as gaps); the B04 west main entrance door; the B02 church entrance doors (drawn as scallops, count unclear; left as a gap in the east wall); walls hidden under device icons (B02 cafeteria north wall at 1DR-014 left open; the wall under the Secur. icons drawn straight through); rooms cut by a crop edge are left open at the edge; exterior walls where the layout only shows the roof edge are drawn on that edge.
- Pictures (150 dpi): audit-nov9/bg-nov10/leos7-B02-before.png, -after.png, and the same for B03, B04, B06.
- Backups: scratchpad fixbak/trace-leos/ (the job before tracing, and before B02 and before B06).
- Re-issued `bash sweep/run.sh "St Leos"`: St Leos-check.pdf, 30 pages, 3 warnings (the three existing walls; known). `job check` passes, all 11 checks. The word "Plot" is nowhere in the PDF text.

## Nov 10 traced plans round 2

Applied Nov 12 (build eeda1ebf). Backup of the job before this round: scratchpad fixbak/trace-leos2/.

- B05 Early Learning Center: no source shows this building's walls or doors. The customer's layout (originals/layout.pdf page 1, and the camera layout's page 1) shows it only as an oblique aerial photo with the device icons on the roof; the Parish camera layout does not show it. So only the roof outline the Sheet's own aerial shows is traced (one heavy closed line), with the name as the layout letters it, "EARLY CHILDHOOD LEARNING CENTER". No walls, no doors drawn. The aerial is kept, faint (40%), for the drive and the neighbouring roof. No Device moved: they stand as the layout's icons do (CR-1-07, CR-1-08 and IC-1-04 at the back, IC-1-03 at the front, ACP-1-04 and DS-1-04 inside). Which door each is on cannot be told from the source. The east roof edge is under trees in the aerial; it is drawn straight between the two corners that show. The closet spot "IDF 2 (Office)" stands outside the outline; cables measure to it, so it was left (moving it changes lengths).
- Names: all black (the build now prints the stored colour). Turned to read down the Sheet as the layout letters them: B02 "ADMIN.", "KITCHEN"; B04 "CONFESS.", "VESTING" (this also takes "CONFESS." off its wall).
- Stairs and lifts named where the layout shows them (dark green blocks, some with treads, and the lift icons): "STAIR" seven on B02, two on B03, four on B04, six on B06; "ELEV." one on B02, two on B06. The thin rectangles on B02 are these stairs and the lift; kept and named, none deleted.
- Break lines (a thin line with a zigzag; Plot has no break symbol) where walls leave the Sheet: B02 the three wings at the top and the Kitchen at the bottom; B03 the top; B04 the east wing and AAC10; B06 the three wings at the top.
- Thin lines made Walls: B03 the Boiler's north wall at the corridor; B06 the wall under "CONFESS.".
- B06: the "MDF (2nd Floor IDF)" words stand clear to the west with a leader to the closet (`closet spot --label`); the spot did not move.
- B04: DS-1-03's bubble moved off the Kitchen wall (tag only).
- Scope, door 1DR-014 (School first floor, by the Boiler): out of scope, no Device added. The layout's School page counts 3 "Single Door" marks but only 2 card readers, 2 door position switches and 2 controllers; 1DR-001 carries "AC1" and 1DR-002 "AC2", 1DR-014 carries no controller number, reader or switch. The quotes agree: ac-calc-school.xlsx is "School Building Addon (1 Door)" and ac-calc-church.xlsx "Church Addon (1 Door MAGLOCK)". With the Parish 7 and the Early Childhood 4 that is the set's 13 doors.
- B04 Device spots read against the access layout's Parish page: all match (CR-1-03 at 1DR-009, IC-1-02 at 1DR-008, IC-1-01 at 1DR-001, CR-1-05 at 1DR-011, CR-1-04 at 1DR-010, DS-1-01, -02, -03 at ICMS-001, -002, -003). Nothing moved.
- Left: B02 ACP-1-02's bubble still touches the wall by "B" (every near spot is on "B", a wall or the stair); the cable routes still cross "VP", "NURSE", "TEACH."; no door mark at IC-1-01 and IC-1-02 on B04 (the layout draws no door there); the plans keep the layout's tilt (nothing turns).
- Cable Schedule byte for byte the same before and after. Re-issued `bash sweep/run.sh "St Leos"`: St Leos-check.pdf, 30 pages, 3 warnings (the three existing walls; known). `job check` passes, all 11 checks. Pictures: audit-nov9/bg-nov10/leos8-B02..B06-after.png.

## Nov 12 build v333 (lengths along the walls)
- Estimated lengths now run along the building walls. Four rows changed on the tilted traced plans: IC-D-01-09 and LU-D-01-09 150 to 145 ft; IC-D-01-10 and LU-D-01-10 165 to 175 ft. Total 2,969 to 2,979 ft. No other of the 28 jobs changed a cable row. Re-issued: 30 pages, 3 warnings.

## Nov 12 B05: IDF 2 moved inside the traced building; lengths re-estimated

- East roof edge checked again: the aerial shows the edge at the north-east corner and at the south-east corner, and trees over the middle; the layouts show the building only as an oblique photo with trees hard against its east side. Nothing shows the building reaching the old tag spot, about 17 ft east of the edge. Outline kept.
- The IDF 2 spot moved the shortest way to just inside the east edge (Viewport 18.88,13.881); its words stay where they were, with a leader. Both home runs (B05/1, B05/2) now end at the spot, inside the outline. No Device moved.
- Sheet note 6 added on B05: "Building outline traced by Eastern DataComm from the aerial (roof edge). Interior walls and doors are not shown. Field verify each device spot and door."
- Cable Schedule rows changed (13, Length only; every other row and cell byte for byte the same):
  - ACP-1-04 (ACP-1-04): Length 27 ft -> 22 ft
  - CR-D-01-07 (CR-1-07): Length 49 ft -> 50 ft
  - DC-D-01-07 (CR-1-07): Length 49 ft -> 50 ft
  - LU-D-01-07 (CR-1-07): Length 49 ft -> 50 ft
  - CR-D-01-08 (CR-1-08): Length 56 ft -> 58 ft
  - DC-D-01-08 (CR-1-08): Length 56 ft -> 58 ft
  - LU-D-01-08 (CR-1-08): Length 56 ft -> 58 ft
  - IC-D-01-11 (IC-1-03): Length 41 ft -> 39 ft
  - IC-01-11 (IC-1-03): Length 41 ft -> 39 ft
  - LU-D-01-11 (IC-1-03): Length 41 ft -> 39 ft
  - IC-D-01-12 (IC-1-04): Length 35 ft -> 36 ft
  - IC-01-12 (IC-1-04): Length 35 ft -> 36 ft
  - LU-D-01-12 (IC-1-04): Length 35 ft -> 36 ft
- Re-issued `bash sweep/run.sh "St Leos"`; `job check` passes, all 11 checks. Picture: audit-nov9/bg-nov10/leos9-B05-after.png. Backup before: scratchpad fixbak/trace-leos3/.
- Nov 12, build a50e66e2 (v336): the 10 hand-drawn zigzag polylines at cut walls (B02 4, B03 1, B04 2, B06 3) deleted and redrawn with `shape break-line` at the same end points; closet label leaders redrawn with the same `closet spot ... --label` (B06 MDF now bends once; B05 IDF 2 stays straight, one outline crossing; B03 IDF 1 has no leader). Routes on B02 no longer strike through VP, NURSE, TEACH. (Text prints over routes). No Device or closet spot moved; `schedule show cable` byte for byte the same. Re-issued, 30 pages, 3 warnings as before; `job check` passes, all 11 checks. Pictures: audit-nov9/bg-nov10/leos10-B02-after.png to leos10-B06-after.png. Backup before: scratchpad fixbak/v336/St Leos/.
- Nov 12, build e8bb10de (v338): traced plans leveled with `sheet rotate-plan --by` (B02 6.15, B03 4.28, B04 4.46, B06 5.97 degrees clockwise, each measured from that Sheet's long walls). The turn pushed the top of B02, B03 and B06 past the Viewport, so `sheet move-plan --by` 0,1.25 (B02), 0,0.5 (B03), 0,0.9 (B06). Turned room names (B02 ADMIN., KITCHEN; B04 CONFESS., VESTING) came out at 96 and 94 degrees and were set back with `shape text --ids --rotate 90`. B05 IDF 2 leader re-aimed with `closet spot "St Leos" "IDF 2" --sheet B05 --label 21.3,12.55 --tip 18.99,13.76`; B06 MDF arrow already lands in its room. Left as the tool turned them: break lines and cable routes (now slanted against the level walls; squaring the routes would change lengths), north arrows (now 6, 4, 4, 6 degrees), B03 note block (moved to the top right). No hand-drawn break polylines were left. `schedule show cable` byte for byte the same (total unchanged). Re-issued St Leos-check.pdf, 30 pages, 3 warnings as before; `job check` passes, all 11 checks. Pictures: audit-nov9/bg-nov10/leos11-B0N-before.png and -after.png. Backup before: scratchpad fixbak/level-leos/.
- Nov 12, build e8bb10de (v338), hub's call on the left items: cable routes on B02, B03, B04 squared to the level walls with `pathway edit --points` (same start, same closet end, same corridor; B04/1's trunk set mid corridor at x 7.62 so it clears the CR-1-05 tag and the stair wall). B03 notes block put back at the bottom left (`sheet notes "St Leos" B03 --move 1.3,21.3`). The four turned room names are at exactly 90 degrees. Break lines left slanted: levelling them needs the traced wall ends trimmed or extended by up to about 3 ft. 17 Cable Schedule rows changed, Length only; total (sum of the Length column) 2,980 ft -> 3,008 ft:
  - ACP-P1-01 (ACP-P1-01): 21 ft -> 25 ft
  - CR-D-P1-01 (CR-P1-01): 42 ft -> 47 ft
  - DC-D-P1-01 (CR-P1-01): 42 ft -> 47 ft
  - LU-D-P1-01 (CR-P1-01): 42 ft -> 47 ft
  - ACP-1-01 (ACP-1-01): 121 ft -> 114 ft
  - ACP-1-02 (ACP-1-02): 189 ft -> 181 ft
  - ACP-1-03 (ACP-1-03): 132 ft -> 133 ft
  - CR-D-01-03 (CR-1-03): 120 ft -> 127 ft
  - DC-D-01-03 (CR-1-03): 120 ft -> 127 ft
  - LU-D-01-03 (CR-1-03): 120 ft -> 127 ft
  - CR-D-01-04 (CR-1-04): 53 ft -> 60 ft
  - DC-D-01-04 (CR-1-04): 53 ft -> 60 ft
  - LU-D-01-04 (CR-1-04): 53 ft -> 60 ft
  - CR-D-01-05 (CR-1-05): 35 ft -> 29 ft
  - DC-D-01-05 (CR-1-05): 35 ft -> 29 ft
  - LU-D-01-05 (CR-1-05): 35 ft -> 29 ft
  - IC-01-09 (IC-1-01): 54 ft -> 53 ft
- Re-issued St Leos-check.pdf, 30 pages, 3 warnings as before; `job check` passes, all 11 checks. Pictures: audit-nov9/bg-nov10/leos12-B02-after.png to leos12-B06-after.png. Backup before: scratchpad fixbak/level-leos2/.
