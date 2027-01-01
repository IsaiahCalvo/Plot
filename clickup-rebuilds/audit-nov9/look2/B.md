# Look pass 2, helper B (Nov 9, build f718e8d)

Ten jobs. Looks only. Worked from copies of each job's main PDF taken at 21:55 UTC on Nov 9 (files stamped 21:52-21:53). Page numbers are Plot's sheet-in-set numbers. Pictures are in `img/`.

How I compared: against Schneider's SE-011 pages (`handoff/schneider-compare-nov9/se-011-pages.png`) by eye, and against the originals through the first-pass notes in `look/A.md` and `look/B.md`. I did not re-open the original files this pass, so "vs original" rests on the first pass plus what changed since.

Side: job = fixable with the CLI (placement, crop, backdrop, picture, text). code = how Plot draws.

## Englewood Parks

First-pass gaps:
- Inset covers the main aerial, label cut at inset edge (p5): FIXED. Inset now sits beside the aerial.
- Aerials washed pale: FIXED. Color aerials with a light tone.
- Rink interior cameras on a blank roof, no photo per camera: STILL.
- Empty "Existing conditions" wall pages with "Plot" in the text: wording FIXED, empty dashed boxes STILL (p20-25, five of six wall sheets).
- Original deck appended, "of 36" on 42 pages: FIXED (37 of 37).
- Note box on the aerial (p4): FIXED.
- No date or revision on the cover: FIXED.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 15 (C06) | whole sheet | System diagram is small and sits mid-sheet with 60% of the sheet blank. Label text is about 3 pt on 11x17 and cannot be read. Schneider's diagram fills the sheet with readable labels. | code | medium | englewood-parks-1.png |
| 15 (C06) | right | "SOL" (solar power) stands alone with no line to anything. The camera list ends "and 6 more". | code | medium | englewood-parks-1.png |
| 11 (C02), 10, 12-14 | gear boxes | Gear names do not fit their boxes: "NetWaySP8BTB PoE++ Switch" and "NetWay4E1BTWPX PoE++ Switch" touch or pass the box sides. | code | medium | englewood-parks-2.png |
| 10-14 (C01-C05) | whole sheet | Each riser is one or two closets in a middle band. Top 40% of every sheet is blank, and five sheets are used where Schneider would use one. | code | low | |
| 20-25 (G02-G07) | whole sheet | Five wall sheets are an empty dashed box plus a short table. The original has headend photos. | job | medium | |
| 4-9 | bubbles | Tag text is 4.8 pt. Hard to read at print size on the aerials. | code | medium | |
| 5 (B02) | layout | Wide blank band between the aerial and the notes. The inset is a blurry blow-up. The closet is "Snack Shop IDF" on the main view and "Snack Shop" in the inset. | job | low | |

## Fort Lee BOE

First-pass gaps:
- Color scan turned to a grey ghost, owner's hand marks read as clutter (p4, 5): STILL.
- Speaker lines as diagonals across rooms (p5): STILL.
- Bubbles on room numbers 202 and 200 (p5): STILL.
- Speaker and horn look the same: FIXED in part (blue symbols, Legend with Qty), symbols still about 2 mm.
- Scan cropped at the top ("Tom Hunter Rd" cut): STILL. Empty band under notes: FIXED.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 7 (C02) | whole sheet | System diagram: the Speakers symbol floats to the lower right with no line to the head end. Only "PA" hangs on the LAN bar. Labels about 3 pt. Most of the sheet is blank. | code | high | fort-lee-1.png |
| 5 (B02) | backdrop | The grey tone also greys the satellite photo around the plan and the hand-written street name, so the sheet looks dirty. Dark specks from the scan remain. | job | medium | fort-lee-2.jpg |
| 5 (B02) | MDF | "TO MDF" text and its arrow run through the PA-2-01 bubble area; the long diagonal passes over SPK-2-01. | job | low | fort-lee-2.jpg |

Schedules (p10 G02, p11 K01): tables share a sheet, none cut, none overlap. Good.

## Hazlet Schools

