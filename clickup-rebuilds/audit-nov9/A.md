# Audit Nov 9: checker group A (Davion, River Edge, Varisco, Cape May x4)

Build: PR #33 branch head aa7e707a, audit copies under scratchpad/audit/jobs. Sets read: `<Job>/audit.pdf`, issue/check JSON in audit/results. BOMs exported with `schedule export <job> bom` and compared line by line with the original calculators (openpyxl). All `plot check` runs pass (0 failing Typicals) on all 7 jobs.
Experiments on audit copies (all undone afterwards): `schedule licenses 5`, `device set --typical N18/R13` (Welcome Center), `--typical Q9` (Public Works), dropping a CD43 into Varisco.

What changed in Plot since the gap logs were written, so many old OPEN items are now **job-side** (the jobs were never updated): `schedule licenses <job> 1|3|5|10`, `device status ... future`, `bom add/set/remove`, `front set --addresses`, library Typicals A13 (reader only), N18 (CD63-E L-bracket), N19/N21/N22 (junction box domes), Q5 (CB62-E), N23 (CM41-E), R13/R14 (CH53-E/CH63-E corner + large arm), Q9 (CR63-E solar pole), I7/I8 (WH52, BR33), gear POE90/POE60/POE60HS, GW, AC12.

---

## Davion
**Davion: BETTER 9 / MATCH 6 / SHORT 7**. Scope counts match the Visio and SOW exactly (49 cameras, 12 doors, alarm line). The 29-page set is far ahead of the one-page Visio. What's missing is front-desk and head-end items the calc and SOW sell: the iPad answer station, the VX52 viewing station, the UXG-Lite gateway and the 3rd switch.

Matches: cameras CM42 17 / CD43-E 10 / CY53-E 18 / CH53-E 4 (Visio legend "10 exterior + 39 interior", SOW 2.2). Doors 11 AD34 + TD53. Alarm BP52 1, BE32 3, BK22 2, BR11 5, BZ32 5, DPI 25 + 3 at AC doors = 28 (alarms.xlsx). License counts CAM 27, MLT2 18, MLT4 4, TD 1, BX-MA 1, BX-CEL 1. AC62 + ACC-BAT-18AH, ACC-AD-BP x4, HOOD, EV3 (ac-calc).

