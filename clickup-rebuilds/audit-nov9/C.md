# Audit group C (Nov 9): Manchester, Camden, Hillsdale, Englewood Parks, Saddle River

Build: PR #33 head aa7e707a. Sets: scratchpad/audit/jobs/<Job>/audit.pdf. Originals: clickup-rebuilds/NN-*/originals/. Read-only. The two experiments on audit copies (Hillsdale `cable edit L1 --by others`, Saddle `device set ... --typical V20`) were undone.

## Manchester HS (10)
**Manchester HS: BETTER 4 / MATCH 7 / SHORT 7.** The scope and hardware match the calculator exactly. The original is one Visio markup page; Plot prints a 14-page set. What is missing is the calculator's loose items (licenses, AA packs) and some part numbers.

Originals: plan-edits.pdf (1 page: LEB-1..17, "GWE QTY 4 MC-GWE", "Trove 1 w/ MC-1502"); ac-calc.xlsx sheet "Hardware+ BOM".

MATCH: 17 LE locks (CR-1-01..17, B01) = LEB-1..17; 4 GWE = calc MC-GWE x4; MC-MP1502 x1; MC-T1MK1F4SMC x1; 12 V 6 Ah battery x1; 4 shielded gateway runs (L6, 220 ft) = calc "4 shielded runs"; 1 CAT6 for the controller (A1) = calc "Cat6 runs for controllers: 1".

SHORT:
1. **Monitor Cast door licenses (IPMC-UL x15) are not on the BOM** (calc row "IPMC-UL 15"; audit.pdf G04 has no Licenses group). Plot code (schedules/BOM): Plot makes Verkada licenses only, nothing for i-PRO/MonitorCast (`grep IPMC src` finds nothing). Job-side now: `plot bom add "Manchester HS" --item License --maker i-PRO --part IPMC-UL --qty 15 --description "Monitor Cast door license" --system "Access Control"`. Medium.
2. **The AA battery packs (Duracell PC1500BKD x4) are missing.** Job-side: `plot bom add "Manchester HS" --item Batteries --maker Duracell --part PC1500BKD --qty 4 --description "24-pack AA 1.5 V" --system "Access Control"`. Low.
3. **The battery prints "TBD / TBD"** (G04 Head End "Battery, 12 V 6 Ah ... TBD TBD"). Plot code (library/parts): catalog.ts BATTERY_6AH has an empty maker and model. Low.
4. **The gateway prints Schlage "GWE", not the i-PRO part EDC buys (MC-GWE)** (G04 Parts M1). Job-side: `plot spec from "Manchester HS" M1 --out m1.json`, change the maker/part to i-PRO MC-GWE, then `plot typical wiring "Manchester HS" M1 --wiring m1.json`. Low.
5. **Issue warning "Cable ACP-1-01 ... prints no length".** This is real job data: the job has no closet (`closet list` is empty), so the controller's A1 to the District switch has nothing to measure to. Job-side: `plot closet add "Manchester HS" --floor 1 --name "District IDF" --contents "SW (By Others)"`, then `plot closet spot "Manchester HS" "District IDF" --sheet B01 --at x,y` once the switch room is known. The warning's words ("its closet") assume a closet exists. Low.
6. **The C1 lock elevation draws no lock art**, only key circles on a blank door. The key also reads "Schlage, Schlage, LE Wireless Mortise Lock" (audit.pdf L01). Plot code (typicals/details), same as Hillsdale gap 20. Low.
7. **L6 says "order 1 box of 1000 ft" for 220 ft**; the calc buys 300 ft cut ("ShPL 18/4 300"). Plot code (BOM boxes rule), shared with Camden. Low.

BETTER: lock-to-gateway distances checked against the 30 ft and 5-lock GWE limits; a panel layout with the Trove1, terminations and power budget (H01/H02); a Cable Schedule with lengths and conductor landings (G03); door and gateway details written from the Schlage data sheets (L01/M01).

