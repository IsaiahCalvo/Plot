# Look pass 2, helper A (Nov 9, build f718e8d)

Nine jobs. Looks only, read-only. Worked from copies of each job's main PDF taken at 21:55 UTC on Nov 9 (the PDFs were stamped 21:51 to 21:52). Bar: the job's own ClickUp original and Schneider's SE-011 pages. Pictures are in `img/`. Side: job = fixable with the CLI; code = how Plot draws.

Not checked: I read the Schneider package from the contact sheet (se-011-pages.png) only, and looked at one original page each for Davion, Calvary, CPC and Cape May PD. For Avon and Camden the "vs original" verdict leans on the first pass's description of the original.

## Davion

First-pass gaps (look/A.md):
- B01 bubbles packed, leaders cross: FIXED for packing (no bubble sits on another). Leaders STILL cross, see below.
- IDF label on top of leaders and symbols: STILL. The label has no box now, and the ACP symbol and a leader print through its text.
- Device symbols a few pixels: STILL. They are black line symbols now, about 2 mm.
- Doors carry only a code bubble: STILL.
- No legend with counts on the plan: STILL on the plan sheet. A02 now has a Qty column.
- B02 mezzanine small on the sheet: STILL. The plan is a band across the middle; the top and bottom thirds are empty.

New gaps:

| Page | Where | What looks worse | Bar | Side | Severity | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Office wing | Bubbles were moved clear of each other, so several now sit far from their symbol on long diagonal leaders that cross rooms and each other (C-1-12, C-1-08, MS-1-03, MS-1-01, KP-1-01). | original, Schneider | code (placement) | medium | davion-1.jpg |
| 4 (B01) | IC-1-01, VS-1-01 | "A1,L" and "(2)A1" overflow the left cell. | Schneider | code | low | davion-1.jpg |
| 6 (C01) | Floor lines | Two floor bands are both labelled "1st Floor" (IDF 3 sits in its own band). The backbone lines dip under the floor lines. | Schneider | code | medium | |
| 10 (G01), 22 (K01) | Whole sheet | "Enclosure Schedule" (6 rows) and "Intercom Schedule" (1 row) each take a whole sheet. They did not join a shared Schedules sheet. | Schneider | code | medium | |
| 7 (C02) | Labels | System diagram is complete and on the right lines, but the text under each icon is about 4 pt at print size. | Schneider | code | low | |

## Avon

First-pass gaps:
- No gateway range circles: FIXED.
- Note box over the plan corner: FIXED (notes are under the plan).
- Plan runs to the frame: FIXED.
- Bubbles cover room labels: STILL (G, 103A area), low.
- Callouts with arrows now only a note: STILL.
- Riser left half blank: STILL. The closet moved up, but the left half of the 1st and 2nd floor bands is empty.

New gaps:

| Page | Where | What looks worse | Bar | Side | Severity | Picture |
|---|---|---|---|---|---|---|
| all | Title block, revision row | The description reads "Wireless lock design (rebuilt in Plot)" on all 16 sheets and in the Revision Log. The tool's name is on a customer set. | both | job | medium | |
| 8 (C02) | Whole sheet | The system diagram is one narrow column (LAN, ACP, gateway, lock) in the middle of an empty sheet, with labels about 3 pt. There is no head end beyond the LAN bar. Schneider's diagram fills the width. | Schneider | code | medium | avon-1.png |
| 7 (C01) vs 4-6 | Floor names | The riser's bands say 1st, 2nd, 3rd Floor. The plans are titled Ground, First, Second Floor. | Schneider | job | medium | |
| 4-6 (B01-B03) | Lock bubbles | Every lock bubble has an empty "--" left cell. | Schneider | code | low | |
| 4-6 | Plan tone | The backdrop is a dark aerial photo with the building in white, not a gray plan. It is readable, but it does not match the other jobs. | Schneider | job | low | |
| 9 (D01) | Whole sheet | Patching Schedule has 3 rows on its own sheet while G01 Schedules is half empty. | Schneider | code | low | |
| 2 (A02) | Cable Types | Only L6 is listed. The Cable Schedule on G01 also uses A1. The L6 Manufacturer cell is blank. | Schneider | job | low | |

## Cape May PD

First-pass gaps:
- H02 "Typical for" overprint: FIXED.
- B01 bubbles crowded in Processing: FIXED (the plan is larger and no bubble overlaps another). Bubbles still cover room names there.
- Plan uses half the sheet: FIXED.
- "L1+2" and "L+2" overflow the left cell: STILL (CR-1-02, 03, 05, 06, 08, 09, 11 to 17).
- MDF label covers text under it: STILL (it covers a dimension), low.
- C01 "Cable not set": FIXED (push buttons show L3).
- Cover logo: FIXED.

New gaps:

| Page | Where | What looks worse | Bar | Side | Severity | Picture |
|---|---|---|---|---|---|---|
| 8, 9 (C02, C03) | Whole sheet | Riser 2 of 3 and 3 of 3 are close to blank: two vertical lines and one callout on each side. Schneider puts all floors on one sheet. | Schneider | code | high | cape-may-pd-1.jpg |
| 7 (C01) | MDF closet | The 23 panels run in one column down the whole sheet, so everything is scaled small: callout text is about 3 pt. Closet contents are not in rows. | Schneider | code | medium | cape-may-pd-1.jpg |
| 14 (G02) | Under the wall layout | The "Current" and "Terminations" tables under the wall layout are about half the text size of the same tables under the rack elevation on the same sheet. | Schneider | code | medium | cape-may-pd-2.jpg |
| 1, all | Cover, title block | The cover has "(Site survey 07/08/26)" with no Revision line above it. The revision block is empty on every sheet. | both | job | medium | |
| 4 (B01) | PB bubbles | PB-1-01 to 06 show "--" in the left cell. | Schneider | code | low | |

## CPC High Point

First-pass gaps (look/B.md):
- Devices do not read from across the room: STILL. Symbols are blue now but about 2 mm.
- Sideways source caption on the Admin plan: FIXED.
- Walls thin pale gray: STILL.
- Annex diagonal cable line: FIXED (the route follows the walls).
- Site plan labels and leaders: FIXED for the leaders (bold red). Label boxes are still wider than their text (Annex).
- Aerial runs to the border, note box on it: note FIXED. The photo still touches the right frame.
- Cover date and revision: FIXED.

New gaps:

| Page | Where | What looks worse | Bar | Side | Severity | Picture |
|---|---|---|---|---|---|---|
| 9 (C01) | Whole sheet | Campus Backbone Riser is one strip of three boxes across the top. About 80% of the sheet is blank and the text is about 3 pt. | Schneider | code | medium | cpc-high-point-1.jpg |
| 10-12 (C02-C04) | Whole sheet | Each building riser is one closet in the middle of the sheet; the top third is blank. | Schneider | code | low | |
| 16-18 (G02-G04) | Top of sheet | Three wall layout sheets open with an empty dashed box ("Existing conditions, field verify. This wall or rack was not surveyed."). The wording no longer names Plot, but the box is empty and the content is a narrow column with blank space on both sides. | both | job (photo), code (layout) | medium | cpc-high-point-1.jpg |
| 5 (B02) | Whole sheet | The plan fills about 45% of the sheet and has no room names. | original | job | medium | |
| 5 (B02) | MDF | The "MDF (Admin Building)" label has side lines only and sits across the corridor walls. "U4,E1" overflows the PA-1-01 cell. | Schneider | code | low | cpc-high-point-2.jpg |
| 13 (C05) | Whole sheet | System diagram is right but small, and the labels are about 3 pt. Its icons are colored; Davion's and Cape May PD's are black. | Schneider | code | low | cpc-high-point-1.jpg |

## Calvary Old Bridge

First-pass gaps (look/B.md):
- Plan turned sideways: FIXED.
- Fourteen "-- / --" bubbles: FIXED (they are name-only bubbles now), but see bubble sizes below.
- No view cones: STILL in part. B01 has cones for 3 of about 20 cameras. B02 has them.
- Boxed callouts gone: STILL.
- B02 blurry sketch with the owner's scribbles: STILL.
- IDF 1 label frame incomplete: STILL (an underline only).
- Cover key map thumbnail size: STILL.
- No legend on the plan sheet: STILL. A02 has a Qty column.

New gaps:

| Page | Where | What looks worse | Bar | Side | Severity | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | Note 4 | "Plot shows an electric strike with a REX motion sensor..." The tool's name is on a customer sheet. | both | job | medium | |
| 4 (B01) | Bubbles | Two bubble styles on one plan: name-only circles for most, and smaller split bubbles for C-1-09, C-1-10 and C-1-11. B02 uses full split bubbles throughout. | Schneider | code | medium | calvary-1.jpg |
| 4, 5 | Cones | Cones run off the plan picture into the white sheet and are cut by the sheet frame (B01 bottom, B02 left and top right). On B02 they are large and dark enough to hide the sketch. | original | job (range), code (no clip) | medium | calvary-2.jpg |
| 4 (B01) | Backdrop | The gray wash leaves the source's diagonal "PROOF" watermark showing, and "k-Up/Drop-Off" is cut at the picture edge. The plan uses about 45% of the sheet width. | original | job | medium | calvary-1.jpg |
| 6 (C01) | Whole sheet | The riser is a band across the middle; the top 40% and bottom 35% are blank. It does not fill the sheet. | Schneider | code | medium | calvary-3.jpg |
| 10 (G02) | Top of sheet | Empty dashed "Existing conditions" box. | Schneider | job | low | |

