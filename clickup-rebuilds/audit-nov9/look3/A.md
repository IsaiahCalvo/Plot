# Look pass 3, helper A (Nov 9, build 289522a5)

Nine jobs. Looks only, read-only. Worked from copies of each job's main PDF: six taken at 23:06 UTC (PDFs stamped 23:02 to 23:03) and the three Cape May satellites copied again at 23:09 UTC after their re-issue (stamped 23:09, each now has a C01 Video System Diagram). Camden had not been re-issued by 23:10 UTC, so its verdict is on the 23:03 PDF, which has no system diagram yet.

Bar: Schneider's SE-011 only. I rendered its real pages from the 99-page PDF in the repo's references folder (cover, A02 legend, B06 plan with a zoom, C01 riser, D01 system diagram, G02 wall layout, H03 panel layout, I02 point schedule, J01 details), not just the contact sheet. What the bar looks like: the plan fills about half its sheet, bubbles are about 0.55 in with tags that sit on room names, symbols are small black line marks; the riser fills the sheet with all floors on one page; the system diagram has small labels and a lot of white; wall layouts are drawn elevations with a small current table; schedules run two thirds of a sheet.

Not checked: horn arcs (none of my nine jobs has a horn on a plan). I did not open the ClickUp originals this pass. Known items left out as told: symbols "on one spot" (CPC, Camden, Davion), horns not aimed, Camden's cell cameras on a LAN bar.

Pictures are in `img/` with the prefix `A-`. Side: job = fixable with the CLI or the job's data; code = how Plot draws.

## Davion: EQUAL

Second-pass gaps:
- B01 leaders long and crossing in the office wing: FIXED. Bubbles sit beside their symbols; four short leaders remain and none cross a bubble.
- IDF label on top of symbols: STILL. It has a full box now, but it covers a reader symbol and the end of CR-1-07's leader.
- Symbols a few pixels: FIXED (about 0.2 in, gray fill with a black outline, readable).
- Doors carry only a code bubble: STILL, same as Schneider.
- B02 mezzanine a band across the middle: STILL, about what Schneider's plans do.
- "A1,L" and "(2)A1" overflow the left cell: STILL (they touch the circle, still readable).
- C01 two "1st Floor" bands: FIXED. One Ground Floor band and a Mezzanine band; backbones run clear.
- G01 Enclosure Schedule alone on a sheet: FIXED (four board tables share G01).
- K01 Intercom Schedule, one row on its own sheet: STILL.
- C02 label text 4 pt: FIXED (8 pt, fills the sheet).