Gap log: 11 (renumber kills note refs) now prints correctly: B01 note 3 `{sheet:typical:C1}` -> "See L01 ... M01" (fixed by #146, Camden 8). Items 1-10 and 12-13 are still FIXED. 14 (loose items) is now doable with `plot bom add` (see 1-2).

## Camden Academy (11)
**Camden Academy: BETTER 4 / MATCH 6 / SHORT 4.** The BOM matches the Verkada calculator and the Gridless quote line for line, and all the gaps left are cosmetic. The original has no drawings at all.

MATCH (calc "Bill of Materials"; gridless-proposal.pdf p.1 viewed): CD63-512E-HW x2; LIC-CAM-5Y-CAP x2; ACC-MNT-LBRAC-1 x2; ACC-MNT-POLE-1 x2; GS2-LTE-3, GSX-001, GSX-SP-2 x2, GSX-019 x2, GSX-024 x2, GS-LIC-3Y (all on audit.pdf G-BOM, page 7); 2 CAT6 runs = calc "CAT6 runs: 2".

SHORT:
1. **No camera headings, so no view cones and empty Heading/Purpose columns** (`device list`: no view; gap note 15). Job-side: `plot device view "Camden Academy" C-1-01 --heading 270` and `plot device view "Camden Academy" C-1-02 --heading 90`. Low.
2. **The Camera Schedule prints "No lens figures" for CD63-E** (page 9, rows C-1-01/02). Plot code (library/parts: CD63-E lens data). Low.
3. **On B01 the SOL-1-01 bubble sits on the camera glyph and the two camera bubbles touch** (page 4 zoomed). Plot code (floor plan tag placement for stacked Devices). Low.
4. **A7 says "order 1 box of 1000 ft" for 30 ft** (G-BOM Cables). Plot code (BOM boxes rule). Low.

BETTER: the pole elevation with panels, Sentry and mount (M01); cameras homed to the Sentry PoE ports with lengths; Patching, Cable and Camera Schedules; a cover and drawing list.

Gap log: all hub items confirmed FIXED in this set (10 pages, no warnings). Notes 14 (address), 16 (solar study town) and 17 (Sentry port names) are still for the PM.

## Hillsdale GGW (12)
**Hillsdale GGW: BETTER 5 / MATCH 9 / SHORT 9.** Every count matches the scope brief and the calculator. One regression on this build (AC12s in the IDF are treated as door-mounted), and the visitor-management calculator is not in the set.

MATCH (scope-brief p.1-2; ac-calc-v212 "Bill of Materials"; audit.pdf G07): 19 wired (A1 17 + A2 2); 63 C1; 8 C2; 19 PIM400; 3 TD53; 1 AC62 + 2 AC43 + 8 AC12 (11 ACP, per-IDF split as the scope); LIC-AC-10Y-CAP 90, LIC-TD-10Y-CAP 3, LIC-TX-10Y-CAP 2; ACC-BAT-18AH 1, ACC-BAT-4AH 2; 4460A 19; AL600ULACM 3; trim plate, rain hood, cards and fobs as Other Items.

SHORT:
1. **Regression: every AC12 is treated as "at its door", but these 8 sit in the IDFs.** The scope says "controllers ... located at that IDF"; the original legend reads "(4) AC12 - Wireless Door Controllers" under IDF-1. Cause: commit 96044fa5 (S21-3/S30-1); `panelAtDoor()` (src/document/panel-at-door.ts) matches any placed Device whose Model is AC12 and never looks at where it is. Effects in this set:
   - 8 Issue warnings "ACP-x-xx is an AC12 at its door".
   - The AC12s are dropped from the G01 Enclosure Schedule (it lists only AC62 and 2 AC43) and from the G02-G04 "Equipment to fit" and Current tables (G02 shows only ACP-1-01 and LPS-1-01).
   - 14 Cable Schedule rows say "Estimate: to the controller at the door" for cables that run to the IDF (for example PIM-01-09, IC-01-31).

   Plot code (wall/panel layouts, schedules, issue checks): an AC12 whose Location or closet is a closet should stay a closet controller. Medium-high. Following the warning's advice (`device set --cable A1`) would only cover it up.
2. **The visitor-management calculator (visitor-calc.xlsm) is not in the set**: iPad ACCX-TBL-3, stand ACCX-TBL-STD-1, LIC-WP-5Y-CAP-K, Brother printer ACCX-PRT-1, labels ACCX-PRT-LBL-1 x4. Job-side: one `plot bom add "Hillsdale GGW" --item Visitor --maker Verkada --part <part> --qty <n> --description ... --system "Visitor Management"` per line. It could instead be a separate quote; ask the PM. Medium.
3. **The BOM still buys all the cable** (L1 3,625 ft, L3 3,940, L4 3,940, L6 2,455, E1, A1), though the scope says "Wiring ... not included" (gap 12). Plot can do this now: on the audit copy `cable edit L1 --by others` took L1 off the BOM (then undone). Job-side: `plot cable edit "Hillsdale GGW" all --by others`. Medium.
4. **The 20 later-phase openings are left off**; the original draws them as EXTRA_L_* (ac-design p.1) (gap 13). `device status ... future` now exists. Job-side: place them with `plot device add "Hillsdale GGW" --block CR --sheet B0n --at x,y --typical C1`, then `plot device status "Hillsdale GGW" <tags> future`. Medium.
5. **The backbones between the existing IDFs print as new** (`riser show`: two A1 backbones, not existing; gap 14). Job-side: `plot riser backbone edit "Hillsdale GGW" --from "IDF 2" --to "IDF 1" --existing on`, and the same for IDF 3. Low.
6. **Mounting hardware (MISC-AC-PARTS x3) is missing.** Job-side: `plot bom add "Hillsdale GGW" --item Misc --part MISC-AC-PARTS --qty 3 --description "Mounting hardware / installation equipment" --system "Access Control"`. Low.
7. **The desk-station iPad (ACCX-TBL-3) is only in the Devices count, not in Parts**; Parts has only the stand (G07). Other Devices (TD53, LEB) appear in both. Plot code (schedules/BOM: a Device with no Typical). Low.
8. **Bubble cable text is clipped**: CR-1-31 prints "A1,L" (B01 zoomed). Plot code (floor plan). Low.
9. **Issue says "2 Devices are Unplaced: DS-1-01, DS-1-02"**, but the scope says "installed where requested". Not a job gap; the warning is noise until the stations are placed. Low.

Smaller differences: AC43 prints part "AC43" where the calc buys AC43-HW-NA, and ACC-BAT-4AH is described "12 V 4.5 Ah". Plot adds BT126 x6 for the AL600s, which the calc does not buy: correct, but it is cost the quote never carried.

BETTER: a 26-page set where the original is 3 marked-up plans (riser, 3 wall layouts, 3 panel layouts, board and door schedules, intercom schedule, details); per-door gateway and panel; six AD34 runs over 250 ft flagged (the Issue warnings are real: Verkada's 22 AWG limit, gap 10 CHECKED; job-side, draw the routes or move them to a nearer panel); license terms; a door license for every door.

Gap log: 3, 5, 6, 7, 8, 9, 11 and 19 are FIXED. 12 and 14 are now job-side (see 3, 5). 13 is job-side (see 4). 20 (lock art) is still OPEN (seen on Manchester L01).

## Englewood Parks (13)
**Englewood Parks: BETTER 4 / MATCH 8 / SHORT 8.** Camera, license and mount counts match the six calculators (and correct their mistakes), but three Head End items are bought twice, part numbers lose the storage size, and the solar poles print as mains-powered pole enclosures.

Totals from the 6 calcs vs audit.pdf G12-G13:

MATCH:
- Cameras per model: CB62-TE 1, CD43 5, CD43-E 21, CD63-E 9, CF83-E 1, CH63-E 5, CM42 9, CY63-E 8 (59).
- NS-5AC 2.
- LIC-CAM-3Y 46, MLT2 8, MLT4 5.
- LBRAC 6, HPEND 5, POLE 5, XLARM 4, YJBOX 4, CORNER 2, SJBOX 5, MJBOX 5, ANGLE-1 1.
- NETWAYSP8WP, NetWay4E1BTWPX.
- Gridless GS2-000-4/GSX-001/GSX-5G-EXT/GS-LIC-3Y x3.

SHORT:
1. **Three items are bought twice**, once by the Head End and again by an Other Items workaround (gap 17 predicted this): GS2-000-4 (Head End x3 + bi1 x3), NETWAYSP8WP (Head End + bi9), ACC-POE-60W (Head End + bi10). Job-side: `plot bom remove "Englewood Parks" --id bi1`, `--id bi9`, `--id bi10`. Also check whether the Head End GS2-000-4 line ("... 5G Modem, Pole Mount Kit") already covers bi2 GSX-001 and bi3 GSX-5G-EXT. Medium.
2. **The BOM buys model names, not SKUs**, so the storage tier is lost: CD43-E for the calc's CD43-256E-HW, CD63-E for a mix of 4x CD63-1TBE-HW and 5x CD63-512E-HW, and likewise CY63-1TBE, CH63-2TBE, CB62-2TBTE, CF83-512E, CM42-256. Camden gets SKUs because its Typical part row carries one. Job-side: give each N/R/P/Q Typical's camera row the full SKU (`spec from` -> edit -> `typical wiring`); the Rink CD63s need their own Typical (1TB). Medium.
3. **The Gridless poles still print as mains pole enclosures** (gap 2, = S10-1). Enclosure Schedule: "SW-Garrett Pole ... 0 cameras, a surge protector each. 120 VAC by the electrician" (same for both Denning poles); the wall-layout pages say "SFP uplink" and "120 VAC by the electrician". "0 cameras" is also wrong: C-1-56 lands on SW-Garrett Pole. Job-side: rebuild as Camden did, with a SOL Device on library M11 (`plot device add ... --block SOL --typical M11`) and the cameras homed to it, then delete the pole closets. Plot code (gear/enclosure schedule): the camera count on pole closets. Medium.
4. **The site photos are not used.** The original deck keys the interior and pole cameras on photos (cameras.pdf pp.1, 2, 5, 6); the Plot set has none (`shape list` B01/B03/B04: 0 pictures). Place Picture exists (#143). Job-side: extract with pdfimages, then `plot shape picture "Englewood Parks" B01 --file <photo> --box x,y,w`, with a callout naming the tag. Medium.
5. **B02's enlarged "Snack Shop" view sits over the lower right of the main aerial**, its "Snack Shop IDF" label is cut off at the view's edge, and it is titled 1/32" = 1'-0" (architectural on an engineering aerial; gaps 11, 20) (page 5). Plot code (floor plan viewports); job-side: `plot viewport set "Englewood Parks" B02/2 --at x,y --size w,h` to clear the plan. Low.
6. **Tags still number across all six sites** (C-1-01..59; gap 10, waiting on Isaiah). Low.
7. **"PoE Injector, per the Radio's Maker" prints TBD x2** (the NS-5AC ships with its adapter), and the calc's 5G DATA SIM x3 and "GS2 MISC" x3 lines are absent. Job-side: `bom add`/`bom remove`. Low.
8. **Mount counts differ from the calcs**: Plot buys ARM 5 vs 4 and YPEND 4 vs 3 (R1 wall arm plus R3 corner). Plot is likely right (the Rink calc is short on mounts), but confirm before quoting. Low.

Issue warnings: the 3 Rink runs at 315-335 ft over CAT5e are real (existing runs, distances read off an aerial; note 21). Job-side: draw the routes (`plot pathway add ... --kind homeRun`) or accept them with the note.

BETTER: CJBOX 29 vs the calcs' 26 (catches the Rink calc's 3-short error); a 45-page set where the original is a 6-page deck (per-site risers, 9 wall layouts, Patching, Cable and Camera Schedules, 6 detail pages); every camera run with a length and the over-295 ft flags; existing reused cable marked as such.

Gap log: 1 (gear set on pole) was not re-tested. 8, 13 and 18 are FIXED (risers follow plan order and titles). 19 is FIXED (Ubiquiti prints). 2, 10, 11 and 20 are still OPEN (above).

## Saddle River (14)
**Saddle River: BETTER 5 / MATCH 1 / SHORT 6.** The speaker count matches the takeoff exactly, but the BOM buys the wrong speaker models, so the set cannot go out until the speakers move to the library Typicals that now exist.

MATCH: 97 speakers per model and floor = the layouts-v5 legends: B01 MB8TSLVR 8; B02 CSD2X2VRU 34, C126WT 9, SHS-3T2 6, A6TW 5, A6TB 2, A2TW 1; B03 C126WT 10, CSD2X2VRU 20, S5TW 2.

SHORT:
1. **The BOM buys the wrong speakers** (high). Every speaker is still on generic V1/V2, so G04 buys 60 Bogen S86T725PG8WBR with RE84 + TB8, and 37 WBS8T725BR. It should buy 54 CSD2X2VRU, 19 C126WT, 8 MB8TSLVR, 6 SHS-3T2, 7 A6T, 1 A2T and 2 S5T. The V detail sheets show the wrong products too. The library has V20 and V22-V26 (#153). Job-side: `plot device set "Saddle River" <tags by model> --typical V20` for CSD2X2VRU, V22 for MB8TSLVR, V23 for Control 126WT, V24 for SHS-3T2, V25 for A6T*, V26 for A2T. Then `plot typical renumber "Saddle River"` and re-issue. Tested on the audit copy: V20 bought 54 CSD2X2VRU, then undone.
2. **There is no library Typical for the Bogen S5T** (2 on B03). Plot code (library). Low.
3. **The C01 Paging Riser draws per-floor bundles, not one line per zone.** It shows "(97) U1" into PA-1-01/AMP-1-01..03 and "To Speakers (Typ. of 57)", which contradicts the Cable Schedule: speakers now loop (G02: "Estimate: 70 V loop from SPK-P1-01"), so only the 7 zone lines home run. paging-design.md 5a wants one line per zone with channel and watts. Plot code (risers). Medium.
4. **No per-speaker taps are set**: the A6T exterior and noisy rooms are at the Typical default (`device list` fields show no tap; gap 6). Job-side: set Tap (W) on those Devices with `device set`. Low.
5. **Still on 11x17 at 3/64"; B02 is crowded and its bubbles touch** (gap 14). Arch D now prints true scales (#143). Job-side: `plot job issue "Saddle River" --paper arch-d`, then re-place the plans at 3/32". Low.
6. **"1500 VA UPS on a Wall Shelf" prints TBD/TBD on the BOM.** Plot code (V17 parts). Low.

Issue warnings (AMP-01-07..09 renumbered to AMP-01-01..03 after Rev 0): real, not a bug, because the tags changed after Revision 0 was issued. Job-side: record it with `plot front revision "Saddle River" --description "Amplifier tags renumbered"`, or relabel.

BETTER: a head end, 7 zones, amplifier channels, Paging Zone and Amplifier Schedules (K03/K04) where the original has none; a Cable Schedule that loops each 70 V zone (gap 9 FIXED); a head-end wall layout; the original's conduit callouts carried as B02 notes 4-6; a cover, legend and drawing list.

Gap log: 4, 5 (riser exists), 9, 12, 13 and 15 are FIXED. 1 is fixed in code; the job still needs the Arch D move. 6 and 7 are now job-side (see 1, 4). 8 was not re-checked.