First-pass gaps:
- Grey and white rub-out blocks over room names (p5): STILL.
- White patches through walls and names (p4: "C teria / chen", Main office, Speech Room): STILL.
- Note box inside the plan over parking (p4): FIXED (moved top left).
- Plan runs past the border at top and right (p4): STILL at right ("Grades 5 & 6", "Floor Plan" cut). p5: FIXED.
- Callouts with arrows became "SEE NOTE" texts: STILL.
- Owner's large handwriting on p5: FIXED.
- MDF label box drawn with part of its frame: STILL (p4, p5).
- Speaker and horn look the same: STILL at arm's length (same grey symbol size), Legend with Qty now present.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 5 (B02) | classrooms | Blurred white blocks still sit over room names along both corridors. | job | high | hazlet-1.png |
| 4 (B01) | cafeteria, main office | White patches still cut "Cafeteria / Kitchen" and the Main office text. | job | high | hazlet-2.png |
| 12 (C06) | whole sheet | System diagram: Speakers symbol floats with no line. Head end symbol reads "PAHE". Diagram is tiny on Arch D with most of the sheet blank. | code | high | hazlet-3.png |
| 3, set | Drawing List | Sheet numbers jump from C04 to C06. There is no C05. | code | low | |
| 4, 5 | backdrop | Plans are full black on 4 and pale grey on 5. Tone differs sheet to sheet. | job | low | |
| 4, 5 | PA bubble | PA-1-01 shows "BS / --" and PA-1-02 "MR / --". | job | low | |
| 8-11 (C01-C04) | whole sheet | Four riser sheets with one small closet each, most of each sheet blank. | code | low | |
| 1 | cover | No street address under the name, only "Hazlet, NJ". | job | low | |

Schedules (p17 G05): Cable Schedule and Device Count share a sheet cleanly.

## Hillsdale GGW

First-pass gaps:
- Background almost invisible (p4): FIXED. Plan is crisp black.
- No cable routes: STILL (only short leaders).
- Bubbles packed, grey future bubbles mixed in (p4 center): STILL, better. Leaders now tie the pushed-out bubbles to their doors.
- "L1+2", "A1,L" overflow: FIXED for "L1+2". "A1,L" is tight.
- Note box in the middle of the roof (p6): FIXED.
- Top title strip cut: FIXED.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | center wing | Bubbles are large for a 1" = 30' plan on 11x17 and hide door tags and room numbers (CR-1-16/45/19/20, PIM-1-05/06). Tag text is 4.1 pt. Schneider's plan uses a bigger sheet for this density. | job (sheet size) and code | medium | hillsdale-1.png |
| 4 (B01) | DS-1-01, DS-1-02 | Bubbles with a blank lower half. Many readers show "-- / C1". | code | low | hillsdale-1.png |
| 8 (C02) | under the LAN bar | "Access Controlled Doors" hangs straight off the LAN bar. It belongs under the panels (as on Kent Place). Its label reads "20 AD34 (6) and 13 more". | code | medium | hillsdale-2.png |
| 8 (C02) | whole sheet | Labels about 3 pt. Diagram uses the middle third of the sheet. | code | medium | hillsdale-2.png |
| 2 (A02) | Cable Types | Description text runs up against the Applications column with no gap ("22AWG - 1P, 18AWG" touches "Card Reader"). | code | low | |

Riser (p7): fills the sheet, three closets in floor rows, reads well. Equal to Schneider.

## Kent Place

First-pass gaps:
- 105 speaker bubbles bury the building (p5): STILL in the core, much better elsewhere. Bubbles are smaller and each can be traced.
- Paging bubbles larger than security bubbles: FIXED.
- MDF label covers room names (p4): STILL, smaller.
- Room fills flat grey: FIXED (color fills kept).
- Key plan is an unreadable hatched box: STILL.
- Riser zone callout below the floor line (p8): FIXED.
- Revision description prints over the next row: FIXED.
- Plan uses 60% of the sheet: STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 5 (B02) | core rooms | Bubbles and speaker symbols cover room names: MDF, SECURITY, LAUNDRY, VENDING ("NDING"), LOCKER CORRIDOR. Amp bubbles AMP-1-02 to 07 stack over the MDF with crossing leaders. No zone color as on the Bogen sheet. | job (placement) and code | medium | kent-place-1.png |
| 4 (B01) | Main Lobby | C-1-52 covers the "MAIN LOBBY" name. | job | low | |
| 2 (A02) | Symbols | Amplifier and Paging head end both show an "EQ" box. The plan and the system diagram draw them as "AMP" and "PA". | code | medium | |
| 9 (C02) | whole sheet | Diagram sits in the lower half, top 40% blank, labels small for Arch D. Structure is right (head end, panels, doors under panels, speakers under amps). | code | low | kent-place-2.png |
| 28 (H01) | whole sheet | Three short tables in the top-left third of an Arch D sheet. Same as Schneider's page 36. Not worse. | - | - | |

