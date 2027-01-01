# Audit group D (Nov 9): Fort Lee BOE, St Leos, Mountainside, Calvary Old Bridge, Watchung Hills

Build: PR #33 head aa7e707a, audit copies. Evidence: `audit.pdf` per job (page numbers below), BOM/cable/schedule exports, `device list`, originals under `clickup-rebuilds/NN-*/originals/`. My test edits on the audit copies were undone afterwards.

Overall: **4 of 5 sets are ready to send once the small job-side fixes below are done.** Mountainside is the exception: its issued set has no Beechwood riser and prints a blank page (job-side fix, 4 commands). Across all five, Plot prints far more than the originals did (the originals were 1 to 3 marked-up pages plus calculators). The repeat Plot-side gaps are these:
- Plot buys new fiber enclosures, patch panels and cable managers for existing closets and paging-only closets.
- An existing backbone can't be taken off the BOM.
- Plot has no camera storage/bandwidth table.
- On the paging riser, the amps are drawn outside their closets.

---

## Fort Lee BOE (15-fort-lee): BETTER 5 / MATCH 2 / SHORT 3
Verdict: the set can go out. The original is 2 marked-up scans with a 3-row legend. Plot matches its scope exactly and adds a full engineered set. Only three cosmetic wording slips are left.

Scope: original p1 = 1 CSD2X2VRU + 1 SPT15A, p2 = 4 CSD2X2VRU + NODE PA. Plot has SPK-1-01 and SPK-1-02 on B01, and SPK-2-01..04 plus PA-2-01 on B02. MATCH.

SHORT
1. Stale Typical name: the G01 Key (audit.pdf p8) and the gear description read "Bogen Nyquist Paging Head End (Type V17)", but the job's head end is V2. Plot code (library/wall layouts: gear default text). Low.
2. The V01 detail (p14) still labels the horn "HRN-xx-yy", while its cable is now SPK-01-02 (G02). The label rule disagrees with the schedule. Plot code (typicals/details). Low.
3. The riser (p6) draws a PP in the MDF, but nothing buys one: the BOM has no patch panel and G01 shows only the head-end cabinet. It also shows "(5) U1" into PA-2-01, while G01 says "(6) U1". Plot code (risers). Low.

Issue warnings
- "Not landed: PA-02-01": a real open item (the school IT port is unknown). Job-side when the port is known: `plot device set "Fort Lee BOE" PA-2-01 --switch "<switch>" --switchPort <n>`.
- "HRN-01-02 is now SPK-01-02 ... put a new label on": the tag rule changed after Rev 0 (gap 7 fixed in code). Nothing is installed yet, so it is informational. Record the next revision when reissuing.

Fixed on this build (gap log): 4 (the cable schedule now reads "Zone 1 Speakers (Types V1 and V3)"), 5 (no rack, switch or UPS for the paging closet), 6 (legend now reads "Horn, exterior (SPT15A)" and "Paging head end (Nyquist)"), 7, 8 (speakers loop: "Estimate: 70 V loop from SPK-1-01"), 10 (K01 now NQ-SYSCTRL / System Controller).

BETTER: drawn set of 16 pages vs 2 scans; parts BOM with UPS, ATA, cabinet and C4000-B1 sized to 2 zones; zone and amp load schedules; a new CSD2X2VRU Typical V3; cable schedule with the 70 V loop.

---

## St Leos (16-st-leos-lincroft): BETTER 5 / MATCH 2 / SHORT 7
Verdict: the drawings are complete and match the 3-page layout and the 4 calculators door for door. The BOM double-buys the desk stations and adds licenses and fiber the calculators don't have. Fix the BOM before sending.

Scope MATCH (layout.pdf p1-3 vs device list):
- ECLC: 2 IC + 2 CR, 1 ACP, 1 DS.
- Parish: 2 IC + 5 CR, 2 ACP, 3 DS.
- School: 2 CR, 2 ACP.

Parts MATCH the calculators: AD34 9, TD33 4, AC12 3, AC42 2, ACC-BAT-4AH 2, 6400-32D 5, HES 9400 3, ND96 1, M420P 1, 623-RD-EX 1, Adams Rite 4500 1, LIC-TD 4.