SHORT:
1. **iPad answer station is missing** (SOW 2.1 "one iPad-based Answer Station at the front desk"; verkada-calc ACCX-TBL-3, ACCX-TBL-STD-1, LIC-TX-3Y-CAP). Neither the plan nor the BOM has it. The DS Block is in the job's stencil but not placed. Job-side: `plot device add Davion --block DS --sheet B01 --at x,y --location "Front desk"`. Medium.
2. **VX52 viewing station and UXG-Lite gateway are missing** (verkada-calc VX52-HW + LIC-VX-3Y-CAP, UXG-LITE). Job-side: `plot device add Davion --block VS --sheet B01 --at x,y` and `plot gear add Davion IDF GW`. Medium. (I did not check whether DS/VS buy their LIC-TX/LIC-VX lines. Look at the BOM after adding them.)
3. **Plot has 2 Ubiquiti switches; the calc and SOW have 3** (verkada-calc USW-PRO-48-POE x3; SOW 2.2 "Three (3) camera network switches"). Plot has SW-IDF and SW-3 as USW-PRO-48-POE, plus SW-IDF 2 as an HPE Aruba JL677A "by others" (BOM, Head End). Job-side: `plot gear set Davion "IDF 2" "SW-IDF 2" --model SW48U --by edc`. Medium.
4. **Issue warning: BE-1-03, DPC-1-02 and SS-1-03 sit under the B01 Notes list.** Zoomed at 150 dpi, the symbols are hidden under the white notes mask and only the bubbles show below the list. This is a real job-data problem (gap 9's warning working as intended). Job-side: `plot device set Davion BE-1-03 --at x,y` (same for DPC-1-02, SS-1-03), moving each to a spot clear of the Notes column (`sheet notes Davion B01 --list` gives the frame). Low to medium.
5. **Issue warning: C-1-32 belongs to IDF but its cable lands on SW-IDF 2.** Job data. Job-side: `plot device set Davion C-1-32 --closet "IDF 2"`, or `plot closet land-all Davion IDF` to put it back on IDF. Low.
6. **Company phone and city differ from the original.** The set prints 201-457-3311 (30 places). The Visio prints 888-902-4091 and www.easterndatacomm.com. Job-side: `plot sheet title Davion A01 --field companyPhone --value "888-902-4091"`. The cover and title block say "North Brunswick, NJ 08902", but the Visio, SOW and verkada-calc say "South Brunswick" (ac-calc says "North Bruswick"). That's a source conflict for Isaiah, not a Plot gap. Low.
7. **Paper.** The original is one 34x22 sheet. Plot prints 11x17, or Arch D (36x24) as a scaled 11x17, which gives non-standard scales (Cape May gap 14). Plot has no 34x22 (2 x 11x17) paper. Plot code: cover/front (print sizes). Low.

Issue warnings, the other five: C-1-24/26/30/43/44 are over 295 ft. This is a real design finding the original never caught; leave it for the designer. Camera-grid "out of step" (C-1-19/22 Model CD43-E on N1 CD43) is cosmetic, and the BOM correctly buys CD43-E x10.
Not counted (design calls): mounts follow the drawing (18 ARM + YPEND). The calc's mix is 3 CORNER / 3 ARM / 3 YPEND / 15 YJBOX, and R7/R8 now exist if Isaiah wants it matched. Plot buys 12 door licenses vs the calc's 11 (gap 34: the intercom door, Plot's rule).

BETTER: riser C01; wall layouts and rack elevations G02/G03; cable schedule with lengths and box counts ("order 8 boxes of 1000 ft"); BOM with licenses, other items and system column; door details L01; camera details O01/O02; intrusion zone schedule plus 4 alarm detail pages; access point and intercom schedules; patching D01/D02; the 295 ft overrun finding.

Gap log: everything marked FIXED is still fixed. 3 (rotated PDFs), 10, 11 and 17 are NOTE/OPEN and unchanged.

---

## River Edge
**River Edge: BETTER 8 / MATCH 5 / SHORT 4**. Every item on the one-page original is in the 13-page set. The only real BOM gap is the ButterflyMX software license, which can now be added from the job side.

Matches: IC-1-01 at the main lobby; existing ACP above the lobby ceiling (prints with an E, off the closet wall); hardware list (intercom, XBUT-HG003S, LENSUPS1500a + shelf typed to match acs-calc); the installation notes, carried as B01 notes 1-6; cables by others (A1, two F1).

SHORT:
1. **ButterflyMX Commercial Intercom Software (9-15 suites, 1 yr) is missing from the BOM** (acs-calc "Bill of Materials" row 5). Gap 20 is now unblocked because `bom add` is on this branch. Job-side: `plot bom add "River Edge" --item License --description "ButterflyMX Commercial Intercom Software, 9-15 suites, 1 year" --maker ButterflyMX --part "Commercial Intercom Software" --qty 1 --system "Access Control"`. Medium.
2. **BOM buys 2 x Altronix BT126 batteries for "PS-1"** (G04 BOM, Head End). PS-1 is the ButterflyMX plug-in 24 VDC adapter, typed over an AL600 box (gap 8). The battery row comes from the AL600 box. The calc buys no batteries. Plot code: wall layouts / BOM (a typed box keeps its catalog box's batteries; there is still no small-adapter catalog box). Low to medium.
3. **The existing ACP-1-01 prints an empty "-- | --" bubble** on B01 (zoomed in the enlarged lobby view). Remove devices are fixed (tag only), and existing paging got a fix in 93d3c948, but an existing ACP still gets the empty two-cell bubble. Plot code: floor plan. Low.
4. **Gap 18 is still open.** `gear list` shows the switch as "SW-Network Closet", and two boxes are tagged UPS-1 (EDC LENSUPS1500a, plus the hidden SMX2000LVUS). The BOM row reads "SW-Network Closet". Plot code: wall layouts (`closet land-all` naming). Low.

Also seen, not counted: C01 riser draws all three runs from the network closet and leaves out the lobby ACP the F1 relay pair lands on (cosmetic). Issue warning "IC-01-01, IC-P-01-01 print no length": honest, since the closet location is unknown (gap 19). The original has no lengths at all.

BETTER: cover and drawing list with revision log; legend; Door Type A1 wiring detail for ButterflyMX; cable schedule with landings; G01 closet wall (existing conditions); enclosure schedule; demolition list (Aiphone, IEI keypad); intercom schedule; the exposed-release circuit finding (excepted, flagged).

Gap log: 8 and 18 are still OPEN (confirmed). 20 can now be fixed from the job side (item 1). I did not retest 15 (typical renumber references) or 16/17 (desk-only).

---

## Maria Varisco
**Maria Varisco: BETTER 8 / MATCH 7 / SHORT 5**. Camera and door counts match all four calculators exactly, and most of the old library gaps are fixed. What's left is mostly job-side: 5-year licenses, the AC12 injectors, and a cover that shows one address.

Matches: 18 cameras (CD53 5, CM42 3, CD63-E 2, CH63-E 5, CY53-E 1, CB63-E 1, CD53-E 1), the same as the sum of the three camera calcs and the survey PDFs. AC12 x2, AD34 x2, HES 9600-630, HES 5000-12/24D-501-630. License counts CAM 12, MLT4 5, MLT2 1, AC 2. CORNER/XLARM/HPEND x5 (R1 now a real corner + large arm Typical). LBRAC 2. The AC12 is at the door, with its own CAT6 run (G04 cable schedule: ACP-1-01 at SW-IDF 1 port 5, door cables 30 ft to the controller).

SHORT:
1. **Licenses print 3Y; every calc buys 5Y** (LIC-CAM-5Y-CAP, MLT4-5Y, MLT2-5Y, LIC-AC-5Y-CAP). Plot can now do this. Job-side: `plot schedule licenses "Maria Varisco" 5` (tested on Welcome Center: the BOM switched to 5Y lines). Medium.
2. **PoE injectors.** calc-ac-gym-music buys ACC-POE-60WHS-NA x2 for the AC12s, and the camera calcs buy 6 x 90W. Plot buys 5 x 90W and no 60WHS. Job-side: `plot gear add "Maria Varisco" "IDF 1" POE60HS` (gym AC12) and `plot gear add "Maria Varisco" MDF POE60HS` (music room AC12). Low to medium.
3. **Cover is still thin:** one address (233 Woodside) and no date or revision row (A01 text). The job spans 231/233/243/381 Woodside (gap 11). Job-side: `plot front set "Maria Varisco" --addresses "231 Woodside Ave.; 233 Woodside Ave.; 243 Woodside Ave.; 381 Woodside Ave."` and `plot front revision "Maria Varisco" --description "Design" --date 08/22/26`. Low.
4. **B03 (381 Woodside aerial):** the Notes block prints on a white mask over the top-right of the aerial, covering a roof. B01 is fixed (notes now sit on blank paper above the aerial), but B03's aerial fills the height. Plot code: floor plan (notes keep-clear on picture plans). Low.
5. **Q1 (CB63-E) buys a Ditek DTK-MRJPOES surge protector** (BOM Parts; Camera Schedule C-1-17). No calc buys one; the calc buys ACC-MNT-SJBOX-1 instead. Job-side: take the Ditek off Q1 (`plot typical terminal "Maria Varisco" Q1 --edit '{"op":"replacePart",...}'`) or re-take library Q4. Low.

Not counted (design calls / honest): CJBOX 6 vs the calcs' 9. The calcs put a CJBOX on each CM42; Verkada's matrix says MJBOX, and library N22 exists if wanted. XLARM 5 vs 6. 2 door contacts with part "TBD" (Isaiah's door rule). Issue warnings "B04 NTS" and "4 cables no length": honest. B04 is the owner's evacuation plan with no scale, and Plot refuses a typed Length (`schedule set ... Length` → "Plot's own value"). The original had no cable schedule at all.

BETTER: four plan sheets with aimed camera views and old survey tags kept; three risers; three closet wall layouts; cable schedule; BOM with licenses; door details; camera schedule with lens/DORI; camera details O01-O03; access point schedule.

Gap log retest:
- 1 FIXED (R1 corner + large arm, N3 CD53-E soffit CJBOX in the job; the library has Q5/N19/N21).
- 2 FIXED: dropping a CD43 into the job brought library N1 in as **N5**, no clash.
- 3 FIXED.
- 4 PARTLY (item 2).
- 5 now job-side (item 1).
- 6: separate per-site risers, no backbone. Acceptable, but C01 draws the door-side AC12 (ACP-1-02) inside the MDF box (cosmetic, risers).
- 9 FIXED: all three R1 mount parts print on N01.
- 11 job-side (item 3).
- 12 FIXED on B01, new on B03 (item 4).

---

## Cape May (PD, Public Works, Community Center, Welcome Center)
**Cape May PD: BETTER 9 / MATCH 6 / SHORT 9.** The plans and placement are excellent. But the BOM and details would order the wrong readers and leave out the door hardware EDC sells, so the PD set **is not ready to send** until items 1 and 2 are fixed.
**Satellites (PW, CC, WC) together: BETTER 4 / MATCH 4 / SHORT 4.** Camera counts match. Mounts, the license term and the solar kit now have library Typicals the jobs don't use yet.

PD matches: cameras CM42 11, CD53 2, CB62-E 2, CF83-E 1, CY53-E 2, CH53-E 3 (survey slide 2 / police-cameras calc). AC12 23. Door licenses 23. BP52 2, BK22 1. EV3 x2. 8 UPS (calc: 7 + 1). Gap 13's BOM half is FIXED: both JL686B switches, the UPS, patch panels and cable managers are now on the BOM.

PD SHORT:
1. **The 12 AD64 keypad readers vanish.** Survey slide 2 ("Keypad Reader Qty 12") and access-control calc AD64-HW x12. The job has Model AD64 typed on 12 CR devices (CR-1-01/03/05/06/08/09/11/14/15/16, CR-2-01, CR-1-04). The BOM buys "Card Reader Verkada AD34" x23, and "AD64" appears nowhere in the 27-page PDF. Plot code: schedules/BOM. A door's typed reader Model is ignored, unlike cameras (Davion gap 27); the same is true for typed BR33/WH52 below. Workaround: a job copy of A1/B1 with the reader replaced by AD64 (`typical new --from-library A1`, then `typical terminal ... replacePart`), and `device set --typical` on the 12. **High.**
2. **Door hardware contradicts itself.** B01 note 7 says "Locks, exit devices and door hardware by EDC per the access control calculator", but L01 and the BOM print the strikes "(by others)", the maglock as "Securitron M62 (by others)", the REX as Bosch DS160, and the push button and door contact as TBD. The calc buys HES 1500-603 x16, Schlage M20P x5, SCAN2B x5, 623 push-to-exit x5, 1490/1590 exit devices x5, GRI 4460A x25 and Altronix AL600ULAC x2. Plot has no AL600 and no exit device. Job-side: set the parts on A1/B1 (`plot typical terminal "Cape May PD" A1 --edit '{"op":"replacePart",...}'`, or `plot device set ... --lockModel "HES 1500-603"`), then `plot gear add "Cape May PD" MDF AL600` (x2). **High** (scope and price).
3. **Wireless duress BR33 x6 and WH52 x6 have no Typical.** The BOM shows "PB Buttons, no Typical yet" and "WH Intrusion IP, no Typical yet", with no part rows, so neither BR33-HW nor WH52-HW is bought. All 6 issue warnings ("No mounting height / back box / voltage / cable / label / panel termination: PB-1-01 ... and 7 more") are this. Gap 8 was fixed in code, but the job was never moved. Job-side: `plot device set "Cape May PD" PB-1-01 PB-1-02 PB-1-03 PB-1-04 PB-1-05 PB-1-06 --typical I8` and `plot device set "Cape May PD" WH-1-01 WH-1-02 WH-1-03 WH-1-04 WH-1-05 WH-1-06 --typical I7`. Medium.
4. **Licenses 3Y; both calcs buy 5Y.** Job-side: `plot schedule licenses "Cape May PD" 5`. Medium.
5. **PoE injectors are double counted:** Head End INJ-1..3 (gear, for the CH53-Es), plus Other Items 23 (AC12) + 6 (cameras), = 32. The calcs total 29 (23 + 6). Job-side: `plot bom set "Cape May PD" --id bi2 --qty 3`. Low to medium.
6. **Two readers without locks are on the strike Typical:** elevator CR-1-04 and future pedestal CR-1-18. The BOM buys 18 strikes; the calc buys 16. Job-side: `plot device set "Cape May PD" CR-1-04 CR-1-18 --typical A13` (gap 9). If Isaiah wants the pedestal off this phase: `plot device status "Cape May PD" CR-1-18 future` (gap 10; this also drops its cable, though the note says "run cable now"). Low to medium.
7. **Camera Typicals lag the library.** The CH53-Es have no corner mount (calc CORNER x3); job-side: `plot device set "Cape May PD" C-1-01 C-1-04 C-1-18 --typical R13`. The Q1 detail key reads CB53-E for the CB62-Es; job-side: `plot device set "Cape May PD" C-1-05 C-1-17 --typical Q5`. Q1 also buys 2 Ditek DTK-MRJPOES the calc doesn't. CM41-E x2 are not in at all (calc; survey never places them, finding F5). Job-side, to get them on the BOM: `plot device add "Cape May PD" --block "Verkada CM41-E" --typical N23` x2, unplaced. Low.
8. **Alarm license per panel, not per site.** The BOM buys LIC-BX-MA-3Y-CAP x2 (one per BP52). The calc buys 1 ("License for 1 Site"). I1 also adds ACC-CEL-LTE-2, LIC-BX-CEL and ACC-VBX-200WH x2, which the calc doesn't buy (design call). Plot code: library/parts (license rule). Low to medium.
9. **C01 riser still prints "SW (by others)"** while G02 and the BOM buy 2 x JL686B by EDC (gap 13, riser half). Plot code: risers. Low.

Not counted: UPS part SMT1500C/SMT1500RM2U vs the calc's LENSUPS1500a + shelf, and 3 Panduit patch panels vs 2 SEMUP6F1. Fix those with `gear set --model` if Isaiah wants the calc's parts. Switches are 48-port vs the calc's 24-port (finding F4, Plot sized it right). Issue warning "25 Devices are Unplaced (ACP-1-01...)": the 23 AC12s and 2 BP52s are head-end gear in the MDF, which is expected. It's noise, not a gap. Wired LENS LD1/LD2 duress (5+5) were not built: source conflict F2.

Satellite SHORT:
1. **Licenses 3Y; all three camera calcs buy 5Y.** Job-side: `plot schedule licenses "Cape May Community Center" 5`, the same for "Cape May Welcome Center". (Public Works already types LIC-CAM-5Y-CAP as an Other Item.) Medium.
2. **CD63-Es print the CD43-E L-bracket detail** (the BOM Devices row reads "N1 Verkada CD43-E Outdoor Dome – L-Bracket | CD63-E"), and the CH53-E has no corner mount (calcs CORNER x1 each). Job-side, tested on the WC copy (the BOM then matched the calc's cameras, LBRAC, CORNER/XLARM/HPEND and 5Y licenses): `plot device set "Cape May Welcome Center" C-1-01 C-1-02 C-1-03 C-1-04 --typical N18`, `... C-1-05 --typical R13`. Community Center: the same for its 4 CD63-E and 1 CH53-E. Low to medium.
3. **Injector double count** (gear INJ-1 + Other Item bi1 = 2 vs the calc's 1, in both CC and WC). Job-side: `plot bom remove "Cape May Community Center" --id bi1` and `plot bom remove "Cape May Welcome Center" --id bi1`. Low.
4. **Public Works:** the CR63-E is still on a bare job Block ("Cameras, no Typical yet"), and the 5-page set has no camera detail. Job-side: `plot device set "Cape May Public Works" C-1-01 --typical Q9` (tested: adds O01 and buys the camera, pole, solar panel, mount, 430 Wh battery and power tap). Then `plot bom remove` the 6 typed kit items bi1-bi6. **Plot bug:** with Q9 (and with a fresh device of the library CR63-E Block), the BOM has **no camera license line**. Keep the typed LIC-CAM-5Y-CAP item until that's fixed (library/parts). Medium.

Not counted: CC/WC calcs buy SJBOX/CJBOX. Plot prints "Junction Box (See Note 2) TBD" x5 (same count, no part number). CM42 mounts are a design call (N22 MJBOX). UPS and patch panel part numbers. "N Devices are Unplaced": honest, since ClickUp had no plans for these sites.

BETTER (PD): three floor plans with every survey mark placed and named; three riser pages (gap 15 FIXED); MDF wall layout with all 23 AC12s and rack elevation with UPS load; cable schedule with lengths; patching; access point schedule; door and camera details; intrusion zone schedule and alarm details; switch port sizing (53 runs, finding F4).
BETTER (satellites): each has a wall layout, cable schedule, patching, BOM, camera schedule and details. ClickUp had only a calculator for each.

Gap log retest (04-cape-may):
- 2, 3, 4, 5, 6, 9, 10, 11 and 12 are now fixable from the job side (library/CLI exist; commands above).
- 7: N22 exists (MJBOX, not the calc's CJBOX).
- 8: FIXED in code, but the job was not moved (PD item 3).
- 13: BOM FIXED, riser still OPEN.
- 14: OPEN.
- 15: FIXED.
- 16: separate jobs (fine).
- 17: FIXED (the PW BOM has no TBD cable row, and the set has no cable or patching pages).
- 18/19: notes.

---

## Cross-job Plot code items (for the hub)
1. **High:** a door's typed reader Model (AD64), and typed models on Blocks with no Typical (BR33, WH52), never reach the BOM or schedules (Cape May PD).
2. **Medium:** the CR63-E Q9 solar Typical buys no camera license (Public Works).
3. **Low to medium:** LIC-BX-MA is bought per BP52, but Verkada sells it per site (Cape May PD).
4. **Low to medium:** a typed box over AL600 keeps the AL600's BT126 batteries on the BOM (River Edge PS-1).
5. **Low:** an Existing ACP prints a "-- | --" bubble (River Edge).
6. **Low:** notes over a full-height aerial (Varisco B03).
7. **Low:** the riser prints switches "by others" when the wall layout says EDC (Cape May PD).
8. **Low:** the riser draws a door-side AC12 inside the closet box (Varisco C01).
9. **Low:** no 34x22 paper (EDC's Visio size).
10. **Low:** the default company phone is 201-457-3311, but EDC's sets print 888-902-4091 (Davion, Varisco, Cape May).
