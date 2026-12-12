# Look pass 4, helper A (Nov 9, build fd7d7cc2)

Nine jobs. Looks only, read-only. Worked from copies of each job's main PDF taken at 23:50 UTC (PDFs stamped 23:46 to 23:47).

Bar: Schneider's SE-011, as measured in my third pass (plan about half the sheet, 0.55 in bubbles, small black line symbols, one riser sheet for all floors, drawn wall elevations, schedules two thirds of a sheet). I did not render SE-011 again this pass and did not open the ClickUp originals.

Not checked: horn aim (none of my nine jobs has a horn on a plan); the detail and typical sheets (looked at as thumbnails only). Known items left out as told: the missing plan on Camden and the three satellites, frame line under note boxes, TO MDF over labels.

Pictures are in `img/` with the prefix `A-`. Side: job = fixable with the CLI or the job's data; code = how Plot draws.

## Davion: EQUAL

Third-pass faults:
- IDF label over symbols (B01, office wing): STILL. "IDF (Electric Room 144)" covers the ACP symbol and part of a camera symbol; the letters "Ro" of "Room" are hidden behind the ACP mark.
- K01 Intercom Schedule, one row on its own sheet: STILL. The short-schedule merge did not take it.
- G02 tables under the wall layout smaller than the tables under the rack: STILL.
- "A1,L" overflow: FIXED (the left cell is wider, the text fits). "(2)A1" on VS-1-01 fits but touches the ring.

New: DS-1-01 prints as a plain circle with the name only, beside split bubbles. That is the new no-cable style and it reads fine. A thin empty double-line bar sits at the top of B01 above grid E to H (part of the source plan, low).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Office wing | IDF label covers the ACP symbol and a camera symbol. | code | low | floor plan engine | A-davion-1.png |
| 20 (K01) | Whole sheet | One-row Intercom Schedule alone on a sheet. | code | low | schedules and tables | |
| 11 (G02) | Under the wall layout | Tables are smaller text than the rack's tables on the same sheet. | code | low | wall and panel layouts | |

## Cape May PD: EQUAL (was WORSE)

Third-pass faults:
- C02 riser sheet 90% blank: FIXED. The riser is one sheet (C01), all three floors on it.
- 23 ACP boxes in one column: FIXED. Three columns of eight, eight and seven; the closet sits in the middle of the 1st Floor band.
- "L1+2" overflow on reader bubbles: FIXED (fits inside the wider cell).
- PB bubbles with "--": FIXED (PB-1-01 to 06 print "I4" alone under the name).
- G02 tables under the wall layout about 4.5 pt against 6.5 pt under the rack: STILL.
- Symbols about 0.12 in: STILL, low.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 12 (G02) | Under the wall layout | Key, Current and Terminations tables are about 4.5 pt; the rack's tables on the same sheet are about 6.5 pt. The Current table runs 30 rows at that size. | code | medium | wall and panel layouts | |
| 4 (B01) | MDF (I.T./Phone 106) | New: the 23 ACP symbols are tiled as a solid 4 by 6 block of "ACP" boxes beside the MDF label, with no tags. It reads as a black slab on the plan; one mark with "(23)" would say the same. | code | low | floor plan engine | A-cape-may-pd-1.png |
| 4 (B01) | Symbols | About 0.12 in, smaller than Davion's. | code | low | symbols and legend | A-cape-may-pd-1.png |

The riser was the one thing between this job and EQUAL, and it is fixed (A-cape-may-pd-2.png).

## Avon: WORSE

