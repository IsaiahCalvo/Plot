# Nov 10 content check: checker A

Jobs: Davion, Cape May PD, CPC High Point, Englewood Parks, Fort Lee BOE, Hillsdale GGW.
Status: done, all six jobs. Fixes are logged in each job's gap log under "Nov 10 content check". Backups: scratchpad/fixbak/content/<Job>/.

## Davion (01-davion) — 2 mismatches FIXED, 3 OPEN
Checked against sow.docx, ac-calc.xlsx, alarms.xlsx, verkada-calc.xlsm, the Visio PDF. Cameras 17/10/18/4, readers 11 + TD53, alarm 1/3/2/5/5, switches 3, gateway, iPad, VX52, licenses, door names, old tags: MATCH.
1. CH53-E mounts. Set: 4 CH53-E on "Multisensor – Pendant", no mount part on the BOM. Original: verkada-calc.xlsm Bill of Materials, ACC-MNT-XLARM-1 x4 and ACC-MNT-HPEND-1 x4; sow.docx v2 2.2 "beam clamps + arms". FIXED (library Typical R9, now R2 after renumber).
2. Door contacts at double doors. Set: 12 at AC doors + 25 on zones = 37. Original: Visio "2 X DPI" at AC-1, AC-4, AC-5, AC-6 and IDS-1; ac-calc.xlsx 4460A x16. FIXED (IDS-1 on Typical I9; 4460A x4 typed row; BOM now 42).
3. OPEN: BP52 location. Set and Visio: warehouse north wall (IDF 2). sow.docx v2 2.3: "in the IDF". Originals disagree.
4. OPEN: keypad Locations blank; SOW names the two lobbies but not which keypad is which.
5. OPEN: which Room 104 door (AC-3 or AC-4) is the double door; no old tag on CR-1-03/04.
CODE: no Verkada reader-door Typical with two contacts for a double door.
Re-issued: 30 pages, 0 warnings, job check passes.

## Cape May PD (04-cape-may) — 1 mismatch FIXED, 2 OPEN
Checked against access-control.xlsm, police-cameras.xlsm, survey deck slide 2. AD34 11 / AD64 12 / AC12 23 and cameras by floor, models, 5-year licenses, strikes 16, maglock sets 5, injectors 29, BP52 2, WH52 6, BR33 6, BK22 1: MATCH.
1. Wired duress buttons. Set: Device Count and BOM "TBD | TBD" x10, detail key "STI ... LENSLD1 or LENSLD2". Original: access-control.xlsm Bill of Materials, LENSLD1 x5 and LENSLD2 x5, no STI. FIXED (I5 = LD1, new I6 = LD2; BOM LENSLD1 x5, LENSLD2 x5).
2. OPEN (logged before, hub/Isaiah calls): switches 48-port JL686B x2 vs calc JL683B 24-port x2; patch panels Panduit x3 vs SEMUP6F1-24L-RS x2; UPS APC x8 vs LENSUPS1500a x8 + shelves; door contacts 21 vs 25.
3. OPEN: camera mounts. Calc buys CJBOX x13, SJBOX x7, CLIP x1, LBRAC x2 without saying which camera; set buys REC-2 x2 and none for CM42/CM41-E.
CODE: no LENSLD2 product (Plot maps LENSLD1 to the STI station only), so I6's drawn part is plain words and its elevation shows a wall box.
Re-issued: 29 pages, 0 warnings, job check passes.

## CPC High Point (23-cpc-high-point) — 2 mismatches FIXED, 2 OPEN
Checked against lens-quote.xlsm (ESCNJ) and lens-design.pdf. Strobes 4 interior + 9 exterior, LENSEXP-2 x3, IP button, stopper station, closets, old tags, address, date/REV A, typed quote lines: MATCH.
1. IP speaker part. Set: "Algo | Algo 8180-IC". Original: quote ESCNJ "8180-IC". FIXED (Model retyped).
2. Base package. Set: head end row "LENS IP", no LENSBASE2 anywhere. Original: quote ESCNJ LENSBASE2 x1. FIXED (X5 parts row now LENSBASE2).
3. OPEN (logged, For Isaiah): X6 buys a second "LENS-2 Controller Cabinet" x1; the quote has one base package.
4. OPEN: quote prices 9 indoor / 4 outdoor strobe installs; the drawing shows 4 indoor / 9 outdoor. Set follows the drawing.
Re-issued: 19 pages, 4 expected warnings (unchanged), job check passes.

