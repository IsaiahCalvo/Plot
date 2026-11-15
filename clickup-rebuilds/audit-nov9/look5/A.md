# Look pass 5, helper A (Nov 10, build c36fea8d)

Nine jobs. Looks only; no job file changed. Worked from copies of each job's main PDF taken at 00:28 UTC. The PDFs were stamped 00:23 to 00:24 UTC, not 00:40 as the brief says; they were still the newest at 00:31 UTC. If the sets are issued again after that, this report does not cover the later issue.

Bar: Schneider's SE-011 as measured in my third pass. I did not render SE-011 again this pass and did not open the ClickUp originals.

Not checked: detail and typical sheets (thumbnails only), Cable Schedule and Bill of Materials sheets beyond a thumbnail, horn aim (none of my jobs has a horn on a plan). Left out as told: 0.12 in symbol ink (dropped from Cape May PD and Avon), the missing plan on Camden and the three satellites.

Pictures are in `img/` with the prefix `A-`. Side: job = fixable with the CLI or the job's data; code = how Plot draws.

## Davion: EQUAL (same as fourth pass)

Fourth-pass faults:
- IDF label over symbols (B01, office wing): STILL. "IDF (Electric Room 144)" still covers the ACP symbol and the letters "Ro" of "Room"; a camera symbol sits on its top edge.
- K01 Intercom Schedule, one row alone on a sheet: STILL.
- G02 tables under the wall layout smaller than the tables under the rack: STILL.

The fixer's change to this job did not touch any of the three (two are code side).

New: on B02 (Mezzanine) the words "TO IDF" sit under two arrowheads and a camera symbol beside C-2-01. Low. C02 now has a Network Switches symbol over the LAN bar with the three closets and counts; it reads well.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Office wing | IDF label covers the ACP symbol. | code | low | floor plan engine | A-davion-1.png |
| 20 (K01) | Whole sheet | One-row Intercom Schedule alone on a sheet. | code | low | schedules and tables | |
| 11 (G02) | Under the wall layout | Tables are smaller text than the rack's tables on the same sheet. | code | low | wall and panel layouts | |
| 5 (B02) | Stair, by C-2-01 | New: "TO IDF" sits under two arrowheads and a camera symbol. | code | low | floor plan engine | |

## Cape May PD: EQUAL (same as fourth pass, one fault fewer)

Fourth-pass faults:
- 23 ACP symbols tiled as a black block on B01: FIXED. One ACP box with "ACP-1-01 to ACP-1-23" under it.
- G02 tables under the wall layout smaller than the rack's: STILL, but better. The tables now sit in two columns and the Current table is 7 rows, not 30. Text under the wall is still about one point smaller than under the rack.
- Symbols about 0.12 in: dropped (the brief says this size is right).

No new faults. C01 riser and C02 System Diagram both read well.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 12 (G02) | Under the wall layout | Key and Terminations text is about a point smaller than the rack's tables on the same sheet. | code | low | wall and panel layouts | |

Picture of the fixed ACP box: A-cape-may-pd-1.png.

## Avon: WORSE (same as fourth pass)

Fourth-pass faults:
- B01 to B03 backdrop a blurry fire-plan photo with grid letters, street names and fire-plan numbers showing through: STILL. Symbols now sit in a thin white casing, not a white block, which is cleaner.
- Bubbles about 0.38 in: STILL, low. (The symbol size part is dropped.)
- C01 left 60% of the 1st and Ground bands empty: STILL.
- C01 closet on "2nd Floor" holds ACP-3-xx and GW-3-xx tags: STILL.
- C02 one column under a full-width LAN bar: STILL. It gained a Network Switch symbol over the bar, so it is one column of four.
- D01 Patching Schedule, 3 rows alone on a sheet: STILL.
- A02 Cable Types lists only L6 with no manufacturer; the Cable Schedule also uses A1: STILL.

No new faults.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4-6 (B01-B03) | Backdrop | Blurry fire-plan photo; grid letters, "Playground", "Lincoln Ln." and numbered fire symbols show through. | job | medium | plan tone | A-avon-1.png |
| 4-6 | Whole plan | Bubbles about 0.38 in. | code | low | plan tags and bubbles | A-avon-1.png |
| 7 (C01) | 1st and Ground bands | Left 60% of two of three bands is empty. | code | low | risers | |
| 7 (C01) | MDF | Floor-3 tags in the band labelled 2nd Floor. | job | low | job data (hub) | |
| 8 (C02) | Whole sheet | One column of four icons under a full-width LAN bar. | code | low | system diagram | |
| 9 (D01) | Whole sheet | Three rows alone on a sheet. | code | low | schedules and tables | |
| 2 (A02) | Cable Types | Only L6, no manufacturer; A1 is missing. | job | low | job data (hub) | |