Third-pass faults:
- Dark aerial backdrop: FIXED in part. Photo 70 makes it a light gray; tags and the green gateway circles read well. STILL a blurry fire-plan photo: grid letters (A1 to M8), "Playground", "Lincoln Ln." and the fire-plan numbers show through.
- Lock bubbles with "--": FIXED (all locks print the name over "C1" or "C2").
- Bubbles about 0.38 in, symbols about 0.13 in: STILL.
- C01 left 60% of the 1st and Ground bands empty: STILL.
- C01 closet on "2nd Floor" holds ACP-3-xx and GW-3-xx tags: STILL.
- C02 one column of three icons: STILL.
- D01 Patching Schedule, 3 rows on its own sheet: STILL. G01 has a blank bottom half.
- A02 Cable Types lists only L6 with no manufacturer; the Cable Schedule also uses A1: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4-6 (B01-B03) | Backdrop | Blurry fire-plan photo with its grid letters, street names and numbered fire symbols showing through. Lighter than before, still not a line plan. | job | medium | plan tone | A-avon-1.png |
| 4-6 | Whole plan | Bubbles about 0.38 in, symbols about 0.13 in in a white halo. | code | low | plan tags and bubbles | A-avon-1.png |
| 7 (C01) | 1st and Ground bands | Left 60% of two of three bands is empty. | code | low | risers | A-avon-2.png |
| 7 (C01) | MDF | Floor-3 tags in the band labelled 2nd Floor. | job | low | job data (hub) | A-avon-2.png |
| 8 (C02) | Whole sheet | One column of three icons under a full-width LAN bar. | code | low | system diagram | |
| 9 (D01) | Whole sheet | Three rows alone on a sheet. | code | low | schedules and tables | |
| 2 (A02) | Cable Types | Only L6, no manufacturer; A1 is missing. | job | low | job data (hub) | |

## CPC High Point: WORSE

Third-pass faults:
- B02 to B04 walls hairline pale: FIXED. Walls are a mid-gray double line now and the building reads at print size.
- No room names or door numbers on B02 to B04: STILL (the source plan has none).
- B02 plan in the middle 45% of the sheet, notes far off in the top-left corner: STILL.
- C01 Campus Backbone Riser a strip across the top, bottom 75% blank: STILL.
- G02, G03 "Existing Conditions" wall layouts as narrow columns of tables: STILL.
- "U4,E1" overflow: FIXED (fits, tight). LENS-1-01 "--": FIXED (prints "X5" alone).
- Bubbles about 0.38 in: STILL, low.
- B01 aerial to the frame both sides: STILL (about 0.2 in of margin each side).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 9 (C01) | Whole sheet | Three closet boxes in one row at the top; the rest is blank. It could share C02. | code | medium | risers | A-cpc-high-point-2.png |
| 14, 15 (G02, G03) | Whole sheet | Unsurveyed walls print as a 4 in column of tables (G02) or two columns in the top half (G03); no drawing, two thirds blank. | job (no survey), code (table layout) | medium | wall and panel layouts | |
| 5 (B02) | Whole sheet | Plan uses the middle half of the sheet; five devices sit in one room and the rest of the building is bare. No room names. | job | medium | floor plan engine | A-cpc-high-point-1.png |
| 5 (B02) | MDF room | New: five symbols and four bubbles. The second "document" mark (a LENS expansion) has no tag. | job | low | plan tags and bubbles | |
| 5 (B02) | MDF label | New, low: "MDF (Admin Building)" is bold navy at about twice the height of any other text on the plan. | code | low | floor plan engine | |
| 5-8 | Bubbles | About 0.38 in. | code | low | plan tags and bubbles | |
| 4 (B01) | Aerial | Runs almost frame to frame. | job | low | plan tone | |

## Calvary Old Bridge: WORSE

