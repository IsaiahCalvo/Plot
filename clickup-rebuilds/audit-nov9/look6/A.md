# Look pass 6, helper A (Nov 10, build 87d5701e)

Nine jobs. Looks only; no job file changed. Worked from copies of each job's main PDF taken at 01:03 UTC. All nine were stamped 01:00 or 01:01 UTC Nov 10 (after 00:58, as the brief asks).

Bar: Schneider's SE-011 as measured in my third pass. I did not render SE-011 again and did not open the ClickUp originals.

Not checked: detail and typical sheets beyond thumbnails and the font-size script; horn aim (none of my jobs has a horn on a plan). Left out as told: 0.12 in symbol ink, the missing plan on Camden and the three satellites, one-closet risers.

Pictures are in `img/` with the prefix `A-`. Side: job = fixable with the CLI or the job's data; code = how Plot draws.

## Result table

P = pass, F = fail, - = nothing to test (no plan Sheet, or no camera, or no cable).

| Job | Looks | 1 links | 2 bookmarks | 3 north, bar, key | 4 tag search | 5 counts | 6 cones | 7 cable lengths | 8 text 4.5 pt | 9 title block | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Davion | EQUAL | P | P | P | P | P | F | P | F | F | EQUAL |
| Cape May PD | EQUAL | P | P | P | P | P | F | P | F | P | EQUAL |
| Avon | WORSE | P | P | P | F | P | - | P | P | P | WORSE |
| CPC High Point | EQUAL | P | P | P | P | P | - | F | F | F | EQUAL |
| Calvary Old Bridge | WORSE | P | P | F | P | F | F | F | F | F | WORSE |
| Camden Academy | WORSE (missing plan only) | P | P | F | P | P | F | P | P | P | WORSE |
| Cape May Community Center | WORSE (missing plan only) | P | P | - | F | F | F | F | P | P | WORSE |
| Cape May Welcome Center | WORSE (missing plan only) | P | P | - | F | F | F | F | P | P | WORSE |
| Cape May Public Works | WORSE (missing plan only) | P | P | - | F | F | F | - | P | P | WORSE |

No job is BETTER. The two nearest are Cape May PD (fails 6 and 8) and Davion (fails 6, 8 and 9).

## How each check was done