## CPC High Point: EQUAL (was WORSE), a close call

Fourth-pass faults:
- C01 Campus Backbone Riser a strip at the top of a blank sheet: FIXED in part. The three closets now stand mid sheet with a heading. It is still one row on a full sheet (low).
- G02, G03 unsurveyed walls as narrow table columns, two thirds blank: FIXED. All three walls are on one sheet (G02) as three even columns with titles; it reads as a tidy "existing conditions" sheet. The set is 20 sheets.
- B02 plan in the middle half of the sheet, no room names: STILL (the source plan has none). I now rate this low: Schneider's plan also takes about half its sheet, and the walls read clearly.
- B02 second "document" mark in the MDF room has no tag: STILL. The fixer did not change this.
- B02 "MDF (Admin Building)" label about twice the height of other plan text: STILL.
- Bubbles about 0.38 in: STILL, low.
- B01 aerial frame to frame: FIXED. It has a margin on all sides and a lighter tone.

New: on B01 the four building labels sit in white boxes about twice the size of their words, with the words in the top-left corner. Low.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | MDF room | Second "document" mark has no tag. | job | low | plan tags and bubbles | A-cpc-high-point-1.png |
| 5 (B02) | MDF label | Label is bold navy at about twice the height of other plan text. | code | low | floor plan engine | A-cpc-high-point-1.png |
| 5-8 (B02-B05) | Whole plan | No room names or door numbers (source has none); bubbles about 0.38 in. | job | low | floor plan engine | |
| 9 (C01) | Whole sheet | One row of three closets on a full sheet; it could share C02. | code | low | risers | A-cpc-high-point-2.png |
| 4 (B01) | Building labels | New: white label boxes twice the size of their words. | job | low | floor plan engine | |

Nothing medium or high is left. If room names on the plans are required for EQUAL, this job stays WORSE on that one job-side item.

## Calvary Old Bridge: WORSE (same as fourth pass)

Fourth-pass faults:
- B02 backdrop a tilted, blurry, scribbled sketch on an aerial: STILL.
- B01 "PROOF" watermark, "k-Up/Drop-Off" cut at the edge, picture 45% of the sheet width: STILL.
- B01 two bubble styles (name-only circles for existing, split bubbles for new): STILL.
- B02 cones strong and past the picture edge: FIXED in part. Cones now stop at the picture edge and are lighter. STILL five cone colors over the sketch.
- G02 "Wall Layout MDF, Existing Conditions" as a narrow column of tables on a blank sheet: STILL. It is centered now, but one wall alone does not fill a sheet the way CPC's three do.
- B01 cones on only the three new cameras: STILL.
- B02 bubbles about 0.3 in: STILL.

No new faults. C02 System Diagram reads well.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | Backdrop | Tilted, blurry scan of a marked-up sketch (handwriting, marker scribbles) on an aerial. | job | high | plan tone | A-calvary-old-bridge-1.jpg |
| 4 (B01) | Backdrop | "PROOF" watermark across the plan; "k-Up/Drop-Off" cut at the edge; 45% of the sheet width. | job | medium | plan tone | A-calvary-old-bridge-2.jpg |
| 4 (B01) | Bubbles | Two bubble styles on one sheet. | code | medium | plan tags and bubbles | A-calvary-old-bridge-2.jpg |
| 5 (B02) | Cones | Five cone colors over the sketch. | job (range), code (colors) | low | floor plan engine | A-calvary-old-bridge-1.jpg |
| 10 (G02) | Whole sheet | One narrow column of tables on a blank sheet. | job, code | medium | wall and panel layouts | |
| 4 (B01) | Cones | Only the three new cameras have cones. | job | low | floor plan engine | |
| 5 (B02) | Bubbles | About 0.3 in. | code | low | plan tags and bubbles | |

## Camden Academy: WORSE (missing plan only)

Fourth-pass faults:
- D01 Patching Schedule, two rows alone on a sheet: STILL.
- C01 labels and cloud smaller than the same diagram on Cape May Public Works: STILL.
- Scale 1" = 20'-0" in the B01 title block with nothing drawn to scale: STILL.
- Callout arrowhead lands on the SOL symbol: STILL.

No new faults.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 6 (D01) | Whole sheet | Two-row Patching Schedule alone on a sheet. | code | low | schedules and tables | |
| 5 (C01) | Labels | Labels and cloud smaller than on Public Works' same diagram. | code | low | system diagram | |
| 4 (B01) | Title block | Scale stated on a sheet with no plan. | job | low | cover and title block | |
| 4 (B01) | Pole | Callout arrowhead lands on the SOL symbol. | code | low | plan tags and bubbles | |

