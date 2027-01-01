# Davion (ClickUp 86ahqdwbm): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Davion. Build scripts: ../01-davion/work/.
Status key: OPEN, FIXED (branch/PR), WORKAROUND.

1. FIXED (PR #114: Verkada alarm Blocks, Typicals I1-I6, Intrusion Zone Schedule) (big) No Verkada intrusion alarm line. Davion has BP52 panel, 3 BE32 expanders, 2 BK22 keypads, 5 BR11 motions, 5 BZ32 siren strobes, 28 wired DPIs (GRI-4460A), cellular communicator, battery, fire panel tie-in. Plot has no alarm Blocks and only a Honeywell VISTA-21iP typical (M6). Hub thread builds it.
2. FIXED (PR #114: XC plan crop, sheet plan --crop) No way to crop an architect's PDF page to just the plan. Place Floor Plan puts the whole sheet (title block, key plan, code notes) under the viewport. Workaround: crop the PDF outside Plot (PyMuPDF set_cropbox, redact code-analysis boxes). AutoCAD has XCLIP / PDFCLIP; Bluebeam has Crop.
3. OPEN Rotated architect PDFs (/Rotate 270) need care when cropping outside Plot; Plot reads them fine as is.
4. FIXED (Nov 3: CD43-E is its own Block; legend reads "Fixed camera, exterior (CD43-E)") Legend calls Verkada CD43(-E) "Fixed camera, interior": interior/exterior comes from the Typical's words, not from where the camera is. CD43-E on an exterior wall reads as interior.
5. FIXED (PR #114: exterior mount Typicals N16/R7/R8/R9; Davion uses N3 L-bracket and R2 wall arm) Camera mount variants missing from the EDC library: CD43-E on a wall L-bracket (ACC-MNT-LBRAC-1), CY53-E on its junction box mount (ACC-MNT-YJBOX-1) or corner mount, CH53-E on a large arm with pendant cap (ACC-MNT-XLARM-1 + HPEND). Library has only pendant/ceiling versions for these models.
6. FIXED (Nov 3 rebuild: cover carries client, site address, systems, date and revision; sheet index on A03) Cover page is bare: name, systems, EDC address. No site address, client, scope summary, key plan, contacts, or sheet index. EDC Visio had address + "Physical Security Objectives 2026" + rev date.
7. FIXED (PR #33 branch, v220: DS desk station Block (iPad ACCX-TBL-3 on its stand, Wi-Fi, no cable), VS viewing station Block (VX52 + 16:9 monitor, one CAT6), UPSW gear: APC SMT1500C on a wall shelf, `gear add <job> <closet> UPSW`; gateway done in gap 12) No Block for an iPad answer station / desk station, VX52 viewing station + monitor, Ubiquiti gateway (UXG-LITE), or a UPS on a shelf (these are in the Verkada calculator BOM).
8. FIXED (PR #33 branch, Nov 2: Issue lists 'both name door X but sit N ft apart' with Show me) Two doors into one room both named "Label Room 104" merge into one point: give each a distinct door name. (Plot treats one door name as one door; that is right, but nothing warns when two readers land on one name.)
9. FIXED (PR #33 branch, Nov 2: notes print on a white mask the column wide over any plan or photo, the desk shows it, Issue names Devices under the Notes) Plan placed edge to edge runs under the sheet's General Notes block (top right). Notes print over plan lines.
10. NOTE Dense areas: tag bubbles overlap each other and the symbols (B01 west offices). No auto-arrange of tags.
11. NOTE A01 cover scale/paper: new jobs default to 11x17; EDC's Visio was 34x22.
12. FIXED (PR #33 branch, v218: SW48U USW-Pro-48-PoE in the catalog, data-sheet 5.5 A; a typed part takes its description as its label and reads "Per maker" until --amps; GW gateway kind with UXG-Lite, added as GW-1) Wall layout gear: `gear add` takes only catalog ids (AL600, BP52, SW48 ...); a 3rd Ubiquiti switch or a UniFi gateway must be added as a catalog box then retyped. No gateway/router/firewall kind at all. A typed part keeps the old box's amps (a UXG-Lite typed over SW24M shows 3.40 A) and its kind label ("PoE Switch, 24P").
13. FIXED (PR #33 branch, Nov 2) `gear set --by/--description` on a typed part refuses unless --model is repeated ("Give --model with the part number you typed").
14. FIXED (PR #33 branch, v219: a run to a closet on another floor adds 14 ft a floor at its riser; Issue says to draw the home run on B02 to where the riser goes down) Cable lengths: devices on the mezzanine (B02, floor 2) homed to the IDF on floor 1 get no length and no pathway estimate in the Cable Schedule (floor-1 devices get "Estimate: no route drawn").
15. MOSTLY FIXED (Nov 3: Surface reads Wall for wall mounts; Location still blank, see gap 19) Camera Schedule: Location blank unless typed; Plot can't read room names off an architect PDF drawn with SHX text (strokes). Camera Type words inconsistent (CY53-E prints its typical subtitle). Surface says Ceiling for wall-arm mounts. (Camera items sent to the camera-mount worker.)
16. FIXED (PR #33 branch, Nov 2: device bubbles keep off every Text box and Callout, closet tags included) Closet tag on the plan ("IDF (Electric Room 144)") is a large box with no leader; it covers nearby device bubbles.
17. NOTE ACP-1-01 bubble on B01 reads "See G02" (the wall layout page) - correct, but reads odd next to the panel's own H02 detail.

## Update (Nov 2, 21:40)
- Gap (typed part amps / retype to change words): FIXED on claude/clickup-rebuilds (edbc3e3). `gear set <job> IDF SW-1 --amps 5.5` now works on a typed box; desk form has an Amps field.
- Gap (custom status cut to 18 letters silently): FIXED, refused with a plain message.
- New gap 18 FIXED (PR #33 branch, v217: closet card and gear list warn when the rack load passes the UPS output, APC VA ratings): IDF rack load (3 x USW-PRO-48-POE at 5.5 A = 16.5 A) sits on an SMT1500RM2U UPS. Plot sums it as "Total on the UPS" but never warns that the load passes the UPS's output rating. Worth a warning on G02 / gear list.

## Update (Nov 2, ~23:00)
- Gap 1 (Verkada intrusion): FIXED. Alarm Blocks (BP, BE, KP, MS, SS, DPC, WH), Typicals I1-I6, Intrusion Zone Schedule (S01). Davion now has 41 alarm devices placed from the Visio: 25 DPCs (Visio IDS-n), MSEN-1..5, P-1/P-2 keypads, BE-1..3, ST-1..5, BP52-1. Zones auto-assign; all pass `plot check`.
- Visio shows 25 IDS contacts; BOM says 28 DPIs. The other 3 are door contacts at access-controlled doors (IDS-AC-n), drawn inside the door Typical, not separate points. Fine.
- New gap 19: Davion's plans (permit-p4, A-004) have no text (outlined), so Plot can't read room names and every Location cell is blank. Plot has no OCR. Either OCR or type locations.
- New gap 20 (FIXED f24b532): `page render` / `job issue` on the command line never filled blank Locations from the plan (the desk's Issue did), and `page render` skipped placing notes in a blank corner (notes printed over device tags on B01).
- New gap 21 FIXED (PR #33 branch, v219: an Old tag field on each Device, in the selection panel, schedules, Find and `device set --oldTag`): importing an old tag into a Device's description (IPC-1-1, IDS-11) makes it print as the Device Type in the Intrusion Zone Schedule. Plot has no "old tag / design ref" field to keep the original drawing's tag. Cleared the alarm descriptions; cameras still carry IPC-n-n.
- New gap 22 FIXED (PR #33 branch, v217, with gap 16: bubbles keep off Text boxes, closet tags and the General Notes): on B01, device tag bubbles cover the closet's room label ("IDF (Electric Room 144)"). Tag placement should avoid closet labels.
- New gap 18 (see above): no warning when rack load passes the UPS rating.
- New gap 23 FIXED (PR #129, claude/clickup-rebuilds-2): a note reference to nothing ({sheet:schedule:intrusion}) prints "the drawing"; the page key needs ":1" ({sheet:schedule:intrusion:1}). Accept a schedule key without the page number, and say so on --add when a reference finds nothing.
- Done on Davion: Rev A 06/13/26 recorded; four SOW notes on B01 (locks by others, new CAT6 in EMT, CH53-E needs 802.3bt, alarm EOL at device + see S01).
- New gap 24 FIXED (PR #33 branch, v218: Rotate plan 90° on the plan menu, Floor plan panel and plot sheet rotate-plan; the panel hints when a turn fits 1.4x+ larger; device set --at) B02 mezzanine is a tall narrow strip (1045 x 295 pt). On the landscape 11x17 sheet, north up, Plot placed it as a thin column filling ~10% of the sheet. Plot has no way to turn a placed plan 90° (no `sheet plan --rotate`, no desk Rotate plan), and does not suggest it when turning would fit a strip at twice the scale. FIXED IN THE JOB by turning the PDF itself (mezzanine-A-004-B-turned.pdf), north arrow at 90°, devices moved with it; it now prints at the drawing's own 1/16" and spans the sheet. Plot should add Rotate plan 90° (and pick the turn that fits best on placing).
- Also missing: `plot device set` takes no --at; moving a placed Device from the command line needs a raw `act` moveDevices action.

## Schedules vs the original Excels (Nov 3, schedules thread)
Originals: ../01-davion/originals/ac-calc.xlsx, alarms.xlsx, verkada-calc.xlsm. They are EDC sales calculators: LaborCalc sheets plus a "Hardware+ BOM" (Brand | Part Number | Description | Quantity | MSRP | Discount Price | Subtotal | Cost | EDC EXT | SOW), section rows (Access Control Hardware, Alarms Hardware, labor), totals (Hardware & License Total, AC Labor Total, System Total, Per Door Cost, Yearly Maintenance 8%), money in accounting $ format, Excel Tables with row formulas. The Verkada calc adds Labor Calculator, Parts Calculator (Contract Price, Ext Price, EDC Cost, Margin), Bill of Materials (Qty, Part #, Description, Price, Ext. Price) and Site/Customer header rows.
Plot's BOM: Item | Description | Manufacturer | Part Number | Qty | Where, groups Devices / Parts / Head End / Cables, a Devices total (103).

- 25. FIXED (PR #122, claude/davion-excel) Export wrote part numbers as numbers (Belden 24130091000, 725936...): a long one shows 2.41E+10 in Excel and a leading zero is lost. Part Number, Model, EDC Part and Tag columns now go out as text, with Excel's "number stored as text" flag turned off for them.
- 26. FIXED (PR #122) Cable Length went out as text "85 ft", so Excel could not add it. Now a number shown as "85 ft" (format #,##0" ft"); SUM works, and Import still reads "85 ft".
- 27. FIXED (PR #122) Group heading rows (Floor 1, Devices, Parts...) and the Total row were plain in the .xlsx though the Sheet prints them bold. Now bold.
- 28. FIXED (PR #122) `plot schedule export Davion cableTypes` said "There is no schedule cableTypes" while listing it (case compare).
- 29. FIXED (PR #122) BOM Devices row for A9 read "TBD | TBD": the door's TD53 intercom (its controller) has no key number, so the row fell to the door contact. Now "Verkada | TD53".
- Round trip: every table exports, opens in openpyxl and LibreOffice, and re-imports with 0 changes (cable, cableTypes, intrusion, access).
- 30. FIXED (PR #128: Licenses group, counts match the calcs) BOM lacked the Verkada license lines the calc has: LIC-CAM-3Y-CAP x27, MLT2 x18, MLT4 x4, LIC-AC-3Y-CAP x11, LIC-TD-3Y-CAP, LIC-BX-MA-3Y-CAP, LIC-BX-CEL-3Y-CAP. Plot has no license part on a Typical or Block.
- 31. FIXED Nov 3: ACC-AD-BP x4, ACC-INT-HOOD-1 and ACC-EV3-1 added with plot bom add (Other Items, per ac-calc "Hardware+ BOM"). Door contacts now GRI 4460A (37). Mounts follow the drawing, not the bid calc: 8 CD43 on LBRAC + 2 recessed (REC-2) where the calc buys 10 LBRAC; 18 CY53 on ARM + YPEND where the calc buys 3 CORNER, 3 ARM, 3 YPEND, 15 YJBOX (24 mounts for 18 cameras, so the calc is a rough bid). Left as a design call, not a Plot gap.
- 32. FIXED (PR #129: Where reads "51 runs, 8,057 ft; order 9 boxes of 1000 ft"; fiber none) Cables are counted as runs and feet; the calc orders 1000' boxes and one 250' composite cable per door. No "boxes to order" figure.
- 33. DECIDED Nov 3: the BOM stays a drawing parts list, no pricing/labor. Split by system FIXED (PR #128: System column). Was: no price, cost, margin, labor or maintenance columns anywhere; no grouping of the BOM by system (AC / Alarms / Video) the way the calc's sections are.

- New gap 25 FIXED (PR #129): Issue never warned that a copper (A1) backbone between IDF and IDF 2 ran past 300 ft. Now it warns and gives `riser backbone edit --cables N1`.
- Nov 3 review: all 28 pages issued; only warnings left are six cameras (C-1-24/25/26/30/43/44) past 295 ft of CAT6 to the nearest closet. Real design finding the original never caught; needs a third closet on the south wall or fiber/PoE extenders. Left for the designer.
- Gap 31 partly done (Nov 3): A1/A2 door contacts now GRI 4460A (as the Verkada calc), set on the Typicals' parts rows. Junction boxes on N3/R2 stay TBD (electrical box at the nearest accessible spot, Note 2).
- New gap 26 FIXED (PR #129): "Use a library part" in the terminal editor (replacePart) swaps the wiring's part but leaves the Typical's parts row (drawing key, BOM maker/part) on the old part. Had to type the row too.
- New gap 27 FIXED (PR #129): C-1-19/22 (CD43 Block, Model typed CD43-E) printed CD43-E on the Camera Schedule but CD43 on the Bill of Materials. BOM now buys the typed Model: CD43-E x10, as the Verkada calc.
- New gap 28 FIXED (PR #133, Other Items rows + `plot bom add`; Ctrl+Minus takes them out, PR #134): no way to add loose items to the Bill of Materials (Verkada calc lists an EV3 card pack, 4 ACC-AD-BP reader back plates, ACC-INT-HOOD-1). Needs typed rows on the BOM ("Other items"), Excel-style. Schedules area.
- Nov 3: IDF 2 label on B01 moved down-right into open floor; it sat on BP-1-01/SS-1-02 and DPC-1-15 leader crossed it (from the risers thread). Bubbles re-settled clean.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01: Notes stored at x 8.19 (placed false); desk draws them there (top, left of middle), Issue prints them at the far left. B02 and Devices match.
- 34. NOTE Nov 3 (re-issued on #33 at a9e40d0, PR #147): the BOM now buys 12 LIC-AC-3Y-CAP door licenses where the Verkada calc buys 11. The twelfth is A9's intercom door: every door on a Verkada panel takes a door license, intercom doors too (Hillsdale 6 rule), plus its LIC-TD-3Y-CAP. Plot is right by that rule; the calc left the intercom door out.

## Nov 9 audit fixes (fixer A)
Backup: scratchpad/fixbak/Davion/Davion.plt. Sources: verkada-calc.xlsm (Parts Calculator / Bill of Materials), sow.docx 2.1/2.2, Visio design doc (davion_design_doc_v1061326.pdf).
- B01 Notes frame moved to the blank top-left of the sheet (`plot act Davion --action '{"type":"moveNotes","sheetId":"B1","xIn":0.3,"yIn":0.8}'`, Plot clamped x to 1.09). BE-1-03, SS-1-03 and DPC-1-02 were placed right (the Visio has Exp BE-3, ST-3 and IDS-15 there); the notes mask hid them, so the frame moved, not the Devices. The "under the Notes" warning is gone.
- iPad answer station: `device add Davion --block DS --sheet B01 --at 5.19,16.84 --location "Front desk" --description "iPad Answer Station"` (DS-1-01, at the Visio's ANST-1 spot beside BE-1). The BOM buys ACCX-TBL-3, ACCX-TBL-STD-1 and LIC-TX-3Y-CAP x1, the same as the calc.
- VX52 viewing station: `device add Davion --block VS --description "VX52 Viewing Station" --closet IDF`, then `device set Davion VS-1-01 --model VX52-HW`. It is schedule-only because no source shows where it goes. `bom add ... --part LIC-VX-3Y-CAP --qty 1 --system Video` (bi4), because VS has no Typical and so buys no license.
- Gateway: `gear add Davion IDF GW` (GW-1 UXG-Lite on the IDF wall, on the BOM).
- 3rd switch: `gear set Davion "IDF 2" "SW-IDF 2" --model SW48U --by edc`. The BOM now buys USW-PRO-48-POE x3 (calc x3, SOW "Three (3) camera network switches").
- Company phone: `sheet title Davion A01 --field companyPhone --value "888-902-4091"` (the Visio's number).
- City: the hub decided to keep North Brunswick, NJ 08902. ClickUp's task Address field reads "2 Progress Rd, North Brunswick, NJ 08902" (geocoded). The Visio, SOW and verkada-calc say "South Brunswick", but the ClickUp address field wins.
- Re-issued `Davion.pdf`: 29 pages, 11x17 (only Davion-check.pdf was in the folder before).
- Warnings left:
  - The five 295 ft overruns (C-1-24/26/30/43/44). These are a real design finding, for the designer.
  - "VS-1-01 Unplaced". It waits on a location (For Isaiah).
  - Seven "No mounting height / back box / part number / voltage / cable / label / panel termination: DS-1-01". Code: the DS Block has no Typical, so Issue asks for wired-device facts that an iPad on Wi-Fi doesn't have.
- Left, code:
  - DS and VS have no library Typical. VS buys VX52-HW with no maker, and buys no LIC-VX; the license is a typed Other Item.
  - There is still no 34x22 paper.
  - The default company phone is 201-457-3311.
- Left, For Isaiah: where the VX52 viewing station goes (calc only, no drawing spot).

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Davion/Davion.plt. CLI: scratchpad/w33 (PR #33 head).
- Five cameras past 295 ft (C-1-24 310, C-1-26 330, C-1-30 450, C-1-43 300, C-1-44 315). Call: a third closet, IDF 3, on the warehouse south wall beside alarm expander BE-1-02.
  - Why: no existing closet is nearer (IDF is in Electric Room 144 on the west side, IDF 2 on the north wall), five far cameras is too many for extenders, and the Visio (davion_design_doc_v1061326.pdf) already hangs head-end gear on that wall (Exp BE-2, "IDS19-25, 7 sensors") the same way IDF 2 hangs on the north wall. The plan has no text, so no room name can be read; the small room next to it on the plan has plumbing fixtures, so the closet is a wall rack on the warehouse wall, like IDF 2.
  - Switch count stays as sold. SOW 2.2 and the Visio legend sell three USW-PRO-48-POE. IDF had two (SW-IDF, SW-3) for about 37 ports; SW-3 moves to IDF 3. BOM still USW-PRO-48-POE x3, one per closet.
  - Commands: `closet add Davion --floor 1 --name "IDF 3" --room "Warehouse South Wall"`; `closet spot Davion "IDF 3" --sheet B01 --at 20.6,20.1`; `gear set Davion "IDF 3" "SW-IDF 3" --model SW48U --by edc`; `gear hide Davion IDF SW-3`; `riser backbone edit Davion --from "IDF 3" --cables N1` (Plot's pick was CAT6, the run to the IDF is about 350 ft, so 6-strand OM3 like IDF 2); `closet land-all Davion`; `closet edit Davion <IDF|IDF 2|IDF 3> --contents "PP (C6),SW"` (the riser said "SW (by others)" though EDC sells the switches).
  - Result: by nearest closet, ten cameras now home to IDF 3 (C-1-24, 25, 26, 30, 39, 42, 43, 44, 47, 48), longest 215 ft (C-1-30). Two of the four 90 W injectors moved with C-1-47/48 (still x4). Alarm points near the wall (BE-1-02, SS-1-04, seven DPCs) list under IDF 3, where their expander is.
  - New on the BOM because of IDF 3: one more fiber backbone run (N1, 2 runs, 786 ft), FE-1, PP-1, cable manager (EDC); rack EWR-12-17SD, PDU and UPS at IDF 3 print "by others", as Plot does at IDF 2. A 120 VAC circuit at that wall is needed. None of this is in the SOW or calc: B01 note 8 says to confirm at the site walk.
- VS-1-01 Unplaced. Call: placed at the front desk beside the iPad answer station (`device move Davion VS-1-01 --sheet B01 --to 5.75,16.84`, Location "Front desk"), B01 note 9 "confirm the final spot with the owner". Source: only the calc lists it; the front desk is where the Visio puts ANST-1 and where a guard would watch.
  - Placing it raised five "No mounting height / back box / voltage / cable / label: VS-1-01" (the VS Block has no Typical). Cleared by giving it library Typical J1, Wall Data Outlet, 2 Jacks (`device set Davion VS-1-01 --typical J1`; new Sheet T01 Network Details): the VX52 patches to Jack A, Jack B is a spare. J1 note 4 added. Verkada's VX52 data sheet lists a Gigabit RJ-45 port, HDMI and a power cord, no PoE (https://sourcesecurity.com/datasheets/verkada-vx52-hw-cctv-monitor/co-1552977087-ga/viewing-station-datasheet.pdf).
  - With J1 on it, the typed Model VX52-HW printed as the Leviton faceplate's part number on the BOM. So the Model was cleared and the unit is a typed row: `bom add Davion --item "Viewing Station" --description "VX52 Viewing Station (VS-1-01)" --maker Verkada --part VX52-HW --qty 1 --system Video --where "Front desk"`. LIC-VX-3Y-CAP (bi4) stays. J1 adds a Leviton 41080-2WP plate, 2 jacks and a second CAT6 to the desk (40 ft each).
- `front revision Davion --edit A --put-in G04,T01` (Issue asked).
- Issued Davion.pdf: 31 pages, 0 warnings, `plot check` passes. Looked at B01, C01, G04.
- Left, code: a VS (viewing station) library Typical, so the VX52 and its license come from the Block and not from typed rows.
- For the PM: IDF 3 adds a fiber run, a wall rack, UPS/PDU and a power circuit nobody has priced.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Davion/Davion.plt. CLI: scratchpad/w33. Pictures: scratchpad/lookA/dav-*.png.
- B01 office wing, packed bubbles and crossed leaders (high): 51 tags on the west third (x under 9.3) pinned by hand, one undo step (`plot act Davion --actions dav-act.json`, 51 `setDeviceTag` offsets, the same edit as `device tag --at`). Offsets came from a small search (scratchpad/lookA/scripts/layout.py) that scores bubble on bubble, bubble on a symbol, leader crossing leader, leader through a bubble or the IDF label, and leader length. Result at 150 dpi: no two bubbles touch, no leaders cross, none sits on the IDF label. Devices did not move.
- "IDF (Electric Room 144)" label on symbols (medium): bubbles and leaders are now off it. The label itself was left: cable lengths measure to the closet tag, and the design fixer's 295 ft calls depend on where it is. It still covers a little of the room around CR-1-07.
- IDF 3 label and notes 8-9: looked at, both on clear paper. Nothing changed.
- B02: the cut-off sideways "MEZZANINE EGRESS" title cropped away (`sheet plan Davion B02 --crop 28,0,1045,295`, the plan did not move); C-2-01 tag pinned off the "TO IDF" words (`device tag Davion C-2-01 --at 0.42,0.42`).
- Left: B02 still fills a third of the sheet. The mezzanine is a 5:1 strip already as wide as the frame at 1/16"; the next scale does not fit. Making it an inset on B01 is a layout change, not done.
- Left, code: bubble size against the plan scale, small device symbols, door names at the door, legend with counts on the plan.
- Issued Davion.pdf: 31 pages, 0 warnings before and after, `plot check` passes.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- B01 office wing, far bubbles on crossing leaders: `device tag Davion C-1-12 C-1-08 MS-1-03 MS-1-01 KP-1-01 --back` (the far pins cleared), then three pinned by hand where Plot's own spot crossed a leader or sat on the IDF tag: `device tag Davion MS-1-01 --at -0.81,1.23`, `C-1-08 --at -0.27,-0.51`, `C-1-12 --at -0.74,0.84`. No leader crosses another now and the longest is about a third of what it was (C-1-12 was 4.2 in away).
- Issued `Davion.pdf`: 32 pages, 0 warnings. Looked at page 4.
- Left: the "IDF (Electric Room 144)" tag still sits over the ACP symbol and C-1-12's camera. Cables measure to that tag, so moving it changes every length: not moved. Label frame, cell overflow, two "1st Floor" bands, G01/K01 alone, diagram text: code.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- One-spot warning on B01: CR-1-07 went to its door and ACP-1-01 just inside Electric Room 144: `device move Davion CR-1-07 --to 6.50,15.14`, `ACP-1-01 --to 6.42,15.52` (3 to 4 ft each). Door D-1-07's four cables read 30 ft (were 25, one rounding step); ACP-1-01 unchanged.
Issued `Davion.pdf`: 31 pages, 0 warnings. Looked at B01.
Left: the ACP square sits on the words of the IDF tag (both symbols sat on the tag's edge before). Clearing it means moving the closet tag, which changes every length.

- Nov 10 (hub), look pass 6 check 6: View cones Layer shown on B01 and B02 (49 cameras, already aimed). The west office is dense with cones; kept, since the cones are what Schneider's set lacks. If it reads too busy, hide the Layer on B01 only.

- Nov 10 (hub), look pass 6 check 9: project name set to "Davion Inc." on the 12 Sheets that read "Davion" (sheet title --field projectName). Code note: a new Sheet takes the job's short name, not the set's project name.

- Nov 10 (hub), look pass 7: office wing cones stacked three to five deep on B01. `device view Davion C-1-01 .. C-1-16 --reach 20` (the indoor N2 domes; rooms are 15 to 25 ft). Looked at B01: walls and symbols read again.

## Nov 10 content check (checker A)
Backup: scratchpad/fixbak/content/Davion/Davion.plt. CLI: scratchpad/w33. Counts, models, door names, old tags, closets and licenses were read against sow.docx, the three calcs and the Visio (davion_design_doc_v1061326.pdf); all match except the lines below.
- CH53-E mounts were missing. The four CH53-E sat on "Multisensor – Pendant" (R1), which buys the camera only. verkada-calc.xlsm "Bill of Materials" buys 4 ACC-MNT-XLARM-1 and 4 ACC-MNT-HPEND-1, and sow.docx v2 2.2 says "I-beam with beam clamps + arms". Fix: `typical new Davion --kind camera --from-library R9`, `device set Davion C-1-45 C-1-46 C-1-47 C-1-48 --typical R9`, subtitle "Verkada CH53-E Multisensor – Large Arm, Pendant Cap" (they are indoor warehouse cameras), old R1 deleted. BOM now buys XLARM x4 and HPEND x4.
- Double-door contacts were short. The Visio marks "2 X DPI" at AC-1 (Lobby 132), AC-4 (Room 104), AC-5 (Room 106), AC-6 (Lobby 112, "Double Door") and at IDS-1; ac-calc.xlsx "Hardware+ BOM" buys 4460A x16 for the 12 doors. The set bought one per door (12) and one per IDS point (25). Fix: DPC-1-24 (IDS-1) took library Typical I9, two contacts in series on one zone; `bom add` GRI 4460A x4 "second leaf at the four double doors" (Other Items), because Plot has no Verkada double-door Typical with two contacts. BOM 4460A is now 38 + 4 = 42 (Visio: 16 at doors + 26 on zones). The calcs' 44 counts the two IDS-AC points (alarm read through the AC door contact) again.
- `typical renumber Davion` after that (Issue asked): CY53-E wall arm is now R1, CH53-E large arm R2, the double contact I7.
- Old tags AC-1, 2, 5 to 12 set on the readers and the intercom (`device set --oldTag`). CR-1-03 and CR-1-04 (the two Room 104 doors, AC-3 and AC-4) left without: the Visio does not say which is north.
- Re-issued Davion.pdf: 30 pages, 0 warnings, `job check` passes.
- OPEN: sow.docx v2 2.3 says the BP52 goes "in the IDF"; the Visio draws BP52-1 on the warehouse north wall by SW-2, and the set follows the Visio (IDF 2). For the designer.
- OPEN: keypad Locations are blank. The SOW names "Main Lobby + Employee Entrance Lobby" but not which is P-1 and which P-2, and the plan has no room text.
- OPEN: which Room 104 door is the double one (AC-4).
- Code: no Verkada double-door Typical (reader door with two contacts), so the second-leaf contacts are a typed row.

## Nov 10 library parts (hub, build c917a6b4)
- CR-1-01 (Lobby 132), CR-1-05 (Vestibule/Gowning 106) and CR-1-04 (Label Room 104; ASSUMED the double leaf of the two Room 104 doors, the Visio does not say which) now take library Typical A15 (double door, two contacts in series). The typed 4460A row drops from 4 to 1: the second leaf at the Lobby 112 intercom door (IC-1-01), which has no double-door intercom Typical. Typicals renumbered.

- Hub, Nov 10 look pass 11: Typical A3 (double door) row 1 typed GRI 4460A x2 per door, as A1 and the calc; the BOM row no longer reads TBD.

## Nov 10 look pass 11 layout
Backup: scratchpad fixbak/look11/Davion/. Build v315 (0ffc352a).
- B01 "IDF (Electric Room 144)" tag off ACP-1-01: `act moveShapes` on B1, total dx -0.3, dy +0.32 Sheet in. Bubbles pinned clear of it: `device tag DS-1-01 --at -0.6,-0.1`, `BE-1-01 --at 0.5,0.57`, `CR-1-07 --at 1.70,0.84`.
- B01 "IDF 2 (Warehouse North Wall)" tag off C-1-34's symbol, cone and leader: moved dy +1.67 (below the C-1-33/C-1-34 cones; no nearer clear spot holds the box, the gap between the two cameras is narrower than the tag).
- EFFECT ON LENGTHS (cables measure to the closet tag): 79 of 145 Cable Schedule rows changed, most by 30 ft at IDF 2 and under 15 ft at the IDF; total 18,568 to 19,378 ft; longest CAT6 255 to 265 ft (still under 295). No length typed. To go back: move the IDF 2 tag dy -1.67.
- C-1-32 sat almost the same distance from both tags and flipped to IDF 2 after the move: pinned to the closet it had (`device set C-1-32 --closet IDF`). No other Device changed closet (compared all before and after).
- B01 DPC-1-23 bubble off the bar scale: `device tag DPC-1-23 --at -0.78,-0.55`. Left: C-1-30's cone still crosses the bar scale and north arrow; the CLI has no command to move either, and the camera's aim is the design's.
- B02 "TO IDF" words off the home-run line and arrows: `pathway edit B02/1 --points "16.61,13.25 15.9,13.25 15.9,14.25"` (run 2.11 to 1.71 Sheet in, about 3 ft shorter) and `device tag C-2-01 --at -0.6,0.5`.
- Re-issued Davion.pdf: 31 pages, 0 warnings. `job check Davion`: ok, every check passes. Looked at B01 and B02 from the issued PDF.
- Nov 10 hub (coordinator ruling: lengths follow where the closet is, not where its label reads best): both closet tags put back on B01 (IDF dx +0.3, dy -0.32; IDF 2 dy -1.67). IDF 2 is on the warehouse north wall; the move had taken it about 30 ft south. Lengths are as before the move. ACP-1-01 sits under the IDF tag again (Issue warns); the closet tag is the closet point, so the label cannot move apart from it: code fault sent to the lead.
- Nov 10 hub (build 29f64664): north arrow and bar scale moved to the top edge on B01 (sheet north --corner upper-left --shift 6,0) so C-1-30's cone no longer crosses them.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotA/Davion/. Build 94016b4d. From audit-nov9/look11/spot-A.md.
- Riser against schedules (keypads, siren strobes): the Cable and Zone Schedules land KP-1-01, KP-1-02 and SS-1-01 to SS-1-05 on BP-1-01's RS-485 ports in IDF 2; the riser drew KP-1-01/02, SS-1-01/05 at the IDF and SS-1-04 at IDF 3 (nearest closet). Source: the Visio draws BP52-1 on the warehouse north wall (IDF 2) and gives no other landing for the bus Devices; the SOW says nothing on it. `device set Davion KP-1-01 KP-1-02 SS-1-01 SS-1-05 SS-1-04 --closet "IDF 2"`. Riser now reads IDF 2: (7) D3 (2 keypads, 5 siren strobes), same as the schedules. No Cable Schedule row changed (compared all 145 before and after): total 18,567 ft.
- O01 N1 key said "Fixed Dome Camera, CD43"; C-1-19/22 are typed CD43-E and the Bill of Materials buys CD43-E x10. `typical swap-part Davion N1 CAM --from N16`: key 1 now "Verkada, Outdoor Dome Camera, CD43-E".
- B01 closet words on leaders (new `closet spot --label`, spot not moved): `closet spot Davion IDF --sheet B01 --label 11.94,14.46` (off ACP-1-01), `closet spot Davion "IDF 2" --sheet B01 --label 20.6,9.1` (off C-1-34's cone and leader). Cable Schedule identical, total 18,567 ft. Issue: 0 warnings.
- Re-issued Davion.pdf, 31 pages, 0 warnings. job check ok (all checks true).
- Left as code: Ditek words in N3 and R1 (library Typical text; job has no Ditek); BP-01-04 and IC-01-10 cable tag numbers; Patching Schedule port gaps; "Junction Box (See Note 2)"; "Where: ACP-1-01" for the lock supply; BE32 called "Alarm Panel Enclosure"; Terminations counts; DS-1-01 bubble with a name only.
- Left, no source: Location cells on cameras and alarm zones (plan has no room text; SOW names two lobbies but not which keypad is which); fiber N1 and junction box parts TBD.

## Nov 10 look pass 12 fixes
- B01 "IDF 3 (Warehouse South Wall)" now stands on a leader (`closet spot Davion "IDF 3" --sheet B01 --label 22.0,18.6`). The spot did not move; the Cable Schedule is byte for byte the same. Re-issued on v325: 31 pages, 0 warnings, job check passes.