- 1 links: script (PyMuPDF). Every link annotation read: its words, its target Sheet. A link passes when its words name the target Sheet, or when its words are a Typical code and the target Sheet's text holds that code. 1,272 links on the nine sets, none wrong. Not clicked in a viewer.
- 2 bookmarks: script. Outline entry per page, in page order, each starting with the Sheet number and carrying the title. All nine pass.
- 3 north arrow, bar scale: script (the "N" word and tick labels such as 4', 8', 16' on each B Sheet), then by eye on the renders. Key plan: by eye.
- 4 tag search: script. Two to four tags per job counted per Sheet; schedule rows read from the extracted tables. Scored by the lead's ruling: pass when the tag is on the plan and in its schedules and the Cable Schedule row names the plan Sheet and the detail; fail only where plan tags are in no schedule at all or no row names a Sheet.
- 5 counts: script for the plan tags (unique tags per B Sheet by prefix); Legend Qty and Device Count read from the page text and added by hand.
- 6 cones: by eye at 100 dpi, plus the PDF layer list (a set with cones has a "View cones" layer).
- 7 cable lengths: script over the extracted Cable Schedule tables (From, To, Length per row).
- 8 text size: script (span size in the page text, title block fine print left out as the lead told me mid pass). Text inside backdrop pictures is not counted.
- 9 title block: script. The title block lines of every Sheet compared (Sheet number, title, scale and "n of N" left out); page text searched for template words.

## Seen on every job (not counted as a fail)

- Check 4, one code fault for all jobs: the Camera, Intercom, Intrusion Zone and Point schedules have no plan Sheet column (they name the detail only); the Patching Schedule names neither the Sheet nor the detail. Only the Cable Schedule names both. My jobs have no AV or Paging schedule to test. Code, low, owner: schedules and tables.
- Check 1 (passed; Drawing List rows, "See ..." notes and Cable Schedule detail references all open the right Sheet). Reference cells that are not links: the Enclosure Schedule's Panel Layout Drawing cells and the Board Schedules' Typical Wiring Detail cells on G01, and the detail cells of the panel schedules on H01 or H02. Davion G01 (H01 twice, "A1 (L01)" twice) and H01 (12); PD G01 (H02, 23 times), H01 (46), H02 (1); Avon G01 (9), H01 (3); Calvary G01 (5), H01 (3). The Cable Schedule, Legend, Drawing List, plan bubbles and "See C01" notes all link. Code, low, owner: lead thread (links).
- The title block has no job number field. SE-011 prints one (wrongly on some sheets). Nothing to disagree, so check 9 is not failed for it.
- "TBD" as maker and part of the camera junction box rows in the Bill of Materials (Davion G08, PD G06, Calvary G05, Community and Welcome G02). TBD is in the Abbreviations list, so I did not count it as a template word. Job data.

## Davion: EQUAL on looks, final EQUAL (fails 6, 8, 9)

Fifth-pass faults:
- IDF label over symbols (B01, office wing): STILL, a little worse. The bubble of C-1-12 now covers the word "IDF", so the label reads "(Electric [ACP]om 144)".
- K01 Intercom Schedule, one row alone on a sheet: STILL.
- G02 tables under the wall layout smaller than the rack's: STILL (5.0 pt under the wall, 6.0 pt under the rack).
- B02 "TO IDF" under two arrowheads by C-2-01: STILL.

New, from the nine checks:
- Check 6: no cone on any of the 49 cameras (B01, B02). The file has no "View cones" layer.
- Check 8: L01 Door Details, 255 pieces of text at 4.08 pt.
- Check 9: the job name reads "Davion Inc." on 18 Sheets and "Davion" on 12 (C01, C02, G03, G04, G07, G09, S01 to S05, T01).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Office wing | IDF label covered by the ACP symbol and the C-1-12 bubble. | code | low | floor plan engine | A-davion-1.jpg |
| 20 (K01) | Whole sheet | One-row Intercom Schedule alone on a sheet. | code | low | schedules and tables | |
| 11 (G02) | Under the wall layout | 5.0 pt tables beside the rack's 6.0 pt. | code | low | wall and panel layouts | |
| 5 (B02) | Stair, by C-2-01 | "TO IDF" under two arrowheads and a camera symbol. | code | low | floor plan engine | |
| 4, 5 (B01, B02) | All cameras | No view cones (check 6). | job | medium | floor plan engine | A-davion-1.jpg |
| 21 (L01) | Detail text | 4.08 pt (check 8). | code | low | typicals and details | |
| 12 Sheets | Title block | Job name "Davion" where the other 18 read "Davion Inc." (check 9). | code | medium | cover and title block | |

## Cape May PD: EQUAL on looks, final EQUAL (fails 6, 8)

Fifth-pass fault:
- G02 tables under the wall layout about a point smaller than the rack's: STILL (5.0 pt against 6.0 pt).

New, from the nine checks:
- Check 6: no cone on any of the 23 cameras (B01 to B03). No "View cones" layer.
- Check 8: B01 "ACP-1-01 to ACP-1-23" under the ACP box is 4.33 pt. C01 floor-name superscripts ("st", "nd", "rd") are 4.2 pt.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 12 (G02) | Under the wall layout | 5.0 pt text beside the rack's 6.0 pt. | code | low | wall and panel layouts | |
| 4-6 (B01-B03) | All cameras | No view cones (check 6). | job | medium | floor plan engine | A-cape-may-pd-1.jpg |
| 4 (B01) | MDF, under the ACP box | Tag range label 4.33 pt (check 8). | code | low | plan tags and bubbles | A-cape-may-pd-1.jpg |
| 7 (C01) | Floor names | Superscripts 4.2 pt (check 8). | code | low | risers | |

## Avon: WORSE on looks, final WORSE (fails 4)

Fifth-pass faults:
- B01 to B03 backdrop a blurry fire-plan photo: STILL.
- Bubbles about 0.38 in: STILL, low.
- C01 left 60% of the 1st and Ground bands empty: STILL.
- C01 floor-3 tags in the 2nd Floor band: FIXED. The MDF now holds ACP-2-01 to 03 and the bands read GW-2, GW-1, GW-LL.
- C02 one column under a full-width LAN bar: STILL.
- D01 Patching Schedule, 3 rows alone on a sheet: STILL.
- A02 Cable Types: FIXED in part. A1 is listed with its maker. L6 still has no maker (the gap log says the part is not known).

New, from the nine checks:
- Check 4: the 26 wireless locks (WL tags) are on the plans and in no schedule. Search finds WL-1-03 once, on B02. The three ACP rows of the Cable Schedule name no detail.
- New, low: the Cable Schedule heads the ground floor rows "Lower Level" while C01 calls the band "Ground Floor" (known in the gap log).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4-6 (B01-B03) | Backdrop | Blurry fire-plan photo; grid letters, "Playground", "Lincoln Ln." show through. | job | medium | plan tone | A-avon-1.jpg |
| 4-6 | Whole plan | Bubbles about 0.38 in. | code | low | plan tags and bubbles | A-avon-1.jpg |
| 7 (C01) | 1st and Ground bands | Left 60% of two of three bands is empty. | code | low | risers | |
| 8 (C02) | Whole sheet | One column of icons under a full-width LAN bar. | code | low | system diagram | |
| 9 (D01) | Whole sheet | Three rows alone on a sheet. | code | low | schedules and tables | |
| 2 (A02) | Cable Types | L6 has no maker or part. | job | low | job data (hub) | |
| 10 (G01) | Schedules | No schedule lists the 26 locks (check 4). | code | medium | schedules and tables | |
| 10 (G01) | Cable Schedule | "Lower Level" where the riser says "Ground Floor". | code | low | job data (hub) | |

## CPC High Point: EQUAL on looks, final EQUAL (fails 7, 8, 9)

Fifth-pass faults:
- B02 untagged mark in the MDF room: FIXED. EXP-1-01 has a name bubble with a leader; B04 and B05 the same.
- B02 "MDF (Admin Building)" label about twice the height of other plan text: STILL.
- B02 to B05 no room names (source has none); bubbles about 0.38 in: STILL, low.
- C01 one row of three closets on a full sheet: STILL.
- B01 label boxes twice the size of their words: FIXED.

New, from the nine checks:
- Check 4 passes by the ruling. Note: the three EXP Devices have no Typical, so their rows name no detail.
- Check 7: Cable Schedule row LDS-01-01 (G01) has no "To" end.
- Check 8: X03 detail text at 3.71 pt and 4.44 pt; C02 floor-name superscripts 3.88 pt.
- Check 9: the Device Count (G03) prints "LENS, no Typical yet" as the description of the EXP row.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | MDF label | Bold navy label at about twice the height of other plan text. | code | low | floor plan engine | A-cpc-high-point-1.jpg |
| 5-8 (B02-B05) | Whole plan | No room names (source has none); bubbles about 0.38 in. | job | low | floor plan engine | |
| 9 (C01) | Whole sheet | One row of three closets on a full sheet. | code | low | risers | |
| 13 (G01) | Cable Schedule, LDS-01-01 | No "To" end (check 7). | job | low | job data (hub) | |
| 15 (G03) | Device Count, EXP row | Prints "LENS, no Typical yet"; no detail for EXP (check 9). | job | medium | job data (hub) | |
| 20 (X03) | Detail text | 3.71 pt and 4.44 pt (check 8). | code | low | typicals and details | |
| 10 (C02) | Floor names | Superscripts 3.88 pt (check 8). | code | low | risers | |

## Calvary Old Bridge: WORSE on looks, final WORSE (fails 3, 5, 6, 7, 8, 9)

Fifth-pass faults:
- B02 backdrop a tilted, blurry, scribbled sketch on an aerial: STILL.
- B01 "PROOF" watermark, "k-Up/Drop-Off" cut at the edge, picture 45% of the sheet width: STILL.
- B01 two bubble styles: STILL.
- B02 five cone colors over the sketch: STILL.
- G02 one narrow column of tables on a blank sheet: STILL.
- B01 cones on only the three new cameras: STILL. Note 6 on B01 now says so, which reads as a choice.
- B02 bubbles about 0.3 in: STILL.

New, from the nine checks:
- Check 3: B02 is an enlarged plan of the addon wing and has no key plan.
- Check 5: the Legend counts one LENS Expansion; no plan carries an EXP bubble (two untagged marks stand at IDF 1 on B02, the fault CPC had).
- Check 6: the nine existing cameras on B01 have no cone.
- Check 7: Cable Schedule row BB-01-01 (G04) has no "To" end.
- Check 8: the 16 "E" (existing) marks on B01 are 2.75 pt.
- Check 9: the Device Count (G05) prints "LENS, no Typical yet".

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | Backdrop | Tilted, blurry scan of a marked-up sketch on an aerial. | job | high | plan tone | A-calvary-old-bridge-1.jpg |
| 4 (B01) | Backdrop | "PROOF" watermark; "k-Up/Drop-Off" cut at the edge; 45% of the sheet width. | job | medium | plan tone | A-calvary-old-bridge-2.jpg |
| 4 (B01) | Bubbles | Two bubble styles on one sheet. | code | medium | plan tags and bubbles | A-calvary-old-bridge-2.jpg |
| 5 (B02) | Cones | Five cone colors over the sketch. | job, code | low | floor plan engine | A-calvary-old-bridge-1.jpg |
| 10 (G02) | Whole sheet | One narrow column of tables on a blank sheet. | job, code | medium | wall and panel layouts | |
| 4 (B01) | Cones | Existing cameras have no cone (check 6). | code | low | floor plan engine | A-calvary-old-bridge-2.jpg |
| 5 (B02) | Bubbles | About 0.3 in. | code | low | plan tags and bubbles | |
| 5 (B02) | Whole sheet | No key plan on an enlarged plan (check 3). | job | low | floor plan engine | |
| 5 (B02) | IDF 1 | EXP has no bubble; Legend counts one (check 5). | job | low | plan tags and bubbles | A-calvary-old-bridge-1.jpg |
| 12 (G04) | Cable Schedule, BB-01-01 | No "To" end (check 7). | job | low | job data (hub) | |
| 4 (B01) | Existing marks | "E" at 2.75 pt (check 8). | code | low | plan tags and bubbles | |
| 13 (G05) | Device Count, EXP row | Prints "LENS, no Typical yet" (check 9). | job | low | job data (hub) | |

## Camden Academy: WORSE (missing plan only), final WORSE (fails 3, 6)

Fifth-pass faults:
- D01 Patching Schedule, two rows alone on a sheet: STILL.
- C01 labels and cloud smaller than Public Works' same diagram: STILL.
- Scale 1" = 20'-0" on B01 with nothing drawn to scale: STILL. The gap log shows it was cleared, then put back on purpose so the two cables keep a length.
- Callout arrowhead lands on the SOL symbol: STILL.

New, from the nine checks:
- Check 3: B01 states a scale and has no north arrow and no bar scale.
- Check 6: neither camera has a cone.
- Note for check 9 (not failed): the title block has no address line; the school's name prints twice.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 6 (D01) | Whole sheet | Two-row Patching Schedule alone on a sheet. | code | low | schedules and tables | |
| 5 (C01) | Labels | Labels and cloud smaller than on Public Works' diagram. | code | low | system diagram | |
| 4 (B01) | Title block | Scale stated, nothing to scale, no bar scale or north arrow (check 3). | job, code | low | cover and title block | |
| 4 (B01) | Pole | Callout arrowhead lands on the SOL symbol. | code | low | plan tags and bubbles | |
| 4 (B01) | Cameras | No view cones (check 6). | job | low | floor plan engine | |
| all | Title block | No address line. | job | low | job data (hub) | |

But for the missing plan this set would be EQUAL on looks.

## Cape May Community Center, Welcome Center, Public Works: WORSE (missing plan only), final WORSE

Fifth-pass faults:
- Community, Welcome D01 Patching Schedule alone on a sheet (10 and 5 rows): STILL.
- C01 one or two icons on a full sheet: STILL on all three.
- Public Works A02 "Fixed camera, interior" for the pole camera: FIXED ("Fixed camera, exterior (CR63-E)").
- Public Works A02 Abbreviations list CR, DC and GB on a one-camera job: STILL.

New, from the nine checks (all follow from the missing plan, but for the Legend row):
- Check 4: Community and Welcome Cable Schedule rows read "Unplaced" in the Sheet column. Public Works' tag is found on G01 only.
- Check 5: the Device Count says "n not on a plan" for every camera; there are no bubbles to count. Legend and Device Count agree (10 and 5). Public Works' Legend row has no Qty at all.
- Check 6: no cones.
- Check 7: Community and Welcome Cable Schedules have no Length column (10 and 5 runs, no footage in the Bill of Materials). Public Works has no cable.

| Job | Page | Where | Fault | Side | Severity | Owning area |
|---|---|---|---|---|---|---|
| Community, Welcome | 5 (D01) | Whole sheet | Patching Schedule of 10 or 5 rows alone on a sheet. | code | low | schedules and tables |
| all three | 4 (C01) | Whole sheet | One or two icons on a full sheet. | code | low | system diagram |
| Public Works | 2 (A02) | Abbreviations | Lists CR, DC and GB on a one-camera job. | code | low | symbols and legend |
| Public Works | 2 (A02) | Symbols | The one Legend row has no Qty (check 5). | code | low | symbols and legend |
| Community, Welcome | 7 (G02) | Cable Schedule | No Length column; Sheet reads "Unplaced" (checks 4, 7). | job | medium | job data (hub) |

But for the missing plan each of the three would be EQUAL on looks.

## One line per job

- Avon: WORSE, 8 faults (0 high), top fault: plan backdrop is a blurry fire-plan photo. Fails check 4.
- CPC High Point: EQUAL, 7 faults (0 high), top fault: "LENS, no Typical yet" printed for the EXP Devices. Fails 7, 8, 9.
- Calvary Old Bridge: WORSE, 12 faults (1 high), top fault: B02 backdrop is a scribbled, blurry sketch. Fails 3, 5, 6, 7, 8, 9.
- Camden Academy: WORSE for the missing plan only, 6 faults (0 high), top fault: two-row Patching Schedule alone on a sheet. Fails 3, 6.
- Cape May Community Center: WORSE for the missing plan only, 3 faults (0 high), top fault: Cable Schedule with no lengths. Fails 4, 5, 6, 7.
- Cape May PD: EQUAL, 4 faults (0 high), top fault: no view cones on 23 cameras. Fails 6, 8.
- Cape May Public Works: WORSE for the missing plan only, 3 faults (0 high), top fault: one icon on the System Diagram sheet. Fails 4, 5, 6.
- Cape May Welcome Center: WORSE for the missing plan only, 3 faults (0 high), top fault: Cable Schedule with no lengths. Fails 4, 5, 6, 7.
- Davion: EQUAL, 7 faults (0 high), top fault: no view cones on 49 cameras. Fails 6, 8, 9.

WORSE jobs that would be EQUAL with only a clean backdrop: Avon. Calvary would not: two bubble styles on B01 and the lone G02 table column remain (both medium).

What would make a job BETTER soonest: Cape May PD needs cones on its 23 cameras and two text sizes raised (the 4.33 pt tag range label, the 4.2 pt riser superscripts). Davion needs cones, the L01 detail text raised from 4.08 pt, and one job name in the title block.

## Faults that repeat, by owning area, most common first

1. Floor plan engine (5 jobs): no view cones on Davion, PD, Camden (job side: cones are not turned on) and on Calvary's existing cameras (code: a camera with no Typical cannot take a cone); closet label over symbols (Davion) and oversized (CPC); "TO IDF" under arrowheads (Davion B02); no key plan on Calvary's enlarged plan.
2. Schedules and tables (5 jobs: Avon, Camden, Community, Welcome, Davion): a schedule of 1 to 10 rows alone on a sheet; no schedule for Avon's 26 wireless locks. Code.
3. System diagram (5 jobs: three satellites, Avon, Camden): one or two icons, or one column, on a full sheet. Code, low.
4. Job data (hub) (5 jobs): "LENS, no Typical yet" and a cable with no "To" end on CPC and Calvary; no cable lengths on Community and Welcome; L6 maker on Avon; no address on Camden.
5. Plan tags and bubbles (5 jobs): bubbles 0.3 to 0.38 in (Avon, CPC, Calvary); two bubble styles and 2.75 pt "E" marks on Calvary B01; 4.33 pt tag range label on PD; EXP with no bubble on Calvary; arrowhead on a symbol (Camden).
6. Wall and panel layouts (3 jobs: Calvary, PD, Davion): one unsurveyed wall as a narrow column (Calvary, medium); 5.0 pt tables under a wall layout beside 6.0 pt rack tables (PD, Davion).
7. Risers (4 jobs: CPC, Avon, PD): one row of closets on a full sheet; empty lower bands; floor-name superscripts under 4.5 pt (PD C01 4.2 pt, CPC C02 3.88 pt).
8. Typicals and details (2 jobs): text under 4.5 pt on Davion L01 (4.08 pt) and CPC X03 (3.71 pt).
9. Plan tone (2 jobs: Calvary, Avon): poor source pictures. Job side, high and medium.
10. Cover and title block (2 jobs): two job names across Davion's Sheets (code); scale with no bar on Camden B01.
11. Symbols and legend (Public Works): no Qty on the Legend row; unused abbreviations.
12. Links (4 jobs: Davion, PD, Avon, Calvary): Sheet names in the Enclosure, Board and panel schedules are not links. Code, low, lead thread.
13. Schedules with no plan Sheet column (all jobs): Camera, Intercom, Intrusion Zone, Point; Patching names neither Sheet nor detail. Code, low.

Fixed since the fifth pass: Avon's riser floor tags and A1 in Cable Types; CPC's EXP bubbles and B01 label boxes; Public Works' "interior" camera name.
