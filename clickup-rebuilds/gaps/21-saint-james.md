# Saint James School, KTM Cameras (ClickUp 86ag1cwjw, extra job taken after Camden): gaps

Job: /mnt/project-files/clickup-rebuilds/jobs/Saint James (10 pages, issued with no warnings).
Original: ../21-saint-james/originals/sjs-floor-plans-exterior-cameras.pdf, the school's own 3-page floor plan (not to scale) with five orange spots on the first floor (Doors 5, 4, 3, 1 and 10) and one word "CH52". No description, calc, Visio or SOW.
Built: B01 first floor (cropped, scaled off a 30 ft classroom), five Verkada CH52-E multisensors on Typical R1 (large arm with pendant cap, from library R9), MDF in Maint Supply Room 110 (EDC's pick, field verify), two home runs along the corridor (107-168 ft), wall layout and 12U rack (G01), Cable Schedule, BOM with LIC-CAM-MLT4-3Y-CAP x5 and one 1000 ft box, Camera Schedule with headings, notes saying what to field verify.

1. OPEN (shared) No CH52-E Block or Typical (older Verkada four-sensor). Used the CH53-E Block with Model CH52-E typed: the Camera Schedule and BOM print CH52-E, but the Typical title, the Device Description in the BOM ("R1 Verkada CH53-E Multisensor") and the lens data ("39° to 105° x 4", reach 52 ft) are the CH53-E's.
2. FIXED (PR #143, = S12-4: one TO label per closet end) Two home runs that end near one closet print their "TO MDF" words on top of each other (words sit left of the arrow). WORKAROUND: ends spread 1.4 in apart.
3. FIXED (PR #143: give --printed and --scale the same scale, e.g. both 1" = 30'-0", and it places at that in one step; now in the help) A plan with no printed scale: `sheet plan --printed` reads the PDF's own scale and Plot then picks the sheet scale, so you can't say "this page is about 1 in = 30 ft" in one step. Used --printed "1/32\" = 1'-0\"" (Plot placed it at 3/64").
4. NOTE The school's orange spot marks do not show through the faded underlay; the cameras sit where they were.
5. NOTE R1 mount height is 8 ft for an exterior four-sensor at a door; EDC usually goes higher. Left as the library has it.
6. NOTE Floors 2 and 3 carry no devices, so they are not in the set.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01 matches.

## Nov 9 audit fixes (fixer E)
This build has the CH52-E Block and library R12 (CH52-E on ACC-MNT-XLARM-1 with ACC-MNT-PEND-1). The school's plan says "CH52". Changes (backup: scratchpad fixbak/Saint James):
- `device block "Saint James" C-1-01,…,C-1-05 --block "Verkada CH52-E"`; `device set … --typical R12`; `typical delete R1`; `typical renumber` (R12 is now R1).
- Gap 1 closed for this job. The Legend, O01 title, key, BOM, lens data and PoE note now all say CH52-E, with no CH53-E or HPEND-1 left in the PDF.
Issue: 11 pages (C01 riser is new since Nov 3), no warnings.
Left: For Isaiah: the Drawing List shows no Rev 0 X for C01. Record a Rev 1, or put C01 in Rev 0. Minor code: on O01, R12's notes 2-3 print in a separate column at top right, away from note 1.

## Nov 9 look fixes
Look report: audit-nov9/look/B.md (Saint James). Backup: scratchpad fixbak/look/Saint James/. Sheet B01 only.
- Cable lines stopped short of the cameras: each camera now has its own home run from its spot, along the wall and the corridor, to the MDF. `pathway edit B01/1 --points "26.88,15.22 26.6,15.0 26.6,11.9 16.5,11.9" --devices C-1-04`, `pathway edit B01/2 --points "5.06,8.71 5.35,8.95 5.35,11.9 14.7,11.9" --devices C-1-01`, and three `pathway add --kind homeRun --to MDF` for C-1-05, C-1-02 and C-1-03. The runs share the corridor line, so it prints as one trunk with branches. Cable Schedule lengths now follow the real routes (71 to 134 ft, were 107 to 168 ft estimates). No device, part, Typical or cable type changed.
- "TO MDF" on "110 Maint" and the MDF label on "Supply Room": `closet spot MDF --sheet B01 --at 15.6,11.9` puts the label in the corridor at Room 110's door, on clear paper. The label still reads "MDF (110)" and note 5 names the room.
- C-1-01 on "Door 5": `device tag C-1-01 --at 0.9,-0.9`. Also pinned C-1-02 (`--at 0.95,0.8`) and C-1-04 (`--at 1.15,-0.35`) so they stay off "Door 4" and "Door 1".
- C-1-04 on the school's "CH52" word: `shape wipeout B01 --box 27.08,14.98,1.0,0.6` hides the word (the camera's own tag and schedule say CH52-E).
- Left: pale plan (code side).
Issue: "Saint James School.pdf", 11 pages, no warnings before or after.


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (B01, page 4): ghost "CH" at Door 1 under C-1-04. `shape wipeout "Saint James" B01 --points "26.527,15.036 27.113,15.036 27.113,15.453 26.703,15.453 26.484,15.206" --color paper` (cut to keep the Door 1 arrow; it opens a 0.6 in gap in the pale wall line at the door corner, under the camera symbol).
- Left: plan tone is already faded 100 / contrast auto 18 (`sheet display --contrast auto` changed nothing): pale plan is code side. Plan uses the middle of the sheet: the crop is already at the largest standard scale that fits. No view cones (the original has none). Riser / system diagram fill: code side.
- Re-issued (also carries the earlier removal of the word "Plot" from customer text; pdftotext finds no "Plot"): Saint James School.pdf, 11 pages, 11x17, no warnings. Looked at page 4.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/Saint James/.

- Check 6, cones: `sheet layer "Saint James" B01 "View cones" --show`. The five CH52-E multisensors stood with their four heads spread evenly, so one head on each looked into the building. Aimed the heads outward with `device view <tag> --heads ..`: C-1-01 225,285,345,45; C-1-02 135,195,255,315; C-1-05 315,15,75,135; C-1-04 45,105,165,225 (corner cameras, the three outside quarters); C-1-03 135,165,195,225 (Door 3, the parking lot side). ASSUMED: the school's marked plan gives the spots, not the aim; field verify each view (B01 note 4 already says so).
- Item 8, street address: SKIPPED. No street address in this gap log, in 21-saint-james/originals/sjs-floor-plans-exterior-cameras.pdf (no text with a street or ZIP) or in the work and review folders. Not guessed.
- Re-issue: `Saint James School.pdf`, 10 pages, 0 warnings.

## Nov 10 content check (checker C)
MATCH. Five cameras at Doors 5, 4, 3, 1 and 10 as the five orange spots on originals/sjs-floor-plans-exterior-cameras.pdf page 1; "CH52" -> CH52-E on all five. Nothing changed.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/Saint James/. Faults: audit-nov9/look11/spot-B.md.
- Street address (given by the hub from the customer's task): `sheet title "Saint James" A01 --field address --value "200 South Finley Avenue, Basking Ridge, NJ 07920"`. Prints on the cover and every title block.
- B01 "not to scale" against the scale label and bar scale: sales and the Verkada engineer say the plan is not to scale and flattens the L, so the note is right and the scale is the weak side. `sheet scale B01 --scale none` is refused on a Sheet with a floor plan ("set its scale off two points"), so the 3/64" scale (from an ASSUMED 30 ft classroom) stays: it is what the five cable lengths (107 to 168 ft) measure from, and with no scale they would have no length. Note 6 reworded to say the scale label and bar scale are approximate only, do not scale from the Sheet, field measure each run.
- Left: Ditek words on R1 (code, library Typical); Wall Type blank (source silent); MDF label in the corridor (closet tag: cables measure to it, not moved).
- Issued `Saint James School.pdf`: 9 pages, 0 warnings; job check ok. Looked at A01 and B01.