## Englewood Parks (13-englewood-parks) — 3 mismatches FIXED, 1 CODE, 1 OPEN
Checked against six calc-*.xlsm (Bill of Materials, summed) and cameras.pdf. 59 cameras by site/model/SKU, licenses, Gridless kits, switches, injector, old tags, locations, addresses, date, scope notes: MATCH. Mount count differences are the source mistakes already in the gap log.
1. Radio part. Set: NS-5AC. Original: calc-mackay.xlsm Bill of Materials NS-5AC-US x2. FIXED.
2. Legend. Set: "360° camera, interior (CF83-E)". Original: calc-mackay "CF83-E Outdoor Fisheye", deck p.2 on the Snack Shop wall. FIXED ("Fisheye camera, exterior (CF83-E)").
3. B02 note 5. Set: "NetWaySP8". Original: calc-mackay NETWAYSP8WP. FIXED.
4. CODE: Score Board pole page prints "Altronix NetWaySP4BTWPX on a PMK2 pole kit"; the gear, G02 key and BOM say NetWay4E1BTWPX (calc part). The page does not follow `gear set` on a pole enclosure.
5. OPEN (logged): surge protectors and a TBD radio PoE injector bought by Typicals that no calculator buys.
CODE (logged): "See C01" on B03 to B05 points at the Rink riser.
Re-issued: 0 warnings, job check passes.

## Fort Lee BOE (15-fort-lee) — MATCH
Checked against paging-layout.pdf (both pages, legends and marks, looked at as pictures beside B01 and B02). Floor 1: CSD2X2VRU x1, SPT15A x1; Floor 2: CSD2X2VRU x4, NODE PA x1 on the Mech. wall: counts, models, spots, rooms and old tags (SPK-001.., NODE-001) match. Site name and 12/05/25 Rev 0 match. The original names no head-end model, cable or closet; the Nyquist head end is a logged choice (gap 13). No change, not re-issued.

## Hillsdale GGW (12-hillsdale) — 2 mismatches FIXED, 2 OPEN
Checked against scope-brief-100126.pdf, ac-calc-v212.xlsm, ac-design-100126.pdf. All 90 openings compared by script (name, floor, type, IDF, PIM400 number): 0 mismatches. Controllers per IDF, power supplies, batteries, intercoms, desk stations, licenses 90/3/2, cards, fobs, contacts 19, 20 future openings 15/5: MATCH.
1. Site line. Set: "Hillsdale Public Schools". Original: scope-brief p.1 "Hillsdale School District". FIXED.
2. Note 4 on B01 to B03. Set: door contractor furnishes the PIM400 modules. Original: scope-brief p.2, PIM400 modules under "Not included", not under "Furnished by the door contractor". FIXED (now "by others, not in EDC's scope").
3. OPEN: 4460A described "Recessed, 3/4 in"; calc says "HD Door Position Contact (GRI 4460A)". Part number right, words from the Typical row.
4. OPEN: cover date 11/03/26 Rev 0; originals are dated 10/01/26 (scope) and 9-30-2026 REV C (design).
Re-issued: 23 pages, same 5 warnings as before, job check passes.

## Code faults (job data cannot fix)
- Englewood Parks: the Score Board pole enclosure page prints "Altronix NetWaySP4BTWPX on a PMK2 pole kit" after `gear set` to NetWay4E1BTWPX; G02 key and BOM follow, the page words do not.
- Davion: no Verkada reader-door Typical with two door contacts (double door); second-leaf contacts are a typed BOM row.
- Cape May PD: no LENSLD2 product (LENSLD1 maps to the STI station), so the LD2 detail draws a plain wall box.
- Logged before, still there: "See C01" on a multi-site job names the first riser (Englewood B03 to B05); AC43 prints without -HW-NA, ACC-BAT-4AH as 4.5 Ah (Hillsdale).

## Open items
- Davion: BP52 in the IDF (SOW) or on the north wall (Visio, as built in the set); which keypad is in which lobby; which Room 104 door is the double door.
- Cape May PD: switch size, patch panel and UPS part numbers, door contacts 21 vs 25 (all logged before); which cameras take the calc's CJBOX/SJBOX/CLIP/LBRAC mounts.
- CPC High Point: second cabinet on X6 (LENS-2) against one LENSBASE2; quote's 9 indoor / 4 outdoor installs against the drawing's 4 / 9.
- Englewood Parks: surge protectors and radio PoE injector no calculator buys.
- Hillsdale: 4460A description words; cover date and revision.
