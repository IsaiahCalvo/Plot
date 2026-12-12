# Hillsdale George G. White MS (ClickUp 86ag83194): gaps found while rebuilding in Plot

Job: /mnt/project-files/clickup-rebuilds/jobs/Hillsdale GGW. Originals and build scripts: ../12-hillsdale/.
Source of truth: the Oct 1 2026 scope brief (90 openings: 19 wired, 63 wireless locks, 8 wireless exits, 19 PIM400, 3 TD53, 2 TX desk stations) and the 100126.2 AC design PDF (3 floors). The Oct 30 calculator V2.1.2 agrees (1 AC62, 2 AC43, 8 AC12, 3 AL600, 90 LIC-AC-10Y-CAP, 19 GRI 4460A).
Status key: OPEN, FIXED (branch/PR), WORKAROUND, NOTE.

1. WORKAROUND The old set's floor plans are the architect's raster sheets with EDC's symbols drawn over them in vector. Plot has no "keep only the background" step on Place Floor Plan; I stripped EDC's vector symbols and text with PyMuPDF (redact line art and text, keep images), deleted the logo/aerial/PIM-diagram images, and placed the clean PDF. AutoCAD/Bluebeam users would expect a "hide markups" or layer pick on import.
2. NOTE The raster plans carry no scale and no text. Scale came from a grid dimension (1 to 5 = 41'-4") through `sheet scale --snap`. No room names can be read (same as Davion gap 19, no OCR), so every Location is blank.
3. OPEN (big, speed) Each write took ~20 s. Cause: (a) `sheet plan` embeds the whole PDF in the PLT once per Sheet, so one 3-page 5.3 MB plan set placed on B01-B03 made a 21 MB PLT (each Sheet carried all 3 pages); (b) the command-line undo journal (.plot-history, src/agent/journal.ts) keeps 20 whole documents, plans included, and rewrites all of it on every step: it reached 430 MB. WORKAROUND: one single-page PDF per floor (PLT now 8 MB; re-placing the same-size page kept the box, scale and crop, so Devices stayed put) and deleted the journal; writes now take ~1.3 s. Fix: store each underlay once (by hash, shared across Sheets and journal steps), and keep only the page a Sheet uses.
4. NOTE `device set` takes one value for many Devices, so 30 different panel assignments are 30 commands. A `--from rows.json` like `device add` would make it one step.
5. OPEN (shared, licenses) Verkada licenses: the BOM only knows 3-year licenses (bom-licenses.ts). This job buys 10-year (LIC-AC-10Y-CAP x90, LIC-TD-10Y-CAP x3, LIC-TX-10Y-CAP x2). Plot printed LIC-TD-3Y-CAP x3. Needs a license term on the Project (3/5/10 years).
6. OPEN (shared, licenses) No door license when the reader or lock is furnished by others or isn't Verkada: a Verkada door license is counted only if the door's Typical has a Verkada part EDC buys. Here 17 wired doors (AD34 by the door contractor) and 71 wireless doors (Schlage AD-400 on PIM400 on Verkada AC12s) got none; the scope buys 90. Also the TD53 intercom doors (A9-style) get no door license; EDC's scope and calculator count them as doors too (90 = every opening incl. 032C and B106A, plus 3 intercom licenses). WORKAROUND: LIC-AC-10Y-CAP x90 as an Other Items row. Rule should be: every door whose panel is Verkada takes a door license.
7. OPEN (shared, desk station) The DS desk station Block has no Typical, so the BOM prints "Desk stations, no Typical yet" and no TX license. WORKAROUND: iPad, stand and LIC-TX-10Y-CAP as Other Items. The two stations sit Unplaced ("installed where requested").
8. OPEN (shared, BOM) Gear added with `gear add` (AL600ULACM at IDF 2 and IDF 3) shows on the wall layout and Enclosure Schedule but not on the BOM. WORKAROUND: an Other Items row for 2 more AL600ULACM.
9. FIXED (branch claude/project-thread-6zew3t, PR #145) (shared, I01 bug) Access Control Point Schedule puts wireless doors under the wrong Termination Enclosure: doors on PIM-1-01 (whose panel is ACP-1-02) list under ACP-1-01; doors on PIM-1-07..09 under ACP-1-05 though PIM-1-07/08 are on ACP-1-04. The A2 intercom doors (TD53 is its own controller, no panel) also list under ACP-1-01 / ACP-1-05. Should read each PIM's own panel, and "none (intercom is the controller)" for A2. Fix: each wireless door lists under the panel its gateway lands on (PIM-1-01 doors under ACP-1-02, PIM-1-07/08 under ACP-1-04); A2 intercom doors print the intercom as their enclosure and "The intercom controls it". Nov 3: re-issued.
10. CHECKED Nov 3 (hub): Verkada lists 22 AWG 250 ft, 20 AWG 300 ft, 18 AWG 500 ft for reader wire (RS-485 or Wiegand), so the warning is right. Was: CHECK (shared, rule) Issue warns "a card reader on 22 AWG stops at 250 ft" for six AD34 doors (B115-B117/BT1 at ~365-375 ft, B204/B205 ~260 ft). The AD34 is OSDP on RS-485 with power on the 18 AWG pair (L1). 250 ft reads like the Wiegand limit; please check Verkada's AD34 sheet. Either way the gym-wing doors are a real distance flag the original never raised.
11. FIXED (Nov 13: with cables by others too, the panels and cable manager go by others) Network by others: `closet wall --network others` still gives EDC the fiber enclosure, patch panel and cable manager (by EDC); I set 9 boxes `--by others` by hand. With network by others, rack gear should all be by others.
12. FIXED (Nov 13: cable type --by others) No "cabling by others" switch for a job. Here JCT pulls every cable; the BOM still lists L1/L3/L4/L6/E1/A1 runs as if EDC buys them. Want a Project or cable-type "by others" flag that keeps them on the Cable Schedule but off the BOM's buy list.
13. OPEN No "Future phase / not in contract" status. The old drawing shows 20 later-phase wireless openings (purple). Plot statuses are New / Existing / Relocate / Remove only, so I left them off and said so in a note per floor. AutoCAD/Revit phases have "Future".
14. FIXED (Nov 13: riser backbone edit --existing on) Backbones can't be marked existing / by others (`riser backbone edit` has no --by); the riser prints "(1) A1" new backbones between IDFs that already exist on the District network.
15. NOTE `typical new --wiring` from a spec copied out of a library Typical puts the spec's "Ingress:/Egress:/Fire Alarm Condition:" paragraphs into Notes, not into the Door Operation fields, and leaves the default cable TBD for a no-cable wireless door. I split them with `typical edit`. `spec from` / `typical new --wiring` should round-trip operation and default cable.
16. NOTE `typical edit --patch` reordering parts rows does not move the elevation's key markers (they follow the spec's part order); the key then names the wrong part on the drawing. Reordered the spec instead. Patch should refuse or renumber.
17. NOTE Notes block auto-placed over the north arrow on B03 (moved it with moveNotes). Auto placement should avoid the north arrow.
18. NOTE Radio reach: M4's PIM400-485 printed Plot's 30 ft starting figure (not the 200 ft RADIO_REACH has) until its Typical parts row carried maker "Schlage" and part "PIM400-485"; the library M4 row has only words. Set 200 ft on all 19 by hand first.
19. NOTE Battery 12 V 7 Ah under the AL600 prints TBD maker/part on the BOM.
20. NOTE The wireless lock elevation (C1/C2) draws no lock art, only key circles on a blank door.

## Design findings for the job (not Plot bugs)
- INCM-2: the scope brief puts it at the 110A/110B entry; the old drawing draws it beside 032B. Placed at the drawing's spot, linked to door 110A (Typical A3).
- 032B has no reader symbol on the old drawing (only the intercom); placed beside INCM-2.
- Six wired doors run 260-375 ft to their IDF (see 10).
- Plot's issued set adds what the original lacks: 26 pages (cover, legend with cable types, drawing list, riser, 3 wall layouts, enclosure schedule, BOM, board schedule, 3 panel layouts with termination schedules and power budget, 2-page door schedule with each wireless door's PIM, intercom schedule, 6 typical details).

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- Desk saved the job on open: Notes moved on B01 (26.7,0.8 -> 1.3,18.0) and B02 (x 26.7 -> 1.3), tagKept written on every Device, selection cleared.
- B02 after that save: desk draws Notes top left (stored spot), Issue still prints them bottom left. Same file, two places.