SHORT
1. **Desk stations bought twice.** The BOM Devices row "DS Desk stations: Apple ACCX-TBL-3 x4" plus parts ACCX-TBL-STD-1 x4 and LIC-TX x4 now come from Plot itself. The old loose Other Items are still there too: ACCX-TBL-2 x4, stand x4, LIC-TX x4. Result: 8 iPads, 8 stands and 8 TX licenses vs the calculator's 4 of each. Job-side: `plot bom remove "St Leos" --id bi1`, then `--id bi2`, then `--id bi3`. I tested it: the BOM then shows 4 of each. Medium-high, about $4.5k over.
2. LIC-AC-3Y-CAP prints 13 (one per door, intercom doors included) vs the calculator's 9. The gap log recorded 9 at build time, so this changed. If the Verkada TD33 license covers its door, this is a Plot library/BOM rule bug; otherwise update the calculator. Medium. Confirm with Verkada.
3. The existing inter-building fiber (gap 3) is still on the BOM: "N1 Fiber ... 2 runs". `plot cable edit "St Leos" N1 --existing yes` does not take it off (tested and undone). Plot also buys 3 new FE-1 fiber enclosures, 3 patch panels and 3 NM2 for existing closets where the network is by others. Plot code (schedules/BOM, wall layouts). Workaround: `plot gear hide "St Leos" "<closet>" FE-1` per closet. Medium.
4. Issue: "Typical B1 key 3 lists Schlage M420P, but its wiring drawing still draws Securitron M62", and the same for SCAN II vs DS160. Job-side: in the desk, use "Use a library part" on B1 for schlage-m420p and schlage-scan-ii. The CLI equivalent is `plot typical terminal "St Leos" B1 --edit '{"op":"replacePart","part":"<drawn M62 id>","with":"schlage-m420p"}'` (I did not run it, so the field names are unconfirmed). Low.
5. Issue nags 6 warnings for DS-1-01..04 (no height, back box, voltage, cable, label or termination). These are Wi-Fi iPads on stands. Plot code (Issue rules for desk stations). Low.
6. One cable tag on three cables: CR-D-01-02 is used for the L1 reader, D1 and E1 (G05 / cable export rows 15, 19, 20). Plot code (schedules). Low.
7. The B01 site plan (p4) is a bare aerial with 3 notes. It doesn't name the buildings or point to their sheets, and it doesn't show the backbone route. Plot code (floor plan: no site key/callouts; no CLI to place a text label). Low. Also still open: gap 13, the lower level prints as "P1" (tags CR-P1-01).

Issue warnings: the DS and B1 warnings are covered in items 4 and 5 above.