Third-pass faults:
- B02 backdrop a tilted, blurry, scribbled sketch on an aerial: STILL.
- B01 "PROOF" watermark, "k-Up/Drop-Off" cut, picture 45% of the sheet width: STILL.
- B01 two bubble styles, pale existing symbols: STILL. Existing devices are plain name-only circles with pale gray marks; C-1-09 to C-1-11 are split bubbles.
- B02 cones large and strong, past the picture edge: STILL. They are colored by camera model now (teal, red-brown, blue, green, tan), which adds five strong colors over the sketch; C-1-08 and C-1-07 run into the white sheet.
- B01 cones on 3 of about 15 cameras: STILL.
- G02 "Wall Layout MDF, Existing Conditions" as a narrow column of tables: STILL.
- A01 key map a thumbnail: FIXED (about 1.3 in tall now).
- B02 bubbles about 0.3 in: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | Backdrop | Tilted, blurry scan of a marked-up sketch (handwriting, marker scribbles, highlighter) on an aerial. | job | high | plan tone | A-calvary-old-bridge-1.png |
| 4 (B01) | Backdrop | "PROOF" watermark across the plan; "k-Up/Drop-Off" cut at the edge; 45% of the sheet width. | job | medium | plan tone | A-calvary-old-bridge-2.png |
| 4 (B01) | Bubbles | Two bubble styles on one sheet; existing symbols are pale gray on a pale photo. | code | medium | plan tags and bubbles | A-calvary-old-bridge-2.png |
| 5 (B02) | Cones | Five strong cone colors hide the sketch; two run past the picture. | job (range), code (no clip, strength) | medium | floor plan engine | A-calvary-old-bridge-1.png |
| 10 (G02) | Whole sheet | Narrow column of tables on a blank sheet. | job, code | medium | wall and panel layouts | |
| 4 (B01) | Cones | Only the three new cameras have cones. | job | low | floor plan engine | |
| 5 (B02) | Bubbles | About 0.3 in. | code | low | plan tags and bubbles | |

## Camden Academy: WORSE (missing plan only)

Third-pass faults:
- No site plan: STILL (known).
- Scale 1" = 20'-0" in the title block with nothing drawn to scale: STILL. The north arrow is gone: FIXED.
- D01 and N01 two rows each alone: FIXED for N01 (Camera Schedule is on G01). STILL for D01 Patching Schedule (two rows on its own sheet).
- Callout arrowhead on the SOL symbol: STILL. SOL-1-01 "--": FIXED (prints "M1" alone).
- No system diagram, cell cameras on a LAN bar: FIXED. C01 draws the cameras on a dashed line to a Cellular Network cloud.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 6 (D01) | Whole sheet | Two-row Patching Schedule alone on a sheet. | code | low | schedules and tables | |
| 5 (C01) | Labels | New: the labels are about 5 pt and the cloud is small; the same diagram on Cape May Public Works has 8 pt labels and a cloud twice the size. | code | low | system diagram | A-cape-may-public-works-1.png |
| 4 (B01) | Title block | Scale stated on a sheet with no plan. | job | low | cover and title block | A-camden-academy-1.png |
| 4 (B01) | Pole | Callout arrowhead lands on the SOL symbol. | code | low | plan tags and bubbles | |

But for the missing plan this set would be EQUAL.

## Cape May Community Center, Welcome Center, Public Works: WORSE (missing plan only)

Third-pass faults:
- No plan sheet; "Unplaced" in the Cable Schedule: STILL (known). Public Works no longer prints "Unplaced"; its Bill of Materials says "1 not on a plan".
- C01 one icon on a full sheet: STILL, low.
- Public Works LTE camera on a LAN bar: FIXED (dashed line to a Cellular Network cloud).
- Public Works Bill of Materials and Camera Schedule a sheet each: FIXED (both on G01; the set is six sheets).
- Community, Welcome D01 Patching Schedule alone (10 and 5 rows): STILL.
- Symbol names are bare model numbers: STILL.

| Job | Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|---|
| Community, Welcome | 5 (D01) | Whole sheet | Patching Schedule of 10 or 5 rows alone on a sheet while G02 has room. | code | low | schedules and tables | A-cape-may-community-center-1.png |
| all three | 4 (C01) | Whole sheet | One camera icon on a full sheet. | code | low | system diagram | A-cape-may-public-works-1.png |
| all three | 2 (A02) | Symbols | Model numbers as symbol names. | job | low | symbols and legend | |
| Public Works | 2 (A02) | Abbreviations | New, low: lists CR, DC and GB on a one-camera job. | code | low | symbols and legend | |