## Hub re-issue on #33 at a9e40d0 (Nov 3, after PR #147)
- Removed the Other Items workarounds that #147 now counts itself: door licenses (bi1), desk station licenses (bi2), iPad and stand (bi3, bi4), AL600 (bi9). Set `schedule licenses 10` so the generated lines buy the 10-year terms the workaround had (LIC-AC-10Y-CAP x90, LIC-TD-10Y-CAP x3, LIC-TX-10Y-CAP x2). Kept trim plates, rain hoods, cards and fobs (not generated). BOM fits one page (G07). Re-issued, 26 pages.

## Nov 9 audit fixes (fixer C, wfix build)
Backup: scratchpad/fixbak/Hillsdale GGW/.
- Item 1, the AC12 regression: fixed in the wfix build (an AC12 whose Location names a closet stays closet gear). No job change. The 8 "AC12 at its door" warnings are gone.
- Item 3 / gap 12, cabling by others (scope brief "Not included: Wiring, conduit, and wiremold"): `cable edit "Hillsdale GGW" all --by others`. L1/L3/L4/L6/E1/A1 are off the BOM and still on the Cable Schedule.
- Item 5 / gap 14, backbones between existing IDFs: `riser backbone edit "Hillsdale GGW" --from "IDF 2" --to "IDF 1" --existing on`, and the same for IDF 3. C01 now says "Backbone: (1) A1, Existing (By Others)".
- Item 6: `bom add "Hillsdale GGW" --item Misc --part MISC-AC-PARTS --qty 3 --description "Mounting hardware / installation equipment" --system "Access Control"` (ac-calc-v212 BOM: MISC-AC-PARTS x3).
- Item 4 / gap 13, the 20 later-phase openings (scope brief: 15 on floor 1, 5 on floor 2; ac-design p.1-2 EXTRA_L_*): read each purple EXTRA symbol's center with `plan text ac-design-100126.pdf --page 1|2 --strokes --color 7030a0 --job "Hillsdale GGW" --sheet B01|B02` (the plans sit lined up by paper). Paired each symbol with its EXTRA_L label, then `device add "Hillsdale GGW" --from hill-future-add.json` (block CR, Typical C1, oldTag EXTRA_L_n) -> CR-1-48..62 and CR-2-31..35. Then `device status ... future`. The BOM lists them apart, under "Future (Phase 2) Devices, not in this contract" (C1 x20); licenses stay 90. B01/B02 note 7 reworded: they are now shown, screened with an F.
- Issued: 26 pages, 7 warnings. B01, C01 and G07 rendered.
Warnings left:
- 6 AD34 runs over 250 ft (CR-1-40/41/42/47, CR-2-27/28): real design findings (gap 10 CHECKED). Draw the routes or land the doors on a nearer panel: for Isaiah.
- "2 Devices are Unplaced: DS-1-01, DS-1-02": the scope says the stations go "where requested", so there is nowhere to place them yet. For Isaiah.
Left:
- Item 2, visitor-calc.xlsm (iPad, stand, LIC-WP, printer, labels): may be a separate quote, so it is for Isaiah or the PM.
- Code: item 7 (the DS iPad is in the Devices count but not in Parts), item 8 (bubble text clipped, "A1,L"), gap 20 (no lock art), AC43 printed as "AC43" where the calc buys AC43-HW-NA, ACC-BAT-4AH described as 4.5 Ah. BT126 x6 for the AL600s is correct, but it is cost the quote never carried (for Isaiah).
- Gap 11 (network by others: rack gear still EDC's) is unchanged.

## Nov 9 design fixes
Backup: scratchpad/fixbak/design/Hillsdale GGW/. CLI: scratchpad/w33 (PR #33 head).
- Six AD34 reader runs past 250 ft (CR-1-40 375, CR-1-41 365, CR-1-42 370, CR-1-47 270 to IDF 1; CR-2-27 260, CR-2-28 265 to IDF 2). Call: heavier reader cable on those six doors, nothing moved.
  - Why not a move: the scope brief (Oct 1 2026) says "Hardwired openings connect to the controller at the IDF on that floor" and fixes controllers and licenses per IDF (47/30/13). No other IDF is nearer either: B115-B117 are at the far east gym wing and the IDFs stack at the north core on every floor; SA-1A is at the far west.
  - Why 18 AWG: Verkada's wire guide (Recommended Wires for Access Controllers, the rule Plot's check uses, gap 10) rates a reader 250 ft on 22 AWG, 300 ft on 20 AWG, 500 ft on 18 AWG. The longest run is 375 ft. Cabling is by others (JCT), so the BOM does not change.
  - Commands: `cable add "Hillsdale GGW" --code L1H --description "18AWG – 1P, 18AWG – 2C, Shielded" --application "Card Reader (OSDP, RS-485), Long Run" --installation "Plenum, Indoor" --by others`. New Typical A4, a copy of A1 with the reader cable L1H (`spec from ... A1`, cable code L1 -> L1H, a "Long Reader Run" note, `typical new --kind door --family A --wiring hil-A4.json --subtitle "Verkada Door, Electric Strike, No REX, Long Reader Run (18 AWG)" ...`, parts rows copied from A1 with `typical edit A4 --patch` so the GRI 4460A still counts). `device set "Hillsdale GGW" CR-1-40 CR-1-41 CR-1-42 CR-1-47 CR-2-27 CR-2-28 --typical A4`. B01 note 10 and B02 note 8 tell the cabling contractor.
  - No part number typed for L1H: by others, and Plot's L1 has none either.
- DS-1-01, DS-1-02 Unplaced. Call: both placed in Main Office 110 (ac-design-100126.pdf p.1 labels the room, beside the 110A/110B entry where INCM-2 calls), `device move ... --sheet B01 --to 9.95,12.3` and `10.3,12.3`, Location "Main Office 110, or where the District asks", B01 note 9: the scope installs them where requested, confirm each spot with the District.
- BOM as sold: AC62 x1, AC43 x2, AC12 x8, AL600ULACM x3, GRI 4460A x19, LIC-AC-10Y-CAP 88 + 2 = 90, LIC-TD x3, LIC-TX x2. No controller or license moved.
- Issued "George G. White Middle School.pdf": 26 pages, 0 warnings, `plot check` passes. A4 prints on L02. Looked at B01, B02.

## Nov 9 look fixes
Backup: scratchpad/fixbak/look/Hillsdale GGW/. CLI: scratchpad/w33. Pictures: scratchpad/lookA/hil-*.png.
- Background almost invisible (high): `sheet display "Hillsdale GGW" all --tone color` (opacity stays 100). The architect's lines are thin; Faded screened them to nothing. In Color the walls print black and room names read on B01, B02 and B03; bubbles still stand out.
- B01 packed bubbles (medium): all 74 tags pinned by hand in one undo step (`plot act ... --actions hil-act.json`, `setDeviceTag`), same search as Davion. No two bubbles touch now, the live ones are clear of the grey future ones, none sits on the IDF 1 label. Devices did not move.
- B01 leftover "ENLARGED SECTION - AREA OF WORK" title strip: hidden (`shape wipeout "Hillsdale GGW" B01 --box 6.9,0.2,3.7,1.02 --color paper`).
- B03 note box in the roof (medium): the empty lower roof cropped off (`sheet plan "Hillsdale GGW" B03 --crop 306,342,1818,966`), the plan moved down 3.3 in with its Devices and IDF 3 label (`movePlan`), Notes frame moved to clear paper under it (`moveNotes` to 1.6,17.9). Devices checked on their doors after.
- Left: no cable routes drawn (the original's coloured routes). Drawing pathways changes cable lengths, which this pass must not touch. Two grey future readers on B02 (CR-2-31, CR-2-32) sit off the cropped plan to the west; not moved (not in the look report, and their spot is a design call).
- Left, code: grey future bubbles at full size, "L1+2" / "A1,L" overflowing bubble cells.
- Issued "George G. White Middle School.pdf": 26 pages, 0 warnings before and after, `plot check` passes.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- Plan tone: `sheet display "Hillsdale GGW" all --tone faded --contrast auto --opacity 100` (B01 35, B02 38, B03 49). The plans were in Color and printed full black; they now print the standard gray with the Devices on top.
- Far pins: `device tag "Hillsdale GGW" CR-1-05 CR-1-06 PIM-1-04 IC-1-01 --back` (each was 1.4 to 2.4 in from its symbol). Plot places them beside their doors now.
- Issued `George G. White Middle School.pdf`: 27 pages, 0 warnings. Looked at pages 4, 5, 6.
- Left: the gray plan is light on B02/B03 where the architect's lines are thin (the first look pass called the old faded plan "almost invisible"; this one is darker than that, contrast 38-49, but if it reads too pale on paper, Color at opacity 60-70 is the other choice). Bubble size for a 1" = 30' plan, "--" cells, doors on the LAN bar, Legend columns: code. IC-1-01's leader still grazes CR-1-07.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

Backup of the .plt before the first change: scratchpad fixbak/look6b/Hillsdale GGW/.

- B02, two future-lock bubbles outside the building (CR-2-31, CR-2-32). Cause found: all 20 future locks (CR-1-48 to 62 on B01, CR-2-31 to 35 on B02) were placed from `plan text --job --sheet`, which lined the original up "by paper" (0.015152 in per point, offset -1.6364,-0.5455). The plans on these Sheets sit elsewhere (B01 box -2.61,-3.057 at 0.016355 in per point; B02 box 3.141,-1.224 at 0.017326), so every future lock stood off its door: about 2 in on B01, 6 in on B02, and two fell off the plan. Check: CR-2-01 (door 201) sits exactly where the Sheet's own plan box puts the original's blue dot.
- Fix: each of the 20 moved to its EXTRA_L symbol's spot through the Sheet's plan box, `device move "Hillsdale GGW" <tag> --to x,y` (old and new spots are in scratchpad kp/hil-moves.json; for example CR-2-31 5.289,6.375 to 11.06,6.689; CR-2-32 to 12.657,6.183; CR-2-35 to 19.012,9.921; CR-1-48 to 15.329,4.156). Looked at B01 and B02 beside the original: EXTRA_L_25 at Storage S-3, EXTRA_L_26 at door 216B by IDF 2, EXTRA_L_16 at Storage S-1 by door 101, EXTRA_L_1 by the IDF 1 panel, EXTRA_L_18 at the elevator room.
- Three bubbles pinned clear after the move: `device tag CR-2-31 --at 1.67,0.61` (off PIM-2-01), `CR-1-60 --at 0.82,-0.67` (off CR-1-44), `CR-1-48 --at 0.61,0.79` (off the ACP tag range).
- Future locks carry no cable or closet facts, so no schedule, length or BOM line moved.
- Code side, to report: `plan text --job --sheet` says "linedUpBy paper" when it finds no shared words, and the spots it gives are wrong on any Sheet whose plan was cropped or moved; it should use the Sheet's plan box.
- Re-issue: `George G. White Middle School.pdf`, 23 pages, 5 warnings: three walls marked existing (known) and two new: "ACP-1-03, ACP-1-04, CR-1-48 sit on one spot on B01" and "ACP-2-03, ACP-2-04, CR-2-32 sit on one spot on B02". The two future locks are the IDF room doors, and the panels were drawn at the same doors; the CR-1-48 bubble is pinned clear (0.61,0.79); the CR-2-32 bubble is where Plot put it. Left as is: to clear the note, slide the two panels into their rooms once the wall they hang on is known (not guessed here).

## Nov 10 content check (checker A)
Backup: scratchpad/fixbak/content/Hillsdale GGW/. Read against scope-brief-100126.pdf (door schedule, pages 3 to 6), ac-calc-v212.xlsm (Bill of Materials) and ac-design-100126.pdf.
- All 90 openings checked by script, door by door: name, floor, type (hardwired, wireless lock, wireless exit), IDF and PIM400 number (kept as each PIM's old tag): 0 mismatches. Counts by floor 13/4/2 hardwired, 26/26/11 locks, 8 exits, PIMs 9/7/3. Controllers per IDF (AC62 + 4 AC12; AC43 + 3 AC12; AC43 + 1 AC12), AL600ULACM x3, batteries, TD53 x3 with trim and hood, iPads and stands x2, licenses 90/3/2 (10-year), cards, fobs, 4460A x19, MISC x3: match the calc and the scope.
- Site line read "Hillsdale Public Schools". scope-brief p.1: "Hillsdale School District · 120 Magnolia Avenue". Fix: `sheet title "Hillsdale GGW" A01 --field site --value "Hillsdale School District"`.
- Note 4 on B01, B02, B03 said the door contractor furnishes the PIM400 modules. scope-brief p.2 lists them under "Not included" and names only readers, wireless locks and door hardware under "Furnished by the door contractor". Note now: "...The 19 PIM400-485 modules are by others, not in EDC's scope; EDC connects them at the IDFs..." (`sheet notes <sheet> --edit 4`).
- Re-issued George G. White Middle School.pdf: 23 pages, the same 5 warnings as before (two one-spot notes at the IDF doors, three existing walls), `job check` passes.
- OPEN: the 4460A row reads "Door Position Switch, Recessed, 3/4 in"; the calc says "DPI / HD Door Position Contact (GRI 4460A)". The words come from the Typical's row; the part number is right.
- OPEN: cover date 11/03/26, Revision 0 "Issued for Review"; the originals are dated October 1, 2026 (scope) and 9-30-2026 REV C (design). A choice for the hub.
- Code (logged): AC43 prints without the calc's "-HW-NA"; ACC-BAT-4AH described as 4.5 Ah.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotA/Hillsdale GGW/. Build 94016b4d. From audit-nov9/look11/spot-A.md.
- LPS-2-01 and LPS-3-01 "feed nothing": kept. scope-brief-100126.pdf: "Three AL600ULACM power supplies, one at each IDF"; the Equipment by IDF table gives each IDF one AL600ULACM as its Power; ac-design-100126.pdf tags IDF-2-AL600 and IDF-3-AL600. They are in the source, so they stay on the walls, the Enclosure Schedule and the Bill of Materials.
- Gateway rows "Separate 12 VDC supply" named nowhere: the words in the Cable Schedule are Plot's (gray cell). Named on M01 instead, `typical edit "Hillsdale GGW" M1 --note ...` (note 5): the first PIM on a panel takes power from the panel's reader port; each chained PIM takes 12 VDC from the AL600ULACM at its IDF (LPS-1-01, LPS-2-01, LPS-3-01). ASSUMED from the source, not stated in it word for word: the brief makes the AL600ULACM "the power supply for that floor", the gateway cable in the design carries an 18-2 power pair, and at IDF 2 and IDF 3 the AC43s power their locks wet, so nothing else there needs the supply. For the designer to confirm.
- Re-issued George G. White Middle School.pdf, 23 pages, 5 warnings (two one-spot notices on B01/B02 and three "wall marked existing, no layout" notices: standing). job check ok (all checks true). Cable Schedule identical (92 rows, 15,587 ft).
- Left as code: LPS-2-01 and LPS-3-01 have no Panel Type, no layout drawing and no Power Supply Board Schedule row (they are boxes added with `gear add`; no command wires an added supply to a gateway); H02 Power Budget for the AC12 "Feeds: Nothing yet, 0 mA"; the "Separate 12 VDC supply" words themselves; ACP rows with no To end; "A1,L" bubbles; "Where: ACP-1-01"; "The intercom controls it"; AC12/AC42/AC62 words on L01/L02.

## Nov 10 riser thread items (PR #331)
Backup: scratchpad/fixbak/riser331/Hillsdale GGW/. CLI: w33 at c3666168.
- Location filled on 129 of the 130 Devices that had none (gap 2 said no room names could be read). Read by eye from ac-design-100126.pdf pages 1 to 3 (the architect's raster under EDC's marks, cut into tiles at 150 dpi) and, where EDC's tags cover a label, from the clean background (work/bg-clean.pdf). Each door takes the room name and number the architect prints for its door number: 101 "Digital / Graphic Design 101", 102 "Existing SCSE 102", 110A/110B "Main Office 110", 111 "Waiting 111", 027A/027B "Gymnasium 027", B110A to B110D "Multi-Purpose B110", B112 "Music Classroom B112A", 208 "Open 208", 216C "Media Center 216", 300 "Prep Room 300", and so on. `device set "Hillsdale GGW" <tags> --location "<name>"`, 109 commands; the map is scratchpad/hil/map.py.
- Doors with no room of their own take the corridor or stair the plan names: 032A/032B/032C and IC-1-01 "Corr. 032", 034B "Corr. 034", NIC "Corr. 035", B109 "Corr. B109", B115 "Corr. B115", SA-1A "Stair SA-1", SE-2A "Stair SE-2".
- PIM400s: the corridor label beside each star where one is printed (PIM-1-01 Corr. 034, 1-02 Corr. 035, 1-05 Corr. 032, 1-07 Corr. B103, 1-08 Corr. B109, 1-09 Corr. B115, 2-01 Corridor 225, 2-02 Corridor 224, 2-03 Corridor 222, 2-04 Corridor 223, 2-06 Corr. B206, 3-01 Corridor 318, 3-02 Corridor 316, 3-03 Corridor 317). EDC's PICK where no corridor number is printed near the star: "Corridor outside Storage 116" (PIM-1-03), "outside Stair SA-1" (PIM-1-04), "outside Classroom 112" (PIM-1-06), "outside Classroom 214" (PIM-2-05), "outside S.G.I. B203" (PIM-2-07): the nearest labelled room, not a corridor number.
- Later-phase openings (EXTRA_L): 19 of 20 named from the room at each X (Storage S-1, Mech. M-1, Jan. Cl. JC-1, Conference Room 119, Unisex Toilet B104, Janitor's Closet JC-4 ...). Softer reads: EXTRA_L_1 "Classroom 115" (the X sits on door bubble 115B), EXTRA_L_26 "Media Center 216" (door bubble 216B), EXTRA_L_30 "Clo., Corridor 222" (the closet's number box is empty).
- Left blank: CR-1-54 (EXTRA_L_11, the storage room beside Boy's Toilet BT-1). Its label could not be read with confidence (it reads like "Storage S-2", which is already the room at EXTRA_L_14).
- Note: 110C is "Copy Area 110D" (the room its door opens into); 032B and INCM-2 are at the Main Office 110 entry but carry corridor 032's number.
- Re-issued George G. White Middle School.pdf: 24 pages (was 23: the longer Location words made one schedule run to another page), the same 5 warnings, `job check` passes.
