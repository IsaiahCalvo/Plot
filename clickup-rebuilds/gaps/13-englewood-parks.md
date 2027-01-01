# Englewood Parks (ClickUp 86ag2yjng): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Englewood Parks. Originals: ../13-englewood-parks/originals/.
Source: one 6-page EDC camera deck (aerial photos + site photos, no architect plans) and six Verkada calculators, one per site.
Status key: OPEN, FIXED (branch/PR), WORKAROUND, NOTE.

## The job
Six park sites, one city client, Verkada video only (~65 cameras), mostly 1:1 swaps on existing Cat5/6.
1. Mackay Ice Rink (130 W Englewood Ave): 7 CY63-E, 4 CD63-E, 8 CD43-E, 5 CD43. 12 ext + 12 int.
2. Mackay Park / Snack Shop (130 W Englewood Ave): CF83-E, 3 CD63-E, CB62-TE, 2 CH63-E at scoreboard, 2 NS-5AC PtP bridges, 2 hardened PoE++ switches (NetWay), roof pole, 2 new Cat6 + burial Cat6 in new conduit.
3. Mackay Park Offices: 9 CD43-E, 5 CM42. 1:1, upper level IDF stays.
4. Glenbrook Field House (160 Glenbrook Pkwy): 4 CD43-E, 2 CD63-E, 4 CM42. 1:1.
5. Garrett Field (182 Rockwood Pl): CH63-E on a Gridless Sentry 2 (solar/battery, 5G), CY63-E at field house with PoE injector + new Cat6.
6. Denning Park (340 Harold Ave): 2 CH63-E each on a Gridless Sentry 2.

## Source mistakes the rebuild found (the original never caught these)
- Denning calculator header reads "Site: Garret Park" (copied sheet).
- Mackay Park legend box says (1) CB63-TE; the plan label and the calculator say CB62-TE.
- Mackay Park page says NetWaySP8BTB and NetWay4E1BTWPX3; the calculator buys NETWAYSP8WP and NetWay4E1BTWPX.
- Glenbrook plan labels two cameras EXT-1 (a CD43-E and a CD63-E); the box says 6 exterior.
- Mackay Office calculator buys 5 square + 5 mini junction boxes for 5 CM42 (one too many kinds).
- Rink calculator buys CD63-E 1TB (60 day); the other sites buy 512GB.
- Mackay Park legend box lists "CY83-E" (no such camera; the plan and calculator mean CF83-E).
- Mackay Park box says "(8) External Cameras"; the plan shows 7.
- Rink calculator is 3 CJBOX short of the CD43-E count and buys no mount for the MS-INT-10 multisensor.

## Plot gaps
Shared ones already on shared.md are marked (= Sxx). New ones are marked NEW.