But for the missing plan each of the three would be EQUAL.

## One line per job

- Avon: WORSE, 7 faults (0 high), top fault: plan backdrop is a blurry fire-plan photo.
- CPC High Point: WORSE, 7 faults (0 high), top fault: campus riser is a strip on a blank sheet and unsurveyed walls are bare table columns.
- Calvary Old Bridge: WORSE, 7 faults (1 high), top fault: B02 backdrop is a scribbled, blurry sketch under strong cones.
- Camden Academy: WORSE for the missing plan only, 4 faults (0 high), top fault: two-row Patching Schedule on its own sheet.
- Cape May Community Center: WORSE for the missing plan only, 3 faults (0 high), top fault: Patching Schedule alone on a sheet.
- Cape May PD: EQUAL, 3 faults (0 high), top fault: tables under the G02 wall layout are 4.5 pt.
- Cape May Public Works: WORSE for the missing plan only, 3 faults (0 high), top fault: one icon on the system diagram sheet.
- Cape May Welcome Center: WORSE for the missing plan only, 3 faults (0 high), top fault: Patching Schedule alone on a sheet.
- Davion: EQUAL, 3 faults (0 high), top fault: IDF label covers the ACP symbol.

WORSE jobs that would be EQUAL with only a clean backdrop: Avon. Calvary would not quite: with clean pictures on B01 and B02 it still has two bubble styles on B01 and the G02 table column (both medium). CPC would not: its backdrop is now readable and its faults are the riser, the wall layouts and the small plan.

## Faults that repeat, by owning area, most common first

1. Schedules and tables (5 jobs: Avon, Camden, Community, Welcome, Davion): D01 Patching Schedule of 2 to 10 rows and K01 Intercom Schedule of one row still take a whole sheet. The merge caught N01 and the Bill of Materials but not D01 or K01. Code, low.
2. System diagram (5 jobs: three satellites, Avon, Camden): one icon or one column on a full sheet; Camden's labels smaller than Public Works'. Code, low.
3. Plan tags and bubbles (4 jobs: Avon, CPC, Calvary, Camden): bubbles 0.3 to 0.38 in against Schneider's 0.55 in; two bubble styles on Calvary B01; an untagged symbol on CPC B02. Code, low to medium.
4. Wall and panel layouts (4 jobs: CPC, Calvary, PD, Davion): unsurveyed walls as a narrow table column on a blank sheet (CPC, Calvary); tables under a wall layout smaller than the rack's (PD, Davion). Code, medium.
5. Floor plan engine (4 jobs: Calvary, CPC, PD, Davion): cones too strong and past the picture (Calvary); plan small on the sheet (CPC); closet label over symbols (Davion); 23 panel symbols tiled as a block (PD).
6. Plan tone (3 jobs: Calvary, Avon, CPC): poor source pictures (Calvary sketch and watermark, Avon fire-plan photo); CPC aerial to the frame. Job side.
7. Risers (2 jobs: CPC, Avon): campus riser a strip on a blank sheet; Avon's lower bands empty. Code.
8. Symbols and legend (2 groups: PD, satellites): 0.12 in symbols; model numbers as names; unused abbreviations.
9. Job data (hub) (Avon): thin cable types, floor-3 tags on the 2nd Floor.
10. Cover and title block (Camden): scale on a sheet with no plan.

Fixed since the third pass, across these jobs: "--" cells (Avon, PD, CPC, Camden), code overflow (PD, CPC, Davion), PD riser, CPC wall weight, cell cameras on a LAN bar (Camden, Public Works), short N01 and Bill of Materials sheets (Camden, Public Works), Calvary key map, Avon tone.
