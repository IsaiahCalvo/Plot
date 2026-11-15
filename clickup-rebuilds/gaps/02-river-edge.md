# River Edge (ClickUp 86akhjvq5): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/River Edge (River Edge Commercial Office.plt). Originals: ../02-river-edge/originals/ (design.pdf, design.vsdm, sow.docx, acs-calc.xlsm). Work files: ../02-river-edge/work/ (a11.json is the new Typical's wiring).
The original is one 11x17 page: site plan with IC-1-01 and an existing ACP, a 2-row symbol list, 8 installation notes, a 3-line hardware list, an aerial photo.
Status key: OPEN, FIXED (branch/PR), WORKAROUND. SHARED = sent to the hub.

1. WORKAROUND (big, SHARED) Plot has no ButterflyMX Typical (none for any non-Verkada intercom; edc-project-gaps.md gap 2). Built A11 in the job from the ButterflyMX 8"/12" install guide and the 8" surface cut sheet: intercom (VI/GND 24 VDC, DO1 NO/COM/NC, RJ45, 1420 mA max), F1 16/2 power to the 24 VDC adapter on the UPS, F1 16/2 relay pair to the existing ACP's REX input in parallel, A1 to the customer's switch. `plot check` passes. Not yet saved to the EDC library (shared file); hub can take a11.json.
2. OPEN (SHARED) A Device on the ACP Block marked Existing is still designed as a new panel: Plot drew a Mercury LP1502 in a Trove2M2 with AL600ULACM and AL400ULPD8, four batteries, H01 Board Schedule, H02 Panel Type A, and hung all of it on the network closet's wall layout. `device status existing` only takes it off cable/BOM/riser/patching; panel-layout/doors.ts isPanelDevice only checks figure, and only Remove drops off the head end. Existing panels should get no H pages, no wall boxes, and the door should read "lands on existing ACP-1-01".
3. WORKAROUND (from 2) Placed the ACP as a custom Block "Existing ACP" (figure equipment). Its plan symbol then prints "AMP": plan-symbols.ts only prints a Block's code when the name is 2-4 capitals, else the equipment figure's default. No way to give a Block its own symbol words, rename a Block, delete an unused Block (two stray Blocks left in this job: EACP and Existing ACP), or move a placed Device to another Block.
4. FIXED (S37, PR #158: part check Existing; key prints "(existing)", elevation keeps it, BOM buys none) Typical parts can be By Others but not Existing. A11 cannot show the existing maglock, REX and glass-break release as existing parts on the elevation; they live in the notes only.
5. FIXED (Nov 13: cable type --by others keeps a cable on the Cable Schedule and off the BOM) Typical cables have no By Others / by customer flag. On this job the customer furnishes and pulls all three cables (A1, both F1); EDC only routes them through the conduit and lands them. The Cable Schedule and BOM will count them as EDC's.
6. FIXED (PR #144, a599036b: none hangs a panel in its own room, off every wall layout, on G01 at its Location; cables still home to the nearest closet; nearest gives Plot's pick back) `device set --closet none` replies with no change and the Device keeps closet "nearest"; an existing ACP in the lobby was homed to the network closet.
7. FIXED (S37 check: already fixed in PR #146) Remove-status Devices (Aiphone station AES-1-01, IEI keypad EK-1-01) print an empty "-- | --" cable/Typical bubble on the plan. A Device to remove has no cable or Typical; Schneider shows only its tag (or the X).
8. OPEN (S37: left open, ButterflyMX publishes no adapter size, so no box size to put in the catalog; the --size typed box stays the way) No wall-layout catalog box for a small plug-in power adapter (ButterflyMX 24 VDC brick). Typed it over an AL600 box with --size 5x3 (adapter size not published).
9. FIXED (S37 check: already fixed in PR #146) Wall layout key prints "Existing Rack (by others) (by others)" (doubled).
10. FIXED (PR #143, = S11: snap now reads scales on the set's paper; checked 9 ft at 1/8" on 11x17 gives the right size) Plan with no printed scale (raster PNG out of the design PDF): scale set off parking stalls (9 ft at 81.8 px, about 1/16" on 11x17). The first `sheet scale --snap` gave a plan twice as large as expected because Sheet inches are Arch D while the paper is 11x17; read `feetPerInch` (paper) not Sheet inches. Note only.
11. NOTE Company phone on new jobs is 201-457-3311; EDC's Sept 2026 sets print 888-902-4091 and www.easterndatacomm.com. Set per job here.
12. NOTE Circuit checker flags A11 "Exposed release": the ButterflyMX relay on the street side is wired to the panel's REX input, so shorting the pair behind the unit releases the door. This is how ButterflyMX's guide p.15 and the scope wire it; excepted with that reason. Real design finding for Isaiah (a secure-side isolation relay would close it).
13. FIXED (Nov 13: a run landed on a panel prints that panel's place) A run landed on a Device in the lobby (IC-R-01-01, F1 relay pair on ACP-1-01 above the lobby ceiling) still prints Termination Location "Network Closet (TBD)" on the Cable Schedule: Termination Location follows the Device's closet, not where the run lands.
14. OPEN (SHARED) Issue warns "No mounting height / back box / voltage / cable / label / panel termination" for Devices marked Existing (ACP-1-01) and Remove (AES-1-01, EK-1-01). Existing and Remove Devices need none of those.
15. OPEN (SHARED) `typical renumber` (A11 -> A1) left note 2's {sheet:typical:A11} pointing at nothing ("prints plain words"); a live reference should follow its Typical. Also `typical wiring` (replace the wiring) kept the Typical's old notes instead of the new file's notes; had to patch them with editTypical.
16. OPEN (SHARED) Desk vs issued PDF on B01: the desk draws the General Notes in the middle of the plan (about x 22, y 13 in), Issue and `page render` print them top right where `sheet notes --list` says the frame is (26.7, 0.8). Seen in Chromium on the desk, Nov 3.
17. OPEN (SHARED) Desk vs issued PDF on B01: in the enlarged view (B01/2, 3/16") the desk draws tag bubbles tiny (plan size), Issue prints them full size. Screenshots: ../02-river-edge/work/desk/desk-B1.png vs issued page 4.
18. FIXED (Nov 13: the rack prints SW-<closet> before Land all; an added UPS steps to UPS-2 beside the rack's UPS-1) `closet land-all` renamed the switch box SW-1 to "SW-Network Closet"; the new EDC UPS added with `gear add UPSW` took tag UPS-1 while Plot's hidden rack UPS also reads UPS-1 (two boxes, one tag, in `gear list`).
19. NOTE Cable lengths blank: the network closet's location is unknown (the scope says the customer shows it on site; route about 70 ft). Plot has no way to give a run an assumed length without a closet tag on the plan. Issue warns, honestly.
20. OPEN No way to add the ButterflyMX cloud license (Commercial Intercom Software, 9-15 suites, 1 year) to the BOM: `plot bom add` / Other Items (PR #133) is not on the PR #33 branch yet.
21. NOTE The calculator's UPS is EDC's LENS kit part LENSUPS1500a with LENSUPSshelf (cost $182.78), not the APC SMT1500C Plot's UPSW box names; typed it to match the calculator.

## Done in the job (Nov 3)
11 pages: A01 cover (site, address, systems, Rev 0 "Design (Rev A)" 09/09/26), A02 legend, A03 drawing list, B01 site plan at 1/16" (plan raster pulled from the design PDF, scaled off 9 ft stalls) with an enlarged Main Lobby Entrance view at 3/16" and six job notes from the original's installation notes and the SOW, D01 patching, G01 network closet wall (existing conditions: EDC UPS on wall shelf, ButterflyMX adapter, customer rack/switch by others), G02 cable schedule (A1 + two F1, landed on switch, adapter and ACP), G03 BOM (intercom, XBUT-HG003S mount, cables), G04 Demolition List (Aiphone station, IEI keypad), K01 Intercom Schedule, L01 Door Type A1 (ButterflyMX intercom, the new Typical).
The original had one page and none of: wiring detail, cable tags, cable schedule, closet layout, demolition list, BOM.
Issued PDF copy: ../02-river-edge/river-edge-issued.pdf.

## Pass 2 (Nov 3, 19:35, on the PR #144 code, not yet merged into PR #33)
- Gap 2 FIXED in the job: ACP-1-01 is the real ACP Block again, marked Existing. No H pages; G02 shows one "Existing Access Control Panel, field verify" box; plan symbol prints ACP with the E mark. The two stand-in Blocks (EACP, "Existing ACP") stay in the Stencil unused until PR #146 adds block delete.
- Gap 5 FIXED in the job: `cable edit all --by others` (PR #144): A1 and F1 print "(by others)" on the Cable Schedule and are off the BOM.
- Set is now 12 pages (G01 Enclosure Schedule added for the existing ACP).
- New gap 22 FIXED in PR #144 (02221145): deleting a placed ACP Device left its panel Equipment row behind; Issue warned "ACP-1-01 is tied to a Device that is gone" until I deleted it with a raw deleteEquipment action.
- New gap 23 FIXED in PR #144 (02221145; the typed box now reads its typed words; the TBD closet is PR #146's): G01 Enclosure Schedule lists the existing ACP-1-01 under "Network Closet (TBD)" (it is above the lobby ceiling; PR #146's `--closet none` should fix it) and the ButterflyMX adapter PS-1 as a "Lock Power Enclosure" (it was typed over an AL600 box, gap 8).
- Left for after PR #146 merges: `device set ACP-1-01 --closet none`, Remove bubbles, Issue nags on AES/EK, Termination Location of IC-R-01-01.

## Pass 3 (Nov 3, on the PR #33 branch after PRs #144 and #146 merged)
- `device set ACP-1-01 --closet none`: the existing ACP now sits in the Main Lobby on G01 and is off the closet wall (gap 6, gap 23's TBD closet).
- Deleted the stand-in Blocks EACP and "Existing ACP" with `block delete` (gap 3's cleanup).
- Confirmed in the issued set: Remove devices print only their tags (gap 7), key no longer doubles "(by others)" (gap 9), IC-R-01-01 Termination Location reads "ACP-1-01, Main Lobby, above the drop ceiling" (gap 13), no Issue nags on the Existing/Remove devices (gap 14), G01 lists PS-1 with its typed words (gap 23).
- Set is 13 pages. One honest warning left: IC-01-01 and IC-P-01-01 have no length because the network closet's location is unknown (gap 19).
- Still open: 8 (no adapter catalog box), 15/16/17/18 (shared, with the hub and risers thread), 20 (BOM Other Items not on this branch).
- Issued PDF copy refreshed: ../02-river-edge/river-edge-issued.pdf.

## Nov 9 audit fixes (fixer A)
Backup: scratchpad/fixbak/River Edge/. Source: acs-calc.xlsm "Bill of Materials" row 5.
- `bom add "River Edge" --item License --description "ButterflyMX Commercial Intercom Software, 9-15 suites, 1 year" --maker ButterflyMX --part "Commercial Intercom Software" --qty 1 --system "Access Control"`. Gap 20 is closed.
- Re-issued `River Edge Commercial Office.pdf`: 13 pages, 11x17. One warning is left, "IC-01-01, IC-P-01-01 print no length": that is honest, since the closet spot is unknown (gap 19), and the original has no lengths.
- Left, code:
  - PS-1 (the ButterflyMX adapter typed over an AL600) still buys 2 x BT126 batteries.
  - The existing ACP prints a "-- | --" bubble.
  - Gap 18: the switch is named "SW-Network Closet", and there are two UPS-1 tags.

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/River Edge/.
- The SOW sizes the power cable on "a 70-foot network-closet-to-intercom route" and says the closet's location is unknown. `closet spot "Network Closet" --sheet B01 --at 20.8,16.9`: the tag sits on clear paper east of the lobby where Plot's estimate reads the SOW's 70 ft. IC-01-01 and IC-P-01-01 now print 70 ft.
- B01 note 4 says the tag marks no real room, only the assumed 70 ft route; field verify.
Issued `River Edge Commercial Office.pdf`: 13 pages, 0 warnings. Looked at B01.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/River Edge/. CLI: w33. Report: audit-nov9/look/A.md.
- Lobby buried at site scale: `device tag "River Edge" ACP-1-01 --at 1.5,0.9` (bubble off the lobby, on a leader) and `viewport set B01/2 --callout box` (the lobby is boxed and tagged 1/B01, so the site plan points at the enlarged plan).
- Aerial photo from the original (bottom right there): `shape picture B01 --file 02-river-edge/work/img-006.png --box 26.7,6.6,3.7` under the notes, with a caption (`plot act drawText` "Aerial view, 41 Grand Avenue").
- Enlarged plan inset: on the current page it sits on blank paper north of the property line and cuts nothing; not moved.
Issued `River Edge Commercial Office.pdf`: 13 pages, 0 warnings (0 before).
Left (code): IC-1-01 cell text shrink, "-- / --" bubbles, riser uses a quarter of the sheet. The original's red "Existing ACP installed above drop ceiling" arrow is note 3 here; a callout on the site plan would also print inside the enlarged view, so it was not added.


## Nov 9 look pass 2 fixes

Build: PR #33 head f718e8d (scratchpad w33 CLI). Backup of the .plt before the first change: scratchpad fixbak/look2/<Job>/. Source list: audit-nov9/look2/C.md.

- Fixed (B01, page 4): tags no longer stack at the lobby door. `plot act` setDeviceTag: EK-1-01 (-1.1,-1.5), AES-1-01 (0,-1.75), IC-1-01 (1.95,-1.45, clear of the parking arrow), ACP-1-01 (2.2,1.0, off the inset callout frame). `viewport set "River Edge" B01/2 --center 14.4,17.2` so the inset has room for the three tags above the door and does not cut the parking arrow.
- Checked, no change: the inset covers only blank paper outside the property line (looked at plan-full.png); nothing of the lot or the line is hidden.
- Left (code side): crushed "A1,(2)F1" cell, 1.5 mm symbols, riser and system diagram fill, one-row Patching Schedule, "not surveyed" wall layout wording.
- Re-issued: River Edge Commercial Office.pdf, 11 pages, 11x17, no warnings. Looked at page 4.

## Nov 9 v252 fixes
Backup: scratchpad/fixbak/v252b/<Job>/. CLI: scratchpad/w33 (289522a5 at the start; the hub moved it to a793159a, PR #212/#213, mid-run, and the final issue and page looks are on a793159a).
- One-spot warning on B01: the three stay at the main door jamb in a row, 0.40 in apart: `device move "River Edge" IC-1-01 --to 13.33,16.581`, `EK-1-01 --to 12.53,16.58` (AES-1-01 stays). Cable Schedule totals unchanged.
Issued `River Edge Commercial Office.pdf`: 11 pages, 1 expected warning (existing wall). Looked at B01.

## Nov 10 backdrop clean

- B01 soft enlarged plan: FIXED. The plan picture under B01 was the design PDF's screen copy (1937 x 1525 px), so the 3/16" inset blew it up three times. The Visio original (originals/design.vsdm, visio/media/image11.emf) holds the same picture at 3266 x 2572 px. Pulled that out, lined it up on the old picture (affine fit, under 0.1 px off everywhere), saved at twice the old pixel size (3874 x 3050, grey, 32 levels): ../02-river-edge/work/plan-full-hires.png. Nothing drawn, nothing removed; same picture, more detail.
- Put in by replacing the stored file bytes (files.f1 in the .plt) and the source's pixel size; `sheet plan --file` would fit it again and drop the Drawing Scale (tried on a copy). Plan box, 1/16" scale, both viewports, display (faded, contrast 48) unchanged; `device list` the same byte for byte before and after.
- Backup: scratchpad fixbak/bg-nov10/River Edge/. Pictures: audit-nov9/img-bg10/river-edge-B01-before.png, -after.png.
- Still: the site backdrop prints pale (faded tone; left). Inset walls are now crisp grey lines, thinner than before.
- Re-issue: `River Edge Commercial Office.pdf`, 8 pages, 1 warning (existing wall, known). `job check` passes.

## Nov 10 content check (checker B, build a0a755f8 v310)
MATCH, job not changed. Checked against design.pdf (hardware list, 8 installation notes), sow.docx and acs-calc.xlsm "Bill of Materials": 1 ButterflyMX 8" surface intercom IC-1-01, XBUT-HG003S mount, LENSUPS1500a with LENSUPSshelf, software 9-15 suites 1 year, existing ACP above the lobby drop ceiling, Aiphone station and IEI keypad removed, maglock/REX/glass-break kept, cables by customer, 70 ft / 100 ft rule. Small: the wall shelf LENSUPSshelf is named in the UPS line, not on a BOM line of its own (calc has it as its own line, qty 1).

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/River Edge/. Faults: audit-nov9/look11/spot-B.md.
- Title block printed "41 Grand Avenue" twice: the site line held the street (as design.pdf's own title block does). sow.docx: "Customer: River Edge Commercial Office", which is already the job name on the line above. `sheet title "River Edge" A01 --field site --value ""`: every title block and the cover now read "River Edge Commercial Office" / "41 Grand Avenue, River Edge, NJ 07661". No other client name in the source, none added.
- Bill of Materials Part Number cells holding words. The calculator (acs-calc.xlsm) has no part number for the intercom or the software (its own Part column repeats the name); only XBUT-HG003S, LENSUPS1500a and LENSUPSshelf are real.
  - Intercom: `typical edit A1 --patch '{"parts":[...]}'` (key 1 partNumber blanked, description "Video Intercom, 8 in. Surface" kept) and `device set IC-1-01 --model ""`. The BoM cell now prints "TBD" (what the build prints for an EDC part with a maker and no part number). The Intercom Schedule's Model Number still reads "8-inch Surface Video Intercom" (the wiring's product name).
  - Software: `bom set --id bi1 --part ""`: cell blank, words already in the Description.
  - LEFT: PS-1 "24 VDC Adapter" and the switch's "Existing". Both are typed boxes in the closet and `gear set ... --model ""` is refused ("Give the model"); no source part number for the adapter (it ships with the intercom).
- Left: "Network Closet (TBD)" and no route (the source says the closet's location is unknown, the customer names it on site); Demolition List descriptions blank; UPS 0.00 A, relay pair not on C02, L01 key item 3, "A1+2 | A1" bubble, shrunk Systems Description: code.
- Issued `River Edge Commercial Office.pdf`: 8 pages, 1 warning (the closet wall is existing with no layout: by design). job check ok (all checks pass). Looked at A01, G01, L01.