1. NEW, BUG: `gear set` and `gear hide` on a pole enclosure (closet add --kind pole) reply ok but change nothing. Page and BOM still show NetWaySP4BTWPX and the surge protectors.
2. (= S10-1) No solar/cellular pole kind (Gridless Sentry 2). Pole page prints "120 VAC by electrician" and an SFP uplink. Workaround: Gridless kit as BOM other items, pole notes.
3. NEW: No "existing cable reused" idea. This job reuses CAT5e/CAT6 on 52 of 61 cameras. Workaround: cable type A1X "Existing CAT5e/CAT6, reused"; Issue then warns "No terminal" and "Not landed" 52 times each (lands on an existing by-others switch Plot can't port).
4. (= S21-1, S14, S17-1) Library lacks Verkada CJBOX/SJBOX/MJBOX wall mounts, CF83-E on its angle mount, CB62-TE, CH63-E on a pole, model-specific CY63-E/CH63-E variants. Job built N1-N7, R1-R4, P1, Q1 by hand; CJBOX Typicals reuse the N1 ceiling scene, so the recessed view is wrong for a surface box.
5. NEW (camera library): no CD43-E or CD63-E Blocks; used CD43/CD63 with the model typed.
6. (= S21-6, S17-4) No wireless backbone between closets on the riser (NS-5AC PtP from Snack Shop to score board).
7. (= S22-6) New closet auto-makes a fiber backbone to the first closet; after `riser backbone remove`, FE-1 "Ends the backbone fiber" stays.
8. NEW: Per-building riser title blocks printed the set's site, not the building's own site. Fixed in the job by a set-wide site name.
9. (= S7-9) "Existing Rack (by others) (by others)".
10. NEW: Tags number job-wide across six sites (C-1-01..59); there is no per-site numbering.
11. (= S11, S3) No 1"=80' snap; viewport --scale refuses engineering scales; enlarged view got 1/32"=1'-0" (architectural on an engineering plan). Arch D issue prints odd scales (1"=22'-11"), so the set was issued on 11x17.
12. (= S17-2, S21-4) No NetWay hardened switch or PoE injector (ACC-POE-60W) in the gear catalog.
13. NEW: Riser pages sort by building name, not plan order (C01..C07 don't follow B01..B06).
14. FIXED (PR #143: Place Picture, `plot shape picture`; call out the camera tag on the photo) No photo-key interior plan. The deck shows interior cameras only as photos; Plot can't key photos to a plan spot.
15. (= S12-2, S13-4, S16-6) `typical new --wiring` leaves part rows with no maker or part number.
16. NEW: Pole enclosure surge protectors are counted twice with the N5/N7 Typical's own surge protector.
17. NEW: BOM leaves out typed gear in a closet whose rack is existing (by others). Added as other items; may double count once fixed.
18. NEW: Long riser drawing titles print over the next box (C05, C07). Shortened in the job.
19. NEW: M1 radio (Ubiquiti NS-5AC) maker prints TBD on the BOM.
20. NEW: Enlarged-plan viewport (B02) draws the closet label at plan size, so "Snack Shop IDF" fills and clips the view.
21. NOTE: three Rink cameras estimate 315-335 ft (CAT5e stops at 295 ft). They are existing runs and the scale is read off an aerial, so this is flagged, not changed.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- Desk saved on open: Notes moved on B01, B02, B04 (and tagKept on Devices).
- B01: desk puts the Notes block in the middle of the rink building over C-1-20..C-1-24; Issue prints it top right.
- B02 enlarged plan "Snack Shop": desk draws its Devices at plan size (tiny symbols, tiny tag text, no bubbles) and a small view title; Issue prints full bubbles and title with scale. Closet label "Snack S" drawn at plan size and cut off both places (= S25-20).
- B03: desk Notes top right, Issue bottom left.
- B04-B06 match.

## Hub re-issue on #33 at 97a5e5c (Nov 3, 21:10)
- Riser pages now follow plan order and the Campus Backbone Riser is gone (six separate sites). The job's typed C05 title "Riser, Glenbrook Field House" now sat on Garrett Field's riser: retitled "Security Systems Riser, Garrett Field". C07 ("Riser, Mackay Park Offices") was left as an empty plan-kind sheet once the risers renumbered: taken out of the set. Re-issued, 45 pages.
- NEW (shared): when the riser count drops (campus riser removed), the extra riser Sheet stays behind as an empty "plan" Sheet in section C with its old typed name. Plot should drop it, or at least not print it.

## Nov 9 audit fixes (fixer C, wfix build)
Backup: scratchpad/fixbak/Englewood Parks/.
- Item 3 / gap 2, the Gridless poles rebuilt on library M11 the way Camden was:
  - `device add "Englewood Parks" --from eng-sol.json` placed SOL-1-01 (B05, Pole Near Tennis Courts), SOL-1-02 (B06, Walkway) and SOL-1-03 (B06, Kids Playground), each beside its camera, on M11, model GS2-000-4. Then `device set SOL-1-01 SOL-1-02 SOL-1-03 --closet none`.
  - C-1-56/58/59: `device set <cam> --closet none --switch SOL-1-0n --switchPort "PoE 1"`. `closet delete` on Garrett Pole, Denning Walkway Pole and Denning Playground Pole. Deleting a closet wipes its cameras' Switch/Port, so the switch was set again after the delete.
  - M11 was made to fit what the calcs buy (calc-garret, calc-denning): `spec from M11` -> Sentry row GS2-000-4 "Sentry 2 All-in-One Battery Kit" (productId too), the GSX-SP-2 panels, GSX-019 adapters, GSX-024 extenders and the SL/panel cables dropped (no calc buys them), a GSX-5G-EXT 5G modem row added, license "Sentry License, 3 Years, GS-LIC-3Y", the solar terminals taken off the Sentry. The notes come from the deck's words: Data SIM by the client; "120V power ... from the Pole, or via optioned Solar Panel. Pending PSE&G approval". -> `typical wiring`, `typical edit --subtitle "Camera Pole, Gridless Sentry 2 All-in-One Kit with 5G"`, `typical renumber` (M11 -> M2, on M02).
  - The poles no longer print as mains pole enclosures (no SFP uplink, no pole surge, no "0 cameras"). The cameras home to "SOL-1-0n port PoE 1", 20 ft each. The Denning riser (C06) and the 3 pole wall layouts went away with the closets.
- Item 1: `bom remove --id bi1 bi2 bi3 bi4` (GS2-000-4, GSX-001, GSX-5G-EXT, GS-LIC-3Y, now bought by M2 x3) and `--id bi9 bi10` (NETWAYSP8WP and ACC-POE-60W, also bought by the Head End). Each item is now bought once.
- Item 7: `bom add --item Gridless --maker Gridless --part "GS2 MISC" --qty 3 ...` (calc-garret 1 + calc-denning 2). "5G DATA SIM: NOT INCLUDED" is covered by the M2 note (SIM by the client).
- B06 note 3 pointed at {sheet:riser}, which printed C01, the Rink riser. It now reads "See {sheet:typical:M2} for the Gridless Sentry 2 pole ...".
- Issued: 42 pages (was 45), 3 warnings, all the Rink CAT5e runs at 315-335 ft (note 21: existing runs on an aerial scale, real). B06, M02 and G01 rendered.
Tried and undone:
- Item 2, SKUs on the camera Typicals. Patching N2's camera row to CD43-256E-HW made the Camera Schedule print "No lens figures" for every N2 camera, because view-cone-resolve.ts:72 looks the lens up by the row's part number. Undone. This waits on a code fix: lens lookup should read the model out of a Verkada storage SKU. The SKUs per Typical are ready in scratchpad/fixC/eng-*-parts.json: N1 CD43-256-HW, N2 CD43-256E-HW, N3/N6 CD63-512E-HW plus a Rink copy at CD63-1TBE-HW (Rink 4: N3 x1, N6 x3), N4 CM42-256-HW, N5/N7 CH63-2TBE-HW, P1 CF83-512E-HW, Q1 CB62-2TBTE-HW, R1-R4 CY63-1TBE-HW.
Left:
- For Isaiah:
  - The pole power source: 120 V from the pole, or an optional solar panel, pending PSE&G. No solar panel is quoted.
  - N7 (the pole CH63-E Typical) still buys a DTK-MRJPOE surge protector x3 and a NEMA box. No calc buys them, and on a Sentry pole the cable is a few feet.
  - M1 radio: "PoE Injector, per the Radio's Maker" TBD x2 and ETH-SP-G2 x2. calc-mackay buys only NS-5AC-US; the NanoStation ships with its own PoE adapter.
  - Item 8 mount counts (ARM 5 vs 4, YPEND 4 vs 3).
  - Gap 10 (tag numbering across sites).
  - Item 4 site photos (Place Picture works, but B01-B04 have no clear paper; a photo-key Sheet is a layout decision).
- Code:
  - Item 5 / gaps 11, 20: B02's enlarged view cannot clear the aerial at 1/32" (zoom 3.125 makes it 12.8 in tall), there is no engineering scale for a view, and the closet label prints at plan size.
  - B05 note 3's {sheet:riser} prints C01 (the first riser), not that site's C05.
  - The lens-by-SKU bug above.

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Englewood Parks/. CLI: scratchpad/w33 (PR #33 head).
- Three Rink cameras past 295 ft of reused CAT5e (C-1-03 320, C-1-17 335, C-1-18 315). Call: the Rink IDF tag moved, no hardware added.
  - Finding: the EDC deck (cameras.pdf p.1) never shows where the Rink IDF is. The rebuild had put its tag on clear paper off the southeast corner of the lobby annex (17.3,13.9), and every length measured to that guess. The rink is about 213 ft long on this aerial, and these cameras are in service on these cables today.
  - `closet spot "Englewood Parks" "Rink IDF" --sheet B01 --at 16.2,12.9`: the rink's east wall beside the front lobby. Longest runs now C-1-12 and C-1-17 290 ft, C-1-03 270, C-1-18 265.
  - This is thin: 5 ft of margin on a guessed spot and an aerial scale. Moving the tag 0.3 in east puts C-1-17 back over. So B01 note 6 says the IDF is not on the deck and to verify the room at the site walk, and note 7 says to test each reused cable at the swap, names the four long runs, and says a run that fails or measures over 295 ft needs new cable or a PoE repeater (tell the PM).
  - Looked at and not used: (a) a PoE repeater on the three runs. Altronix NetWayXTX is a real part (+100 m, PoE/PoE+ in, no local power, https://www.altronix.com/library/pdf/installation_instructions/NetWayXTX.pdf) but its sheet shows 21 W or less after one repeater, and Verkada lists the CY63-E (C-1-03) at 25.5 W with IR (https://help.verkada.com/verkada-cameras/fr/installation/camera-power-requirements); it also needs a mid-run spot nobody has seen. (b) A second closet in the Maintenance Room: it would mean new cable on a job sold as one-to-one swaps on existing cable. (c) Drawing a route: any route along the walls measures the same as the estimate.
- Issued "Englewood Parks.pdf": 42 pages, 0 warnings, `plot check` passes. Looked at B01.
- For the PM: where the Rink IDF really is. If it is at the far east or south of the annex, the west-end runs are over 295 ft on paper.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Englewood Parks/. CLI: scratchpad/w33. Pictures: scratchpad/lookA/eng-*.png.
- B02 inset over the aerial (high): the aerial's east strip (houses, no devices) cropped (`sheet plan "Englewood Parks" B02 --crop 0,0,985,758.77`), the aerial moved up and left with its Devices and closet labels (`movePlan` -3.7,-2.6), the inset put on clear paper to its right and made wider (`viewport set "Englewood Parks" B02/2 --at 19.69,6.85 --size 13.2,11.2 --center 14.15,4.85`, still 1/32"). Nothing overlaps now and the label is inside the inset. Cable Schedule rows are the same before and after.
- Still wrong, code: inside the inset the label prints "Snack Shop", the word "IDF" is dropped (the main plan prints "Snack Shop IDF" in full). The view shrinks the word box by its zoom and the last word wraps out. No job-side cure: the view takes only architect's scales, and the label's box is Plot's.
- Aerials washed out (medium): `sheet display "Englewood Parks" all --tone color --opacity 75` on B01-B06. Paths, courts and roofs read; bubbles still stand out.
- B01 note box on the aerial, photo under the north arrow (low): the east strip cropped (`sheet plan "Englewood Parks" B01 --crop 0,0,950,770.2`), so Notes and the north arrow sit on clear paper. The Rink IDF tag was not touched (still 16.2,12.9; shape origin unchanged). Same on B03 (`--crop 0,0,709,673.9`).
- "of 36" in a 42-page PDF: the six extra pages were the EDC deck (cameras.pdf), an Attached row on the Drawing List with its PDF. Plot keeps an attachment off the Sheet count on purpose and prints it after the set. `front attachment edit "Englewood Parks" 1 --file ""` took the PDF off and kept the Attached row, so the set is 36 pages and says 36. The deck still sits in the job folder as cameras.pdf and goes out as its own file. To print it with the set again: `front attachment edit "Englewood Parks" 1 --file <path to cameras.pdf>`.
- Left: site photo per interior camera on B01 (a photo-key Sheet is a layout decision, B01 has no clear paper for 12 photos); head-end photos on the wall layout pages (the deck's photos are not split out, and the box wording is code); cover date and revision are still empty (no issue was ever recorded on this job and no issue date is in the job's data).
- Issued "Englewood Parks.pdf": 36 pages (was 42), 0 warnings before and after, `plot check` passes.

## Nov 9 storage SKUs
Backup: scratchpad/fixbak/sku/Englewood Parks/. CLI: scratchpad/w33 (has Plot PR #178, lens lookup by storage SKU).
- Audit item 2 closed by typed Model per Device, not by patching Typical rows (one Typical serves sites with different storage). `device set "Englewood Parks" <tags> --model "<SKU>"`, SKUs from each site's calculator (originals/calc-*.xlsm, Bill of Materials tab):
  - CY63-1TBE-HW: C-1-01..06, C-1-22 (Rink 7), C-1-57 (Garret 1).
  - CD43-256E-HW: C-1-07..11, C-1-17..19 (Rink 8), C-1-32..40 (Mackay Office 9), C-1-46..49 (Glenbrook 4).
  - CD43-256-HW: C-1-13..16, C-1-20 (Rink 5).
  - CD63-1TBE-HW: C-1-12, C-1-21, C-1-23, C-1-24 (Rink 4: N3 x1, N6 x3; the Rink calc buys 1 TB, 60 days).
  - CD63-512E-HW: C-1-25, C-1-27, C-1-28 (Mackay Park 3), C-1-50, C-1-51 (Glenbrook 2).
  - CF83-512E-HW: C-1-26. CB62-2TBTE-HW: C-1-29. CH63-2TBE-HW: C-1-30, C-1-31 (Mackay Park 2), C-1-56 (Garret 1), C-1-58, C-1-59 (Denning 2).
  - CM42-256-HW: C-1-41..45 (Mackay Office 5), C-1-52..55 (Glenbrook 4).
- Check, site by site (Devices on each site's Sheet vs its calc): Rink, Mackay Park, Mackay Office, Glenbrook, Garret, Denning all match. BOM totals: CY63-1TBE-HW 8, CD43-256E-HW 21, CD43-256-HW 5, CD63-1TBE-HW 4, CD63-512E-HW 5, CF83-512E-HW 1, CB62-2TBTE-HW 1, CH63-2TBE-HW 5, CM42-256-HW 9 (59 cameras). No base-model camera row is left on the BOM.
- Camera Schedule (N01): 58 of 59 cameras print lens figures. C-1-29 (CB62-2TBTE-HW) still prints "No lens figures". Not the SKU: it printed the same as plain CB62-TE before this change. Plot's lens table (camera-lens.ts) has CB62-E and CB63-TE but no "Verkada CB62-TE" row. Code; no job-side cure without naming a different camera.
- Desk only, not printed and not an Issue warning: `schedule show camera` says "Out of step in 59 places" (Model says CD63-512E-HW, but its Typical is a Verkada CD63-E). Code: the sync check should read the model out of a storage SKU the way the lens lookup now does.
- First issue recorded: `front revision "Englewood Parks" --number 0 --description "Design" --date 03/02/26 --by IC`. Date from the original deck (originals/cameras.pdf, every page: "Updated: 3-2-2026", REV A). The cover now prints 03/02/2026 and Revision 0, and every title block has the row.
- Issued "Englewood Parks.pdf": 36 pages, 0 warnings, `plot check` passes. Looked at A01, N01, G09. The deck attachment is still detached (left as is).


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- B02 blank band between the aerial and the Notes: `act moveNotes` B2 to 0.5,14.4 (right under the aerial).
- Issued `Englewood Parks.pdf`: 34 pages (was 37: the newer build puts the six wall layouts on three pages, two a page), 0 warnings. Looked at pages 5 and 20-22.
- The Rink IDF tag was not touched.
- Left: five wall layouts are still an empty "Existing conditions" box (the deck's head-end photos are not split out per closet; the box and its wording are code). Inset prints "Snack Shop" without "IDF", tiny diagram with a loose SOL node, gear names past their boxes, 4.8 pt tags: code.

## Nov 10 look pass 5 fixes

- C01, loose "SW (by others)" in the Office IDF: the closet's contents were three items ("Existing PoE Switch (By Others)", "Remain As-Is", "SW (By Others)"); the riser links only the first two boxes, so the third stood alone. "Remain As-Is" is a remark, not a box. `closet edit "Englewood Parks" "Office IDF, Mackay Park Offices" --contents "Existing PoE Switch (By Others), SW As-Is (By Others)"`: two boxes, linked, as the Rink IDF and Field House IDF.
  - Tried first: "Existing PoE Switch As-Is (By Others)" as box one. The link drops from the middle of the first box, and a first box wider than about twice the second misses it (code). So the as-is remark sits on the second box.
- C02, "NS-5AC Radio" in the Score Board with no line: same cause (the link from the wide NetWay box drops to the right of the narrower radio box). The radio is already on the riser as the drop "To Network (Typ. of 1): PTP-1-02", and the Snack Shop IDF lists no radio box for PTP-1-01. `closet edit "Englewood Parks" "Score Board, Mackay Park" --contents "NetWay4E1BTWPX PoE++ Switch"`. The NS-5AC stays on the plan, the schedules and the Bill of Materials as PTP-1-02.
- Code: the riser's box-to-box link should reach a box narrower than the one above it.
- Not touched: plan tone (set by hand, no `--tone auto`), backdrops, the Rink IDF tag.

- Nov 10 (hub), after tags PR #228: hand-set tag spots on C-1-29 and PTP-1-01 cleared (`device tag --back`) so they move off the callout cloud.

- Nov 10 (hub), look pass 8: the B02 enlarged view (blurry, half the Sheet) is dropped (`viewport remove B02/2`). The plan itself now prints larger: `sheet scale B02 --from 2,5 --to 12,5 --length 458.33' --snap 1\" = 60'-0\"` (same real scale, the plan resized from 1\" = 100'), then `act movePlan` dx 10.3, dy 2.6 so it sits right of the notes. Devices rode along; job check passes. Looked at B02: all nine Devices read without the inset.

## Nov 10 look pass 9 (hub)
- C02 Snack Shop IDF box read "NetWaySP8BTB PoE++ Switch" while G02 and the Bill of Materials buy NETWAYSP8WP (the calculator part). Closet contents now read "NETWAYSP8WP PoE+ Switch". Re-issued on f3c78d96.

## Nov 10 content check (checker A)
Backup: scratchpad/fixbak/content/Englewood Parks/. Read against the six calculators (Bill of Materials tabs, summed) and cameras.pdf. 59 cameras by site and model, storage SKUs, licenses 46/8/5, Gridless kits 3, switches, injector, old tags (EXT, INT, MS-EXT, AP), locations, addresses, date and the notes' scope words: match. Mount counts differ only where the gap log already names a source mistake (CJBOX 29 vs 26, ARM 5 vs 4, YPEND 4 vs 3).
- Radio part read "NS-5AC". calc-mackay.xlsm Bill of Materials: "NS-5AC-US". Fix: `device set "Englewood Parks" PTP-1-01 PTP-1-02 --model "Ubiquiti NS-5AC-US"`; the BOM rows follow.
- Legend called the CF83-E "360° camera, interior". It is the outdoor fisheye on the Snack Shop wall (calc-mackay: "CF83-E Outdoor Fisheye Camera"; cameras.pdf p.2 EXT-2, wall mounted). Fix: `front legend "Englewood Parks" "Verkada CF83-E" show --words "Fisheye camera, exterior (CF83-E)"`.
- B02 note 5 said "NetWaySP8"; the calculator part is NETWAYSP8WP (`sheet notes B02 --edit 5`).
- Re-issued Englewood Parks.pdf: 0 warnings, `job check` passes.
- CODE: the Score Board pole page still prints "Altronix NetWaySP4BTWPX on a PMK2 pole kit" though the box is set to NetWay4E1BTWPX (gear list, G02 key and the BOM all say NetWay4E1BTWPX). Gap 1, still open for that line.
- CODE (logged): notes on B03, B04 and B05 say "See C01", the Rink riser, not their own site's riser.
- OPEN (logged, For Isaiah): M1 buys ETH-SP-G2 x2 and a TBD PoE injector x2, N7 a Ditek surge x3, the Score Board three more; no calculator buys them.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotA/Englewood Parks/. Build 94016b4d. From audit-nov9/look11/spot-A.md.
- Snack Shop IDF, four cameras with no port: C-1-25, 27, 28, 29 reuse existing cable (A1X) and the Cable Schedule already sent them to SW-Snack Shop IDF (the new 8-port NETWAYSP8WP the calculator buys; the closet has no other switch). `closet land-all` skips reused cable, so ports typed: `device set C-1-25 --switch "SW-Snack Shop IDF" --switchPort 3`, C-1-27 port 4, C-1-28 port 5, C-1-29 port 6 (C-1-26 is 1, PTP-1-01 is 2). Patching and Cable Schedule now show all six on the switch, as the riser. No length changed (61 rows, 6,340 ft).
- M01: key 1 "Point-to-Point Radio, PoE" with no maker and note 4 "This detail names no radio. Type the maker's radio..." (authoring words). M1 wiring rewritten (`spec from`, `typical wiring`): key 1 "Ubiquiti, Point-to-Point Radio, PoE, NS-5AC-US" (calc-mackay part), note 4 removed. The Devices' Model was "Ubiquiti NS-5AC-US" and then printed the maker twice on the BOM: `device set PTP-1-01 PTP-1-02 --model "NS-5AC-US"`. Bill of Materials rows identical to before.
- Re-issued Englewood Parks.pdf, 28 pages, 2 warnings (Snack Shop IDF and Garrett Field House walls marked existing, no layout: standing notices). job check ok (all checks true).
- Left as code: N5/N7 note "(N13)" (library Typical text; the job has no N13); G02 Snack Shop Terminations still counts 2 runs (Plot does not count reused cable as landing on a wall); "LAN, 3 Switches"; A1X Cable Type words said three times; A1X label wrap; M02 empty wiring box and key bubbles.
- SKIPPED, designer's call: DTK-MRJPOE on 5 cameras against Qty 3. Plot buys 3 on N7 plus SP-1 to SP-3 in the Score Board enclosure, which stand in for the two N5 cameras and PTP-1-02 (gap 16 dedupe), 6 in all. No calculator buys any surge protector, so the source cannot settle the count (already open for Isaiah).
- Left, no source: C-1-29 lens figures; injector "per the Radio's Maker" TBD; "EDC deck" wording in notes.

## Nov 10 riser thread items (PR #331)
Backup: scratchpad/fixbak/riser331/Englewood Parks/. CLI: w33 at c3666168.
- The PoE switch was spelled three ways in the cables' home words, so the Cable Schedule's To column read "PoE Switch (By Others)" (29 rows: N1, N2, N3), "PoE Switch" (10 rows: N6, R1, R2, R3) and "PoE Network Switch" (9 rows: N4), sometimes in one closet. Eight Typicals carried the two odd spellings, not three: N1, N2, N3, P1, Q1 ("To PoE Switch (By Others)") and N4, N5, N7 ("To PoE Network Switch").
- EDC's PICK: all read "To PoE Switch" now, as N6 and R1 to R4 already did. Reason: it is true at every site. P1, Q1 and N6 land on the Snack Shop switch EDC furnishes (NETWAYSP8WP) and N5 on EDC's Score Board switch, so "(By Others)" was wrong there. Who furnishes each switch stays on the riser boxes ("Existing PoE Switch (By Others)") and the plan notes ("Rink IDF, switch by others").
- How: `spec from <code>`, home word changed in the file, `spec check`, `typical wiring <code> --wiring <file> --keep-parts` (`typical edit --patch` cannot reach a cable's home words; `typical terminal setHome` takes lock cables only). The wiring write swapped N1, N2 and N3's two notes for the file's library note; put back with `typical edit --note` (twice). Checked by diff of `typical show` before and after: only the home word changed. Device list identical. `plot check` passes.
- Cable Schedule To column: 48 rows "PoE Switch", none other. Re-issued Englewood Parks.pdf, 28 pages, 2 warnings (two existing walls, standing), `job check` passes.
- Left: M1 (NS-5AC radio) still says "To Network Switch (By Others)" though both radios land on EDC's switches; not a PoE switch word, not changed.

- Nov 12 21:30 UTC, v340 (8d8bf1e7, PR #341): re-issued. Snack Shop cameras C-1-25, 27, 28, 29 now print ports 3, 4, 5, 6 on the 8-port switch (were 7 to 10). Job check passes all checks. Port fault closed.