But for the missing plan this set would be EQUAL.

## Cape May Community Center, Welcome Center, Public Works: WORSE (missing plan only)

Fourth-pass faults:
- Community, Welcome D01 Patching Schedule alone on a sheet (10 and 5 rows): STILL.
- C01 one camera icon on a full sheet: STILL on Public Works. On Community and Welcome the new Network Switch symbol over the LAN bar makes it a two-icon column; still sparse, low.
- Symbol names are bare model numbers: FIXED on Community and Welcome ("Fixed camera, exterior (CD63-E)"). Public Works now prints "Fixed camera, interior" for a camera on an outdoor solar pole: new, job side, low.
- Public Works A02 Abbreviations lists CR, DC and GB on a one-camera job: STILL.

| Job | Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|---|
| Community, Welcome | 5 (D01) | Whole sheet | Patching Schedule of 10 or 5 rows alone on a sheet. | code | low | schedules and tables | |
| all three | 4 (C01) | Whole sheet | One or two icons on a full sheet; Public Works' diagram stands left of center. | code | low | system diagram | |
| Public Works | 2 (A02) | Symbols | New: outdoor pole camera named "Fixed camera, interior". | job | low | symbols and legend | |
| Public Works | 2 (A02) | Abbreviations | Lists CR, DC and GB on a one-camera job. | code | low | symbols and legend | |

But for the missing plan each of the three would be EQUAL.

## One line per job

- Avon: WORSE, 7 faults (0 high), top fault: plan backdrop is a blurry fire-plan photo.
- CPC High Point: EQUAL (was WORSE), 5 faults (0 high, all low), top fault: untagged symbol in the B02 MDF room.
- Calvary Old Bridge: WORSE, 7 faults (1 high), top fault: B02 backdrop is a scribbled, blurry sketch.
- Camden Academy: WORSE for the missing plan only, 4 faults (0 high), top fault: two-row Patching Schedule alone on a sheet.
- Cape May Community Center: WORSE for the missing plan only, 2 faults (0 high), top fault: Patching Schedule alone on a sheet.
- Cape May PD: EQUAL, 1 fault (0 high), top fault: tables under the G02 wall layout are smaller than the rack's.
- Cape May Public Works: WORSE for the missing plan only, 3 faults (0 high), top fault: one icon on the System Diagram sheet.
- Cape May Welcome Center: WORSE for the missing plan only, 2 faults (0 high), top fault: Patching Schedule alone on a sheet.
- Davion: EQUAL, 4 faults (0 high), top fault: IDF label covers the ACP symbol.

WORSE jobs that would be EQUAL with only a clean backdrop: Avon. Calvary would not quite: with clean pictures on B01 and B02 it still has two bubble styles on B01 and the lone G02 table column (both medium).

## Faults that repeat, by owning area, most common first

1. Schedules and tables (5 jobs: Avon, Camden, Community, Welcome, Davion): D01 Patching Schedule of 2 to 10 rows and K01 Intercom Schedule of one row still take a whole sheet. The new "few rows alone on the last page" rule does not reach a schedule whose only page is short. Code, low.
2. System diagram (5 jobs: three satellites, Avon, Camden): one or two icons, or one column, on a full sheet; Camden's labels smaller than Public Works'. Code, low.
3. Floor plan engine (4 jobs: Davion, CPC, Calvary): closet label over symbols (Davion) and oversized (CPC); "TO IDF" under arrowheads (Davion B02); cone colors (Calvary); CPC label boxes and missing room names are job side.
4. Plan tags and bubbles (4 jobs: Avon, CPC, Calvary, Camden): bubbles 0.3 to 0.38 in; two bubble styles on Calvary B01 (medium); arrowhead on a symbol (Camden); untagged symbol on CPC B02 (job).
5. Wall and panel layouts (3 jobs: Calvary, PD, Davion): a single unsurveyed wall as a narrow column on a blank sheet (Calvary, medium); tables under a wall layout smaller than the rack's (PD, Davion, low).
6. Plan tone (2 jobs: Calvary, Avon): poor source pictures. Job side, high and medium.
7. Risers (2 jobs: CPC, Avon): one row of closets on a full sheet; empty lower bands. Code, low.
8. Job data (hub) (Avon): thin Cable Types, floor-3 tags on the 2nd Floor.
9. Symbols and legend (Public Works): "interior" on an outdoor camera (job); unused abbreviations (code).
10. Cover and title block (Camden): scale on a sheet with no plan.

Fixed since the fourth pass, across these jobs: PD's block of 23 ACP symbols; CPC's wall layouts (one sheet), campus riser position and aerial margin; Calvary's cones past the picture edge; model numbers as symbol names on Community and Welcome; PD G02 table layout (30-row table gone).