Page kinds against Schneider: cover equal; legend better (Qty column, typicals list); B01 plan equal (denser than Schneider's, but tags are clear and the gray backdrop reads); riser equal; system diagram equal; G01 schedules equal; G02 wall layout and rack equal; H01 panel layout equal; details equal.

Small faults left (none keeps it from EQUAL): IDF label over symbols (B01, office wing, code, low, floor plan engine); K01 one-row sheet (code, low, schedules and tables); the tables under the wall layout on G02 are smaller text than the tables under the rack on the same sheet (code, low, wall and panel layouts). Picture: A-davion-1.png.

## Avon: WORSE

Second-pass gaps:
- "rebuilt in Plot" in every title block: FIXED ("Wireless lock design").
- System diagram a thin column with 3 pt labels: FIXED for the text (8 pt). STILL one column: LAN bar, one ACP, one gateway, one lock, with the left and right thirds of the sheet empty.
- Riser floor names differ from the plans: FIXED (Ground, 1st, 2nd). The closet on "2nd Floor" still holds ACP-3-xx and GW-3-xx tags.
- Riser left half blank: STILL. The 1st and Ground bands have nothing left of the trunk.
- Lock bubbles with an empty "--" cell: STILL (all 26 locks).
- Dark aerial backdrop: STILL.
- D01 Patching Schedule, 3 rows on its own sheet: STILL.
- A02 Cable Types lists only L6, no manufacturer: STILL.
- Bubbles over room labels: STILL, low.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4-6 (B01-B03) | Whole plan | Bubbles are about 0.38 in and symbols about 0.13 in (0.19 in with the white halo), smaller than Davion's on the same build and well under Schneider's 0.55 in bubbles. Tag text is about 3.5 pt at print size. | code | medium | plan tags and bubbles | A-avon-1.png |
| 4-6 | Backdrop | The plan is a blurry fire-plan photo on a near-black aerial; grid letters, "Playground" and street names show through. Schneider's is a clean line plan. | job | medium | plan tone | A-avon-1.png |
| 4-6 | Lock bubbles | Left cell prints "--" on every lock. The one-code rule did not apply here. | code | low | plan tags and bubbles | A-avon-1.png |
| 7 (C01) | 1st and Ground bands | Left 60% of two of the three floor bands is empty. | code | low | risers | A-avon-2.png |
| 8 (C02) | Whole sheet | One column of three icons under a full-width LAN bar. | code | low | system diagram | |
| 9 (D01) | Whole sheet | Three rows on a sheet of their own. | code | low | schedules and tables | |
| 2 (A02) | Cable Types | Only L6, no manufacturer or part number; the Cable Schedule also uses A1. | job | low | job data (hub) | |
| 7 (C01) | MDF | Tags say floor 3 (ACP-3-01, GW-3-01) in the band labelled 2nd Floor. | job | low | job data (hub) | |

Page kinds: cover equal; legend equal; plans worse; riser worse (sparse); system diagram worse (sparse); G01 schedules equal; G02 wall layout equal; details equal.

## Cape May PD: WORSE

Second-pass gaps:
- Riser sheets 2 and 3 near blank: STILL in part. The riser is two sheets now, not three, but C02 is still two trunks and four callouts on an otherwise empty sheet.
- C01 23 panels in one column, 3 pt text: FIXED for the text (about 6 pt, readable). STILL one column of 23 boxes down the whole sheet, which is why floors 2 and 3 are pushed to C02.
- G02 tables under the wall layout half the size of the rack's tables: STILL.
- Cover "(Site survey 07/08/26)" with no revision line, empty revision block: FIXED ("Revision 0", "Issued for Bid").
- "L1+2" and "L+2" overflow the left cell: STILL (CR-1-02 to CR-1-17).
- PB bubbles with "--": STILL (PB-1-01 to 06).
- MDF label covers a dimension: FIXED (boxed, sits clear of the panels).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 8 (C02) | Whole sheet | Riser 2 of 2 carries four callouts and two vertical lines; about 90% is white. Schneider puts five floors on one riser sheet. | code | medium | risers | A-cape-may-pd-1.png |
| 7 (C01) | MDF closet | 23 ACP boxes in a single column fill the sheet top to bottom, leaving the left and right thirds nearly empty; laid in rows they would leave room for floors 2 and 3. | code | medium | risers | |
| 13 (G02) | Under the wall layout | Key, Current and Terminations tables are about 4.5 pt; the same tables under the rack on the same sheet are about 6.5 pt. | code | medium | wall and panel layouts | |
| 4 (B01) | Reader bubbles | "L1+2" touches both sides of the left cell on 13 bubbles. | code | low | plan tags and bubbles | A-cape-may-pd-2.png |
| 4 (B01) | PB-1-01 to 06 | Left cell prints "--". | code | low | plan tags and bubbles | A-cape-may-pd-2.png |
| 4 (B01) | Symbols | Symbols are about 0.12 in, not 0.375 in; they read, but smaller than Davion's. | code | low | symbols and legend | A-cape-may-pd-2.png |

Page kinds: cover better (client logo); legend better; B01 plan equal (clean, no bubble on another); riser worse; system diagram equal; schedules equal; wall layout equal in the drawing, worse in the tables; H02 panel layout equal; details equal. The riser is the only thing between this job and EQUAL.

## CPC High Point: WORSE

Second-pass gaps:
- Devices do not read from across the room: STILL. Symbols are black line now, about 0.12 in.
- Walls thin pale gray: STILL, and paler than before on B02, B03, B04.
- Label boxes wider than their text on the site plan: FIXED.
- Photo touches the right frame on B01: STILL (it runs frame to frame left and right).
- C01 Campus Backbone Riser a strip across the top: STILL. Text is readable now (about 6 pt), but the bottom 75% of the sheet is blank.
- Building risers one closet each on three sheets: FIXED (all three share C02).
- G02 to G04 empty dashed box: FIXED as a box (three sheets became two, no dashed box). STILL a narrow column of tables, see below.
- B02 fills 45% of the sheet, no room names: STILL.
- MDF label with side lines only: FIXED (full box). "U4,E1" overflow: STILL.
- C05 system diagram small, colored icons: FIXED (fills the sheet, black icons, 8 pt).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5, 6, 7 (B02-B04) | Whole plan | Walls are hairline pale gray-violet with no room names or door numbers; at print size the building is hard to see. Schneider's backdrop is gray but every wall and room name reads. | job (source plan), code (Faded level on a thin-line plan) | high | plan tone | A-cpc-high-point-1.png |
| 5 (B02) | Whole sheet | The plan sits in the middle 45% of the sheet with the notes far off in the top-left corner. | job | medium | floor plan engine (cones, labels, leaders, notes) | A-cpc-high-point-1.png |
| 9 (C01) | Whole sheet | Three closet boxes in one row at the top; the rest of the sheet is blank. It could share C02. | code | medium | risers | A-cpc-high-point-2.png |
| 14, 15 (G02, G03) | Whole sheet | "Wall Layout ..., Existing Conditions" is a 4 in column of tables in the middle of the sheet (G02) or two columns in the top third (G03) with no drawing. Schneider's G02 is a drawn wall. Two thirds of each sheet is blank. | job (no survey), code (layout of the tables) | medium | wall and panel layouts | A-cpc-high-point-3.png |
| 5 (B02) | PA-1-01, LENS-1-01 | "U4,E1" overflows its cell; LENS-1-01 prints "--". | code | low | plan tags and bubbles | |
| 5-8 | Bubbles | Bubbles are about 0.38 in with 3.5 pt text, smaller than Davion's. | code | low | plan tags and bubbles | |
| 4 (B01) | Aerial | The photo runs to the frame on both sides. | job | low | plan tone | |

Page kinds: cover equal; legend equal; plans worse; campus riser worse, building risers equal; system diagram equal; G01 schedules equal; wall layouts worse; details equal.

## Calvary Old Bridge: WORSE

Second-pass gaps:
- "Plot shows..." in B02 note 4: FIXED ("The set shows...").
- Two bubble styles on B01: STILL. Name-only circles for 18 devices, split bubbles for C-1-09, C-1-10, C-1-11.
- Cones run off the picture and are cut by the frame: FIXED for the frame. STILL past the picture edge on B02 (left, top right) and B01 (bottom).
- B01 "PROOF" watermark, "k-Up/Drop-Off" cut, 45% of the sheet width: STILL.
- B01 cones on 3 of about 20 cameras: STILL.
- B02 blurry sketch with the owner's scribbles: STILL.
- Boxed callouts gone: STILL ("SEE NOTE 4/5" text only).
- IDF 1 label underline only: FIXED (full box).
- Cover key map a thumbnail: STILL.
- C01 riser a band across the middle: FIXED (two closets fill the sheet).
- G02 empty dashed box: FIXED as a box. STILL a narrow column of tables on a blank sheet.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | Backdrop | The enlarged plan is a tilted, blurry scan of a marked-up sketch with handwriting ("5/31/27", "7320"), marker scribbles and highlighter, laid on an aerial. Schneider's is a clean architect's plan. | job | high | plan tone | A-calvary-old-bridge-2.png |
| 4 (B01) | Backdrop | A diagonal "PROOF" watermark runs across the site plan; "k-Up/Drop-Off" is cut at the picture edge; the picture uses 45% of the sheet width. | job | medium | plan tone | A-calvary-old-bridge-1.png |
| 4 (B01) | Bubbles | Two bubble styles on one sheet, and the existing devices' symbols are pale gray on a pale photo so they barely show. | code | medium | plan tags and bubbles | A-calvary-old-bridge-1.png |
| 5 (B02) | Cones | Cones are large, strong teal and hide the sketch under them; three run past the picture into the white sheet. | job (range), code (no clip at the picture) | medium | floor plan engine (cones, labels, leaders, notes) | A-calvary-old-bridge-2.png |
| 4 (B01) | Cones | Only C-1-09, C-1-10, C-1-11 have cones; 12 other cameras have none. | job | low | floor plan engine (cones, labels, leaders, notes) | |
| 10 (G02) | Whole sheet | "Wall Layout MDF, Existing Conditions" is a 4 in column of tables; the rest of the sheet is blank. First row reads "ACP-1-02, , 24"x20"x6"" (empty part name between two commas). | job (no survey, blank part name), code (layout) | medium | wall and panel layouts | |
| 1 (A01) | Under the revision | The key map is a 0.6 in thumbnail. | code | low | cover and title block | |
| 5 (B02) | Bubbles | Bubbles about 0.3 in with 3 pt text. | code | low | plan tags and bubbles | |

Page kinds: cover equal; legend equal; plans worse (both); riser equal; system diagram equal; G01 schedules equal; G02 worse, G03 wall layout equal; details equal.

## Camden Academy: WORSE (not yet re-issued; no system diagram in this copy)

Second-pass gaps:
- Three bubbles half size, touching, on the symbols: FIXED. They are spread out on short leaders and readable (about 0.28 in, smaller than other jobs).
- Scale 1" = 20'-0" and a north arrow on a sheet with no plan: STILL.
- Callout boxes with a right-hand line only: FIXED (full boxes).
- D01 and N01 two rows each on their own sheets: STILL (G01 now holds the Cable Schedule and the Bill of Materials together).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Whole sheet | There is no site plan: the sheet is the vendor's solar study on the left, three bubbles on white in the middle and a "no site plan came with this job" box. Schneider's package leads with real plans. | job | high | job data (hub) | A-camden-academy-1.png |
| 4 (B01) | Title block, corner | States a scale of 1" = 20'-0" and a north arrow with nothing drawn to scale. | job | low | cover and title block | |
| 5 (D01), 8 (N01) | Whole sheet | Two rows each, alone on a sheet. | code | low | schedules and tables | |
| 4 (B01) | Pole | The callout's arrowhead lands on top of the camera symbol; SOL-1-01 prints "--". | code | low | plan tags and bubbles | A-camden-academy-1.png |
| set | After B01 | No riser or system diagram in this copy (system diagram arrives with the re-issue; its LAN bar is a known fault). | code | low | system diagram | |

Page kinds: cover equal; legend equal; plan worse; no riser; schedules equal apart from the two short sheets; details equal.

## Cape May Community Center: WORSE. Cape May Welcome Center: WORSE. Cape May Public Works: WORSE

Second-pass gaps (all three):
- No plan sheet: STILL.
- No riser or system diagram: FIXED in part. Each has a C01 Video System Diagram now; there is still no riser.
- Public Works: Bill of Materials and a one-row Camera Schedule each on a sheet: STILL (G01 and N01).
- Community, Welcome: Patching Schedule alone ahead of the wall layout: STILL (D01, 10 and 5 rows).

| Job | Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|---|
| all three | set | After A03 | No plan sheet; the Cable Schedule says "Unplaced" in the Sheet column for every camera. Nothing shows where a camera goes. | job | high | job data (hub) | |
| all three | 4 (C01) | Whole sheet | The diagram is a WAN cloud, a LAN bar and one camera icon on a full sheet. It is correct but it is one icon. | code | low | system diagram | A-cape-may-community-center-1.png |
| Public Works | 4 (C01) | LAN bar | The one camera is an LTE solar camera (CR63-E) drawn hanging off a "Local Area Network (LAN)" bar with a firewall. Same fault as Camden's, which is known. | code | medium (known on Camden) | system diagram | A-cape-may-public-works-1.png |
| Public Works | 5 (G01), 6 (N01) | Whole sheet | Nine-row Bill of Materials and a one-row Camera Schedule, a sheet each. | code | low | schedules and tables | A-cape-may-public-works-1.png |
| Community, Welcome | 5 (D01) | Whole sheet | Patching Schedule alone on a sheet while G02 Schedules has room. | code | low | schedules and tables | |
| all three | 2 (A02) | Symbols | Symbol names are bare model numbers ("Verkada CD63-E"), not a kind of device, and the symbols are three near-identical camera marks. | job | low | symbols and legend | |

Page kinds: cover equal; legend equal; no plan; no riser; system diagram worse (one icon); schedules equal; G01 wall layout and rack (Community, Welcome) equal; details equal.

## One line per job

- Avon: WORSE, 8 faults (0 high), top fault: plan tags and symbols are small on a dark, blurry photo backdrop.
- CPC High Point: WORSE, 7 faults (1 high), top fault: building plans are hairline pale with no room names.
- Calvary Old Bridge: WORSE, 8 faults (1 high), top fault: B02 backdrop is a scribbled, blurry sketch under heavy cones.
- Camden Academy: WORSE, 5 faults (1 high), top fault: no site plan on B01.
- Cape May Community Center: WORSE, 4 faults (1 high), top fault: no plan sheet.
- Cape May PD: WORSE, 6 faults (0 high), top fault: riser sheet 2 is 90% blank because 23 panels run in one column on sheet 1.
- Cape May Public Works: WORSE, 5 faults (1 high), top fault: no plan sheet.
- Cape May Welcome Center: WORSE, 4 faults (1 high), top fault: no plan sheet.
- Davion: EQUAL, 3 faults (0 high), top fault: IDF label covers a reader symbol and a leader end.

## Faults that repeat, by owning area, most common first

1. Schedules and tables (6 jobs: Avon, Camden, Community, Welcome, Public Works, Davion): a table of 1 to 10 rows takes a whole sheet (D01 Patching, N01 Camera, K01 Intercom) while a Schedules sheet has room. Code, low.
2. Plan tags and bubbles (6 jobs: Avon, PD, CPC, Calvary, Camden, Davion): empty "--" left cell still printed (Avon, PD, CPC, Camden); two-code text overflows the cell ("L1+2", "U4,E1", "A1,L"); bubble size differs by job (0.28 to 0.49 in against Schneider's 0.55 in); two bubble styles on Calvary B01. Code, low to medium.
3. Job data (hub) (5 jobs: three satellites, Camden, Avon): no plan sheet on four jobs (high each); thin cable types and floor-3 tags on Avon.
4. System diagram (5 jobs: three satellites, Avon, Camden): one icon or one column on a full sheet; LTE camera on a LAN bar (Public Works, Camden known). Code.
5. Risers (3 jobs: PD, CPC, Avon): sheet mostly blank (PD C02, CPC C01, Avon lower bands); closet gear in one column (PD). Code, medium.
6. Plan tone (3 jobs: CPC, Calvary, Avon): backdrop too pale to read (CPC) or a poor source picture (Calvary sketch and watermark, Avon dark photo). Mostly job side; CPC's is the Faded level on a thin-line plan.
7. Wall and panel layouts (3 jobs: CPC, Calvary, PD): unsurveyed walls print as a narrow column of tables on a blank sheet (CPC, Calvary); tables under a wall layout are smaller than the rack's on the same sheet (PD, Davion).
8. Floor plan engine (3 jobs: Calvary, CPC, Davion): cones past the picture edge and too strong (Calvary); plan small on the sheet (CPC); closet label over symbols (Davion).
9. Symbols and legend (2 jobs: PD, satellites): symbols about 0.12 in on PD and CPC, not 0.375 in; model numbers as symbol names on the satellites.
10. Cover and title block (2 jobs: Calvary key map thumbnail, Camden scale with no plan). Low.