Riser (p8), wall layouts (p16-19), schedules: equal to or better than Schneider's.

## Manchester HS

First-pass gaps:
- Plan cropped by the frame and under the notes: FIXED for the notes. Top, left and bottom still end at the frame edge with no title.
- Gateway is a tiny dot, panel a tiny mark: STILL.
- Gateway cable is a thin grey line, "TO ROOM 120" on the line: STILL.
- Lock bubbles with an empty "--" cell: STILL.
- Pale background: FIXED (readable).
- Revision description overprint: FIXED.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | gateways | Gateway symbols and the route lines are the faintest marks on the sheet. | code | medium | manchester-1.png |
| 4 (B01) | Room 120 | "TO ROOM 120" sits under the "Room 120" label on the route line. | job | low | manchester-1.png |
| 6 (C02) | whole sheet | Diagram is one column of three small symbols mid-sheet. Labels about 3 pt. | code | medium | |
| 9 (G02) | top | Empty dashed "Existing conditions" box above the tables. | job | low | |

Schedules (p8 G01): three tables share the sheet cleanly.

## Maria Varisco

First-pass gaps:
- No view cones: FIXED.
- Camera symbol lost on the aerial: FIXED in part (color symbols on a white pad, still small).
- Building names gone: FIXED.
- Note box cut into the aerial (p6): STILL.
- Note list on the photo's top edge (p4): FIXED.
- "L1+2" overflows: STILL tight.
- No legend with counts: FIXED (Legend has Qty).

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 7 (B04) | music room | Bubbles are tiny on a plan that fills the sheet. Tag text is 4.5 pt and cannot be read at print size. The one-size-per-job bubble is sized for the aerials. | code | medium | maria-varisco-1.png |
| 6 (B03) | top right | Note box is a white block over the corner of the aerial. House numbers read sideways. | job | medium | maria-varisco-2.jpg |
| 7 (B04) | backdrop | The evacuation plan keeps its red title, arrows and "YOU ARE HERE". Not toned. | job | low | maria-varisco-1.png |
| 1, all | cover, title block | No date and no revision line on the cover. Revision table empty on every sheet. | job | medium | |
| 8-10 (C01-C03) | whole sheet | Three riser sheets with one closet each. | code | low | |
| 13-15 (G01-G03) | top | Empty dashed "Existing conditions" boxes. | job | low | |
| 11 (C04) | whole sheet | Diagram small, labels about 3 pt. | code | medium | |

## Mountainside Schools

First-pass gaps:
- 70 identical white bubbles, types cannot be told apart: STILL in part. Symbols now carry letters (DPC, BE) and are line symbols, but they are grey and 2 mm. The original's color coding is still easier.
- MDF label with a symbol through it (p4): FIXED, but see below.
- Bubbles over room names: FIXED for most (110, 132, gym, media center, cafeteria are clear).
- No legend with counts: FIXED on A02. Not on the plan sheet.
- Plan uses under half the sheet (p4): STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | left of plan | "MDF (West Office)" label now floats in white space about 40 mm left of the building with no leader. | job | medium | |
| 4, 5 | devices | Door contact, expander, motion, keypad and siren are all small grey squares. | code | medium | mountainside-1.png |
| 8 (C03) | keypad | A loose "K" hangs off the lower right of the keypad symbol. Labels about 3 pt on Arch D. | code | low | mountainside-2.png |
| 6, 7 (C01, C02) | whole sheet | One small closet per sheet. | code | low | |

System diagram structure (panel on the LAN, five device kinds under it) is right.

## Noor-Ul-Iman

First-pass gaps:
- Cones three times too big, through walls: FIXED (short cones).
- Plan too pale: FIXED (grey, readable).
- "TO MDF" on the "CLOSET" label: STILL.
- Cones one pale blue: STILL.
- Plan right of center: FIXED.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | Lobby 115B | "TO MDF" text prints over the room's "CLOSET" name beside the MDF label. C-1-01 and its cone sit over the east wall dimensions. | job | low | noor-ul-iman-1.png |
| 6 (C02) | whole sheet | Diagram is a LAN bar and one camera symbol. Labels about 3 pt. | code | low | |

Riser, schedules (p9 G02 shared): clean.

## Noor-Ul-Iman Add-on

