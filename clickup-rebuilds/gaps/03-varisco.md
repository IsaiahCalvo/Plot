# 03 Maria L. Varisco-Rogers Charter School (cameras + 2 doors)

ClickUp task 86ak4108t (read-only, 10 calls). Originals: `../03-varisco/originals/`.
Job: `jobs/Maria Varisco/Maria L. Varisco-Rogers Charter School.plt`, issued PDF (26 pages, 11x17) and Patching Schedule.xlsx beside it.

## What got built
- B01 Site Plan 233/243 Woodside (1"=40'), B02 Cafe and Hall 231 (1/16"), B03 381 Woodside offices (1"=20', north 90°), B04 Music Room (NTS, owner's evac plan).
- 18 cameras C-1-01..18 placed and aimed from the Survey layout wedges; old Survey tags kept as oldTag.
- Doors CR-1-01 Gym (surface strike HES 9600-630, AC12 over the exit sign) and CR-1-02 Music Room (recessed HES 5000-12/24D-501-630).
- Closets MDF (Server Room), IDF 1 (Cafeteria), IDF 2 (381 Office), all existing / by others. Gym cameras homed to IDF 1 (MDF runs were 495-545 ft).
- Job Typicals: R1 CH63-E corner + XLARM + HPEND, N1 CD63-E L-bracket, N2 CD53 on CJBOX ceiling, N3 CD53-E CJBOX soffit, A1/A2 strikes. Library: N4 (=N7 CM42), Q1 (=Q4 CB63-E), R2 (CY53-E).
- `plot check` passes. `job issue` warns only that B04 is NTS (no door cable lengths). Browser walk (B01, B03, N01, O03): renders, no page errors.

## BOM vs the original calculators
Match: every camera count, LBRAC, CORNER, HPEND, YPEND, AC12, AD34, both strikes, license counts (12 cam, 5 MLT4, 1 MLT2, 2 AC).
Differ:
- Licenses print 3Y; calculators buy 5Y (gap 5).
- CJBOX 6 vs 9: calculators put a CJBOX on each CM42 (Verkada lists MJBOX for CM42, so Plot is likely right).
- XLARM 5 vs 6 (+ARM-1 on CY53 from library R2; calculator uses XLARM).
- SJBOX x2, ACC-POE-90W-NA x6, ACC-POE-60WHS-NA x2 missing (gap 4).
- Plot adds 2 door contacts; calculator buys none (Isaiah's door rule says contact is part of a door, so Plot follows the rule).

## Source findings (not Plot bugs)
- SOW says "343 Woodside" for the music room; calculator and camera plan say 243.
- Survey says CD53-E in the gym; calculator buys CD53 indoor. Wedges point inside, so built as CD53.
- Survey says CB62-E at 381; calculator buys CB63-E. Built as CB63-E.
- 381 layout footer reads "282 Woodside".
- Survey multisensor wedges left at default 0/90/180/270 (not real aims).
- Unexplained blue lines on the 381 aerial.
- Newark city inferred; no city in the task.

## Plot gaps
1. **Camera library holes (shared):** no CH63-E corner/large-arm Typical, no Verkada dome-on-CJBOX surface or soffit Typical, no CD53-E / CB62-E in camera-catalog.ts. CD53-E shows "No lens figures" and a blank mount height on the Camera Schedule.
2. **Typical code clash (shared):** job-local Typicals take N1/N2/R1, the same codes library Blocks use as defaults (CD43 Block defaults to N1), so a later Block drop can land on the wrong Typical.
3. **AC12 at the door not modelled (shared):** Plot puts the ACP in the closet. Enclosure Schedule, wall layout and Cable Schedule all end door cables at the closet (~220 ft), and there is no CAT6 run for the AC12 itself. Verkada AC12 is a door-side box.
4. **No PoE injectors in gear catalog (shared):** ACC-POE-90W-NA (CH63-E needs 802.3bt) and ACC-POE-60WHS-NA (AC12).
5. **License term fixed at 3Y (shared):** EDC quotes 5Y here; needs a job-level term.
6. **No existing / by-others backbone between buildings:** with backbones removed the C01 campus riser shows three loose boxes.
7. **Closet tag on one Sheet only:** IDF 1 sits on B01 and serves B02; moving the spot off B02 needed hand-drawn home-run pathways.
8. **Arch D scale label:** a "1\"=40'" snap on Arch D prints 1"=18'-4" (scale basis is 11x17). Kept the job on 11x17.
9. **Camera Schedule:** Surface blank for CJBOX mounts; R1's three parts (HPEND, XLARM, CORNER) do not fit the two part-number columns, CORNER drops.
10. Strike current draw note gives no HES datasheet source.
11. **Cover is bare:** project name repeats; only one address fits, though this job spans 231, 233, 243 and 381 Woodside.
12. B01: the plan notes block sits on top of the aerial (no keep-clear for notes over an image plan).

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- Desk saved Notes moves on B01, B02, B04. B02 and B04: desk bottom right, Issue top right. B01: desk top middle over the aerial's top edge, Issue top right. Otherwise match.

## Nov 9 audit fixes (fixer A)
Backup: scratchpad/fixbak/Maria Varisco/. Sources: all four calcs (Bill of Materials).
- `schedule licenses "Maria Varisco" 5`. The BOM now buys LIC-CAM-5Y x12, MLT4-5Y x5, MLT2-5Y x1 and LIC-AC-5Y x2, the same as the calcs. Gap 5 is closed.
- AC12 injectors: `gear add ... POE60HS` refuses, because injectors are not addable catalog boxes. Added `bom add "Maria Varisco" --item Injector --part ACC-POE-60WHS-NA --qty 2 --maker Verkada --system "Access Control" --where "1 in IDF 1 (gym AC12), 1 in MDF (music room AC12)"` (calc-ac-gym-music x2). It is on the BOM but not drawn on the wall layouts.
- Re-issued `Maria L. Varisco-Rogers Charter School.pdf`: 24 pages, 11x17. Warnings left: "B04 NTS" and "4 cables on B04 no length". Both are honest, because B04 is the owner's unscaled evacuation plan.
- Not changed, For Isaiah:
  - Cover addresses and revision date. The sources disagree: the AC layout says 343 Woodside (08-22-2026), the camera survey says 233/243 Woodside + 18 Heller Pkwy (08-20/21), and the 381 survey header reads "282 Woodside". The audit's "231/233/243/381" list isn't backed as written. Once the addresses are picked, apply them with `front set --addresses` and `front revision`.
  - The 6th 90 W injector (the 233-243 calc buys 5, the 381 calc 1; Plot sizes 5 from the 802.3bt cameras).
- Left, library/code:
  - Q1 (= library Q4, CB63-E) buys a Ditek DTK-MRJPOES where the 381 calc buys ACC-MNT-SJBOX-1. The library Typical ships the surge protector, so a job-side swap would mean redrawing the wiring.
  - Notes over the B03 aerial.
  - C01 draws the door-side AC12 inside the MDF box.
  - `gear add` can't add a PoE injector (POE60HS is only a swap).

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Maria Varisco/. No change made.
- B04 stays NTS. Checked whether the owner's evacuation plan is proportional: its door leaves, taken as 3 ft, make the three-room strip about 78 ft long, but the 243 Woodside building is about 62 ft by 107 ft on B01 (1" = 40'). The two do not agree (25% apart) and nothing shows where the strip sits in the building, so it is a sketch, not a scaled plan. The calc only says the door is "Near <25FT" from its panel.
Issue: 24 pages, 2 warnings left, both honest: "B04 has a floor plan but no Drawing Scale, so it prints NTS" and "Cables ACP-1-02, CR-D-01-02, DC-D-01-02, LU-D-01-02 on B04 print no length". They clear only with a scaled plan of the music room, or in code (a typed length for a run on an NTS Sheet).

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Maria Varisco/. CLI: w33. Report: audit-nov9/look/A.md.
- View cones (high): the headings were already in the job (from the survey), but the View cones layer was hidden. `sheet layer "Maria Varisco" B01|B02|B03 "View cones" --show`. Reach cut to what the survey draws so cones do not swamp the aerial: `device view <cam> --reach N` (C-1-01 25, C-1-02 27, C-1-05/11 20, C-1-07/08 22, C-1-12 50, C-1-13 44, C-1-14 30, C-1-15 29, C-1-16 35, C-1-17 61; the multi-head C-1-03/06/09/10/18 28 ft). C-1-04 (CY53-E, two heads) aimed as the survey shows: `device view C-1-04 --heads 0,270 --reach 28`. Fixed cameras under 20 ft in the survey (C-1-05/11, 11 ft) were set to 20 ft so the cone shows past the bubble.
- B01 building names from the survey (GYM, 233, 18 Heller, Music Rm, Rear Entrance): `plot act` drawText x5 (18 pt, placed clear of bubbles).
- B01 notes ran over the photo's top edge: `plot act resizeNotes` B1 to 24 in wide at 1.9,0.65 (one line per note, clear of the photo).
- B03 note box cut into the aerial: `plot act resizeNotes` B3 to 3.7 in wide at 29.3,0.8, in the blank band right of the photo.
Issued `Maria L. Varisco-Rogers Charter School.pdf`: 24 pages, 2 warnings (the known B04 NTS and four no-length cables), same as before.
Left (code): camera symbol size, cone colour per model (all one pale blue), "L1+2" cell overflow, no model legend on the plan. Left (job): B03 photo sits left of centre (moving it is cosmetic now that the notes fill the right band).


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- Cover date and revision: `front revision "Maria Varisco" --number 0 --description "Design" --date 08/22/26 --by EDC`. Date choice: the newest original (ac-layout-music-room.pdf is titled 08-22-2026; the camera decks are 08-20 and 08-21). Cover prints 08/22/2026, Revision 0.
- B03 note box on the aerial: `act movePlan` B3 dx -1.7 (the aerial, its three cameras and the closet tag move together). The Notes now sit on clear paper right of the photo.
- B04 evacuation plan: toned (`sheet display "Maria Varisco" B04 --tone faded --contrast auto`, contrast 51) and cropped to the rooms (`sheet plan "Maria Varisco" B04 --crop 380,950,5000,2900`, then `act movePlan` B4 dx -1, dy 3.5). The red title, legend and assembly text are gone; "YOU ARE HERE" and the route arrows are inside the rooms and stay, in gray.
- Issued `Maria L. Varisco-Rogers Charter School.pdf`: 24 pages (24 before too; the look pass counted 25), 2 warnings, both known and honest: B04 prints NTS, and four B04 cables print no length (owner's unscaled plan).
- Left: B04 bubbles small for the plan and house numbers sideways on B03 (the aerial was turned on purpose): code / source. Empty "Existing conditions" boxes: no photos in the originals. Riser sheets and diagram: code.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/<Job>/.

- Check 3, key plans on B02 and B04: Built-in key plans need two plan Sheets of one floor and building (not site plans), so this one is drawn by hand: `shape picture` (a gray thumbnail), then `plot act` with drawRectangle (frame; hatched ANSI31 box on the part this Sheet shows) and drawText "KEY PLAN". Picture: B01's site aerial (work/aerial-main.jpeg). B02 at 29.75,16.5 (2.3 in wide), box on the 231 building; B04 at 28.3,17.3 (3.2 in wide), box on the 243 building. ASSUMED: the box on B04 marks the building, not the room (the evacuation plan does not say where in 243 the Music Room is; B01 labels it "Music Rm").
- Check 3, bar scale on B04 (was NTS): `sheet scale "Maria Varisco" B04 --from 18.66,9.08 --to 19.45,9.08 --length "3'"` off the Teacher Lounge door leaf, ASSUMED 3 ft wide (the evacuation plan prints no dimension). Gives 1" = 8'-3 3/8"; the Music Room reads about 34 ft wide. Note 6 on B04 now says the scale reads the door as 3 ft. No north arrow on B04: the evacuation plan does not show which way it faces, so I did not guess one.
- Check 7, B04's four rows: the three door cables (CR-D-01-02, DC-D-01-02, LU-D-01-02) now measure 20 ft each off the new scale. ACP-1-02's CAT6 runs to the Server Room, which is on B01, so Plot cannot measure it: `device set "Maria Varisco" ACP-1-02 --cableLength 75`. ASSUMED 75 ft: about 12 ft apart on B01 (1" = 40'), plus up to the attic and down again (two 15 ft rises), the chaseway and 20 ft of slack. Field verify.
- Re-issue: `Maria L. Varisco-Rogers Charter School.pdf`, 19 pages, 3 warnings, all known (three closet walls marked existing).

## Nov 10 content check (checker D)
Backup: scratchpad/fixbak/content/Maria Varisco/. Read against the four calculators (Bill of Materials tabs), the three camera survey PDFs, ac-layout-music-room.pdf and access-control.doc. Camera counts by model and site, old tags, locations, door hardware (HES 9600-630, HES 5000-12/24D-501-630), AC12 x2, AD34 x2, 5-year licenses (12 / 5 MLT4 / 1 MLT2 / 2 AC), 60 W injectors x2, closets by others, cover scope words (gym AC12 over the exit sign, owner's outlet, chaseway and attic): match.
- Camera part numbers read as bare models (CD53, CH63-E ...). The calculators buy storage SKUs. Fix: `device set --model` per camera: CD53-256-HW (C-1-01, 02, 12, 13, 14), CM42-256-HW (C-1-05, 11, 15), CD63-512E-HW (C-1-07, 08), CH63-2TBE-HW (C-1-03, 06, 09, 10, 18), CY53-512E-HW (C-1-04) from calc-cameras-233-243 and calc-cameras-cafe-hall; CB63-512E-HW (C-1-17), CD53-512E-HW (C-1-16) from calc-cameras-381. Lens figures still print.
- CY53-E arm: R2 bought ACC-MNT-ARM-1. calc-cameras-233-243 Bill of Materials buys ACC-MNT-XLARM-1 x5 for 4 CH63-E + 1 CY53-E and no ARM-1. Fix: R2 parts row key 3 to "Large Arm Mount, ACC-MNT-XLARM-1" (`typical edit R2 --patch`) and the drawn part swapped to R1's XLARM part (`spec from`, `typical wiring R2 --keep-parts`). BOM XLARM now 6, as the two calcs (5 + 1).
- ACC-MNT-SJBOX-1 was missing. calc-cameras-381 buys 1 (the CB63-E is the only camera there without a mount), calc-cameras-233-243 buys 1 without saying where. Fix: `bom add` typed row, qty 2.
- Re-issued: 19 pages, 3 warnings (the three existing closet walls, as before). `job check`: all pass but B04's north arrow, as before (the evacuation plan does not show north).
- OPEN (logged before): CJBOX 6 vs the calcs' 9 (calcs put one on each CM42); 90 W injectors 5 vs 6 (the 6th looks like the CY53-E's); Q1 still buys a Ditek DTK-MRJPOES no calc buys; 2 door contacts no calc buys; ACP-1-01 CAT6 prints a 220 ft estimate, the SOW says about 200 ft (note 6 on B01 says 200).

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotC/Maria Varisco/. From audit-nov9/look11/spot-C.md.
- G03 Other Items "Square Junction Box Mount" printed a working note "(the calculator does not say which camera)". Fix: `bom set "Maria Varisco" --id bi2 --where "1 at C-1-17 (CB63-E, 381 Woodside); 1 at 233/243 Woodside, camera to be confirmed on site"`. No camera named: the calculator names none.
- LEFT: Ditek wording in Typicals N1, R1, R2 (code); "Junction Box (See Note 2)" and TBD parts (by design); ACP-1-02 Pathway "Typed length", B04 scale label, blurred B02 aerial (not in this brief).
- Re-issued Maria L. Varisco-Rogers Charter School.pdf: 19 pages, 3 warnings (three existing closet walls, as before). `job check`: fails 'plans' only (B04 has no north arrow), known. Looked at G03.