## Camden Academy

First-pass gaps:
- B01 blank sheet with three bubbles: FIXED in part. The solar study and a "no site plan came with this job" callout are on the sheet.
- Solar study reduced to a note: FIXED.

New gaps:

| Page | Where | What looks worse | Bar | Side | Severity | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Pole | The three bubbles (C-1-01, C-1-02, SOL-1-01) are about half normal size, touch each other and sit on the symbols. The tag text cannot be read at print size. | Schneider | code | medium | camden-1.jpg |
| 4 (B01) | Title block, corner | A sheet with no plan still states a scale of 1" = 20'-0" and carries a north arrow. | Schneider | job | low | |
| 4 (B01) | Text boxes | The two callout boxes have a right-hand line only. | Schneider | code | low | camden-1.jpg |
| 5 (D01), 8 (N01) | Whole sheet | Two rows each on their own sheets. | Schneider | code | low | |

## Cape May Community Center, Welcome Center, Public Works

First-pass gaps (same on all three):
- Empty Symbols column: FIXED (symbols and Qty).
- Cover revision line: FIXED ("Revision 0").
- No plan sheet: STILL. There is also no riser and no system diagram; the set goes from the Drawing List to schedules.

New gaps:

| Job | Page | What looks worse | Bar | Side | Severity |
|---|---|---|---|---|---|
| all three | set | No plan, riser or system diagram. Schneider's package leads with them. | Schneider | job | medium |
| Public Works | 4 (G01), 5 (N01) | Bill of Materials and a one-row Camera Schedule each take a sheet; they are not combined. | Schneider | code | low |
| Community, Welcome | 4 (D01) | Patching Schedule sits alone ahead of the wall layout while G02 Schedules has room. | Schneider | code | low |

## Verdicts

- Avon: vs original BETTER, vs Schneider WORSE, top gap: system diagram is a thin column on an empty sheet (and "rebuilt in Plot" in every title block).
- CPC High Point: vs original EQUAL (the set is fuller, but the original's bold device marks read better than the plans), vs Schneider WORSE, top gap: campus riser and three wall layout sheets are mostly blank.
- Calvary Old Bridge: vs original WORSE on the two plan pages (few cones on B01, callouts gone, blurry B02), vs Schneider WORSE, top gap: B01 and B02 backdrops and cones.
- Camden Academy: vs original BETTER (no original drawing), vs Schneider WORSE, top gap: squashed, touching bubbles on a sheet with no plan.
- Cape May Community Center: vs original BETTER (none exists), vs Schneider WORSE, top gap: no plan, riser or system diagram.
- Cape May PD: vs original BETTER, vs Schneider EQUAL except the risers, top gap: riser sheets 2 and 3 are near blank and sheet 1 is tiny.
- Cape May Public Works: vs original BETTER (none exists), vs Schneider WORSE, top gap: no plan; one-row sheets.
- Cape May Welcome Center: vs original BETTER (none exists), vs Schneider WORSE, top gap: no plan, riser or system diagram.
- Davion: vs original BETTER, vs Schneider EQUAL, top gap: long crossing leaders in the office wing.

## Repeating code-side gaps, most common first

1. Risers still leave much of the sheet blank or scale everything tiny: Cape May PD (two near-blank sheets, one 23-box column), CPC (campus strip, centered closets), Calvary (middle band), Avon (left half), Davion (two "1st Floor" bands).
2. Short schedules still take a sheet each: Davion G01 and K01, Avon D01, Camden D01 and N01, Public Works G01 and N01, Community and Welcome D01.
3. System diagram text is 3 to 4 pt and the diagram is small on the sheet: Avon (worst), CPC, Calvary, Cape May PD, Davion. Icon color differs by job (colored on CPC, Calvary, Avon; black on Davion, Cape May PD).
4. Bubble cell text overflows ("L1+2", "L+2", "A1,L", "(2)A1", "U4,E1") and empty "--" cells: Cape May PD, Davion, CPC, Avon.
5. Bubbles are not one size per job: Calvary B01 (two styles), Camden (shrunk and touching).
6. Closet and callout labels drawn with a partial frame, over lines: Davion IDF, CPC MDF, Calvary IDF 1, Camden callouts.
7. Bubbles pushed far from their symbol on long crossing leaders: Davion B01.
8. Text size differs between like tables on one sheet: Cape May PD G02.
9. Cones not clipped at the plan picture or the frame: Calvary.

## Repeating job-side gaps

1. "Plot" named on a customer sheet: Avon (every title block), Calvary B02 note 4.
2. Empty "Existing conditions" boxes: CPC (3 sheets), Calvary.
3. No plan sheet: the three Cape May satellites, Camden.
4. Empty revision block: Cape May PD.