First-pass gaps:
- Aerial painted over, smeared: FIXED (clean photo).
- Note box cut into the aerial: FIXED.
- Pale cones hard to see: STILL.
- MDF label and "TO MDF" on the route lines: STILL.
- Purpose callouts gone: STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | building | All six cameras, the MDF label and the routes are bunched in about a tenth of the sheet at 1" = 40'. The label covers a third of the roof. An enlarged view of the building is missing. | job | medium | noor-ul-iman-add-on-1.jpg |
| 4 (B01) | cones | Pale teal cones nearly vanish on grass and asphalt. | code | low | noor-ul-iman-add-on-1.jpg |
| 6 (C02) | whole sheet | Same thin diagram as Noor. | code | low | |

## New-feature checks, all ten jobs

1. Shared schedule sheets: no table cut at the page foot, none overlapping. Drawing List entries match real sheets on every job. Only fault: Hazlet skips C05.
2. System Diagram: present on all ten. Faults: speakers not joined (Fort Lee, Hazlet), solar node not joined (Englewood), doors on the LAN bar (Hillsdale), loose "K" (Mountainside). Label text about 3 pt everywhere on 11x17.
3. Risers: closets in rows and floor bands are right. Multi-closet risers fill the sheet (Kent, Hillsdale). One-closet risers leave most of the sheet blank and multi-site jobs spend a sheet per site.
4. Bubbles: one size per job on every job. No bubble on top of another seen. Size is wrong for the scale on Varisco B04 (too small) and Hillsdale B01 (too big). Tag text 4.1-4.8 pt on Hillsdale, Varisco, Englewood.
5. Plan tone: grey and readable on Noor, Kent, Manchester. Full black on Hillsdale, Mountainside, Hazlet p4. Fort Lee's tone hurts the scan.
6. Line symbols and Legend Qty: present on every job. Kent's legend symbol for amp and head end does not match the plan.

## Per job

- Englewood Parks: vs original WORSE, vs Schneider WORSE, top gap: five empty wall sheets and a tiny system diagram with a loose solar node.
- Fort Lee BOE: vs original EQUAL, vs Schneider WORSE, top gap: speakers not joined on the system diagram; grey ghost scan.
- Hazlet Schools: vs original WORSE, vs Schneider WORSE, top gap: rub-out patches over room names on B01 and B02.
- Hillsdale GGW: vs original EQUAL, vs Schneider EQUAL, top gap: bubbles too big for the 11x17 plan; doors on the LAN bar.
- Kent Place: vs original BETTER, vs Schneider EQUAL, top gap: paging plan core is crowded; legend "EQ" symbol does not match the plan.
- Manchester HS: vs original EQUAL, vs Schneider EQUAL, top gap: gateways and their route are too faint.
- Maria Varisco: vs original EQUAL, vs Schneider WORSE, top gap: no date or revision; note box on B03; unreadable bubbles on B04.
- Mountainside Schools: vs original EQUAL, vs Schneider EQUAL, top gap: device kinds look alike; MDF label floats off the plan.
- Noor-Ul-Iman: vs original BETTER, vs Schneider EQUAL, top gap: "TO MDF" over the closet name.
- Noor-Ul-Iman Add-on: vs original EQUAL, vs Schneider WORSE, top gap: cameras bunched in a tenth of the sheet, no enlarged view.

## Repeating code-side gaps, most common first

1. System diagram is drawn small with about 3 pt labels and most of the sheet blank (all ten; worst on 11x17).
2. One-closet risers leave the sheet mostly blank, one sheet per site (Englewood, Hazlet, Varisco, Mountainside, Manchester, Fort Lee, both Noor).
3. System diagram nodes with no line: speakers when there is no amplifier node, solar power (Fort Lee, Hazlet, Englewood). Doors on the LAN bar (Hillsdale).
4. Bubble size does not follow plan scale: tag text under 5 pt on Hillsdale, Varisco, Englewood; too big for the plan on Hillsdale, too small on Varisco B04.
5. Device symbols are about 2 mm and grey, so kinds look alike on the plan (Mountainside, Hazlet, Fort Lee, Manchester gateways).
6. Bubbles with "--" or blank cells (Hillsdale, Manchester, Hazlet).
7. Riser gear name longer than its box (Englewood).
8. Legend symbol differs from the plan symbol for amp and head end (Kent).
9. Sheet number gap C04 to C06 (Hazlet).
10. MDF label frame drawn in part (Hazlet).
11. Legend cable table columns touch (Hillsdale).
12. Cones one pale color (both Noor).