Fixed on this build (gap log): 1 (a door's cables go "to the controller at the door"), 7 (K01 shows TD33), 9 (B1 D1/E1 rows now read "Junction Box").

BETTER: 31 pages vs 3; adds 2 AL600 lock supplies the calculators forgot; 13 door contacts vs the calculator's 11; panel layouts H02-H05 and door details L01-L04; risers per building.

---

## Mountainside Schools (17-mountainside): BETTER 4 / MATCH 2 / SHORT 4
Verdict: the device scope, zones and BOM logic are right. **Don't send the set as issued:** it has no Beechwood riser, a mistitled riser and a blank page. All of it is fixable on the job side.

Scope MATCH (diagram.pdf legend vs device list):
- Beechwood: 17 single + 11 double doors, 5 + 7 motion, 3 keypads, 8 BE32, 2 sirens.
- Deerfield: 31 + 13 doors (the legend says 14, the map shows 13), 6 + 8 motion, 4 keypads, 14 BE32, 2 sirens.
- The calculators' 11 Beechwood "PIMs" = 8 BE32 + 3 keypads.

SHORT
1. **Risers wrong in the issued set (high).**
   - C01 "Security Systems Riser, Beechwood School" holds the Beechwood riser (BP-1-01, BE-1-01..08; checked with a draft print) but is out of the set.
   - C02 is titled "Alarm Riser, Beechwood" but draws Deerfield's BP-1-02 and BE-1-09..22, with site "Deerfield School" (p6).
   - C03 "Alarm Riser, Deerfield" is a *plan* Sheet and prints blank (p7; Issue warns).
   - The Nov 3 issued PDF has the same fault.
   - Both B01 and B02 note 3 say "See C02".

   Job-side fix:
   - `plot sheet set "Mountainside Schools" C01 --in-set on`
   - `plot sheet title "Mountainside Schools" C01 --field drawingTitle --value "Alarm Riser, Beechwood"`
   - `plot sheet title "Mountainside Schools" C02 --field drawingTitle --value "Alarm Riser, Deerfield"`
   - `plot sheet delete "Mountainside Schools" C03`
   - `plot sheet notes "Mountainside Schools" B01 --edit 3 --text "See C01 for closets, backbones and head-end equipment."`

   Plot side (low): Issue warned about the blank C03 but not that a riser holding 54 Devices is out of the set.
2. Double doors still use I6, so the BOM buys 72 GRI 4460A for 48 single + 24 double doors (needs 96). Job-side (tested, BOM goes to 96, then undone): `plot device set "Mountainside Schools" DPC-1-18 DPC-1-19 DPC-1-20 DPC-1-21 DPC-1-22 DPC-1-23 DPC-1-24 DPC-1-25 DPC-1-26 DPC-1-27 DPC-1-28 DPC-1-60 DPC-1-61 DPC-1-62 DPC-1-63 DPC-1-64 DPC-1-65 DPC-1-66 DPC-1-67 DPC-1-68 DPC-1-69 DPC-1-70 DPC-1-71 DPC-1-72 --typical I9`. Medium.
3. The 15 "motion sensor with video" units are bought as BR11 (BOM: BR11 x26). The model is still unknown (gap 5). Job data from the Verkada quote. Medium.
4. The BOM buys 2 new Leviton FE-1 fiber enclosures (one per MDF), though the two schools have no backbone. Plot code (wall layouts/head end; same as St Leos and Watchung). Job-side: `plot gear hide "Mountainside Schools" "MDF, Beechwood School" FE-1`, and the same for the Deerfield MDF. Low.

Gap log: 15 is now fixed (`plot bom add` is on the branch). 12 is moot (C01 now holds the Beechwood riser).

BETTER: the original had a map plus labor-only calculators. Plot adds per-panel zone schedules (S01-S03), RS-485 chains, the BOM with licenses, wall layouts and a cable schedule. The plans are clean: bubbles readable at 60 dpi on B02 and Notes clear of the plan.

---

## Calvary Old Bridge (18-calvary-old-bridge): BETTER 4 / MATCH 1 / SHORT 7
Verdict: the camera parts match the i-PRO calculator, and existing gear is now handled right. Compared with the Visio, the set lacks view cones, the storage/bandwidth table, and the retrofit strikes on the existing doors AC-3 and AC-4.

Scope MATCH:
- 11 new cameras, 9 existing.
- 3 new + 4 existing doors, 2 existing door-ajar contacts.
- 2 lockdown buttons, 3 strobes (oldTags kept).

Parts: WV-S8543 x4 with QCN500 / QWL501 / QSR503 x4 each, and NVR-SFL-1-20TB-V8 x1, all equal the calculator. The calculator's 5 WV-S22500 = Plot's 4 + the fisheye.

SHORT
1. No camera view cones. The Visio prints the field-of-view wedges; Plot's B01/B02 show bubbles only (all headings 0, cones hidden: `device view C-1-10` gives headingDeg 0, conesShown false). Job-side: `plot device view "Calvary Old Bridge" <cam> --heading <deg>` for the 11 new cameras, then `plot sheet layer "Calvary Old Bridge" B01 "<view cones layer>" --show` (and B02). Medium.
2. No storage/bandwidth table. The Visio prints one: 23 cameras, 140.6 Mbps, 41.38 TB. Plot has no retention/bitrate calculation anywhere in src. Plot code (schedules/BOM). Medium-low.
3. The Visio marks AC-3 "NEW Retrofit RIM Strike" and AC-4 "NEW Retrofit Surface RIM Strike". Plot has CR-1-06 and CR-1-07 as plain existing doors, so no strike is in scope or on the BOM. Job-side: `plot bom add "Calvary Old Bridge" --item "AC-3" --description "Retrofit rim strike, model after site visit" --qty 1`, and the same for AC-4 (surface rim strike), plus a plan note. Medium.
4. The new A1 doors print TBD / TBD maker and part for the card reader, door contact and REX (BOM Parts rows 1-3). Job-side: `plot typical edit "Calvary Old Bridge" A1 --patch '<rows with maker/part>'` once the reader is chosen. Medium.
5. The P1 fisheye reads "Recessed Ceiling, Exterior" for an interior camera, and the WV-S4556L is not the 12MP the Visio asks for (gap 12). Plot code (library). Low-medium.
6. The cover has words only; the original shows the "Areal View" key image. `front cover-picture` now exists. Job-side: `plot front cover-picture "Calvary Old Bridge" --file <aerial png>`. Low.
7. Issue: "DC-1-01, DC-1-02 have no cable". Both are existing door contacts. Plot code (Issue should skip existing; gap 8). Low.

The two LENS notes in Issue are correct design notes.

Fixed on this build (gap log): 2, 4, 5, 6 (no FE-1), 10 (`device block`), 11 (no H sheet for the existing ACP; G sheets print "Existing"), 13.

BETTER: one Visio page became 22 pages; existing panel, cameras and doors print as Existing; the BOM has i-PRO mounts and surge protection; Plot's counts caught the Visio's run-count and stray-label errors (gap 14).

---

## Watchung Hills (19-watchung): BETTER 5 / MATCH 2 / SHORT 7
Verdict: a 41-page set from a survey picture: zones, amps and loads are all computed. The plans lose the school's zone colors, the riser misdraws the distributed amps, and the BOM buys network gear for 10 existing IDFs.

Scope: 434 + 13 existing and 37 + 3 new speakers and horns, 10 amps and 1 head end match the gap log's survey read. I can't recount the 487 baked-in pins (see gap 16). The zone-to-amp pairing matches the map's "amp" notes. MATCH.

SHORT
1. The zone colors don't print. `sheet display all` gives tone faded on B01-B09, and the underlay PDFs were pre-faded, so every plan is gray (p4-p12). The colored PA map is the whole point of this job. Job-side: re-place the unfaded map (`plot sheet plan "Watchung Hills" B0x --file <colored floor pdf> ...`), then `plot sheet display "Watchung Hills" all --tone color --opacity 50`. Medium.
2. Riser C01 (p13):
   - The amps are drawn outside their closet boxes as field devices with an "A1,U1" lead.
   - There are no per-zone lines and no watts.
   - The AMP-1-02 box runs over the sheet border into the title block.
   Plot code (risers; gap 4). Medium.
3. The BOM buys 10 Leviton FE-1, 10 patch panels and 10 NM2 cable managers for existing IDFs on a paging-only head-end swap. Plot code (wall layouts/head end). Job-side: `plot gear hide "Watchung Hills" "IDF 2" FE-1`, repeated per IDF and per box. Medium.
4. The head-end UPS prints TBD / TBD (BOM Parts row 1). The Amplifier Schedule (p38) says "Wall cabinet UPS" for PA-1-01. Job-side: `plot gear set` / `typical edit V3 --patch` with SMT1500C (as on Fort Lee). Low-medium.
5. Legend (p2): the SPT15A reads "Horn, interior". The abbreviations list C Camera and D Access Control Door, and Cable Types lists U3 Alert Contact Pair. Fort Lee prints "Horn, exterior", so the wording is settable per job, but setting `--surface Wall` did not change it (tested and undone). Plot code (cover/front). Low.
6. The Zone Schedule's "Longest Run (ft)" is blank on all 13 zones, so the Max Allowed check is idle (gap 9). Low.
7. All 487 speaker Locations are blank (no OCR; gap 17). The second-floor sheets B08/B09 use a small part of the page. Low.

Issue warnings: 6 times "AMP-0x-yy is now ... put a new label on". The amp cable tags were renumbered after Rev 0, which is what fixed gap 6 (tags are now unique). Informational: no install has happened yet, so reissue with the next revision.

Fixed on this build (gap log):
- 1: bubbles now carry the zone, e.g. "ZN3".
- 2: K01 has a Zone column.
- 3 and the floor-walk bug: Notes and key plan no longer overlap on B01-B09.
- 5: each amp lands on its own IDF switch.
- 6: unique amp tags.
- 10 (part): C4000-B3 sized to 13 zones; amp Power reads 120 VAC.

BETTER: a survey photo became zones, amps and load schedules (all channels at 58% or less); 9 area plans with key plans; 11 wall layouts; the BOM keeps existing devices off.
