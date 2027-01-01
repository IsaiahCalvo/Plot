# Look pass 6, helper B (Nov 10, build 87d5701e)

Ten jobs. Looks only; no job file changed. Worked from copies of each job's main PDF taken at 01:03 UTC by the earlier helper B (cut off by a restart). I checked the copies against the job folders at 01:14: same sizes, all stamped 01:01 UTC Nov 10 (after 00:58).

Bar: Schneider's SE-011 as measured in the third pass. I did not render SE-011 again and did not open the ClickUp originals.

Not checked by eye: detail and typical sheets, Kent's wall sheets and schedules past D03, Fort Lee B01, Mountainside B01 beyond one crop. Those were covered by the scripts only. Left out as told: Hazlet's rub-out patches, 0.12 in symbol ink, one-closet risers.

Pictures are in `img/` with the prefix `B-`. Side: job = fixable with the CLI or the job's data; code = how Plot draws.

## Result table

P = pass, F = fail, - = nothing to test (no camera).

| Job | Looks | 1 links | 2 bookmarks | 3 north, bar, key | 4 tag search | 5 counts | 6 cones | 7 cable lengths | 8 text 4.5 pt | 9 title block | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Englewood Parks | WORSE (close) | P | P | P | P | P | P | P | P | P (ruling 1) | WORSE |
| Fort Lee BOE | WORSE | P | P | P | P | P | - | P | P | F (ruling 2) | WORSE |
| Hazlet Schools | WORSE | P | P | F | P | F | - | F | F | P (ruling 1) | WORSE |
| Hillsdale GGW | EQUAL | P | P | P | F | F | - | P | F | P | EQUAL |
| Kent Place | EQUAL | P | P | P | P | P | F | P | F | F (ruling 2) | EQUAL |
| Manchester HS | EQUAL | P | P | F | F | P | - | P | P | P | EQUAL |
| Maria Varisco | EQUAL | P | P | F | P | P | P | F | P | P | EQUAL |
| Mountainside Schools | EQUAL | P | P | P | P | P | - | P | F | P (ruling 1) | EQUAL |
| Noor-Ul-Iman | EQUAL | P | P | P | P | P | P | P | P | P | BETTER |
| Noor-Ul-Iman Add-on | EQUAL | P | P | P | P | P | P | P | P | P | BETTER |

Two jobs are BETTER: Noor-Ul-Iman and Noor-Ul-Iman Add-on. Englewood passes all nine checks and is held back by looks alone.

## Rulings I need from the lead (scored as shown until told otherwise)

1. Check 9, multi-site jobs. Englewood, Hazlet and Mountainside print the job name the same on every Sheet, but each plan Sheet prints its own site's name and address in place of the district line (Englewood B01 to B06 and C02; Mountainside B01, B02; Hazlet B01 to B04 read "Hazlet, NJ" where the other ten read "421 Middle Road, Hazlet, NJ 07730"). I took this as meant and scored P. Read to the letter it is a fail on all three. Hazlet's bare "Hazlet, NJ" looks like a gap, not a site address, either way.
2. Check 9, revision rows. Fort Lee C01 and C02 show only revision 1 (the other 11 Sheets show 0 and 1). Kent C02 shows only revision 2, and G05 and H03 show 1 and 2 (the other 41 Sheets show 0, 1 and 2). It looks as if a Sheet added later lists only the revisions since it was added. I scored F, as the check says "the same on every Sheet". If this is meant, Fort Lee and Kent pass 9.
3. Check 5, Device Count leaves out Devices that are not in the contract. Hazlet: Legend 30, bubbles 30, Device Count 26 (the four existing head ends). Hillsdale: Legend 143, bubbles and boxes 143, Device Count 123 (the 20 future locks). Scored F; nothing on the Device Count says what is left out.
4. Check 3, NTS plans. Hazlet B01 to B04 and Varisco B04 are NTS, so they carry no bar scale (Varisco B04 has no north arrow either). Scored F.
5. Check 7, "both ends". Every row I tested names the From Device and the Termination Location. The "To" cell (switch and port) is blank on many rows where the switch is by others (Englewood 51 of 60 rows, Hillsdale 11, Manchester 1). I scored that P. Helper A failed CPC and Calvary for one blank "To" each; if a blank "To" fails, Englewood, Hillsdale and Manchester fail 7.

## How each check was done

- 1 links: script (PyMuPDF). Every link's words and target Sheet read. Sheet-number links must land on that Sheet; Typical-code links must land on a Sheet whose text has "Type <code> Detail" or "Layout". No wrong target on any of the ten. On Kent B01 and B02 ten bubble links picked up a neighbour's words in the read; their targets are right. Not clicked in a viewer.
- 2 bookmarks: script. One outline entry per page, in order, each starting with the Sheet number and carrying the title.
- 3: script for the "N" word and the bar's tick labels on each B Sheet, and for "KEY PLAN"; partial plans judged by eye.
- 4: script. Every plan tag searched in every schedule; three tags per job counted per Sheet; scored by the lead's ruling.
- 5: script for unique plan tags by prefix; Legend Qty and Device Count read from the page text.
- 6: script (translucent tinted fills per plan Sheet against camera tags, and the "View cones" layer), then by eye.
- 7: script over the Cable Schedule tables (Length, From, Termination Location, To per row). Kent and Mountainside tested for Length only (their tables did not extract).
- 8: script (span size scaled to 11x17, title block fine print left out). Text inside backdrop pictures and Kent's vector backdrop (0.5 to 0.6 pt room names) not counted.
- 9: script. Title block lines of every Sheet grouped (Sheet number, title, scale, "n of N" left out); page text searched for template words.

## Seen on every job (not counted as a fail)

- Check 4, one code fault: Camera, AV/Paging, Intrusion Zone and Point schedules have no plan Sheet column; the Patching Schedule names neither Sheet nor detail. Only the Cable Schedule names both. Code, low, owner: schedules and tables.
- Check 1, reference cells that are not links. Board Schedule "Typical Wiring Detail" cells ("A1 (L01)", "M1 (M01)"), Enclosure Schedule "Panel Layout Drawing" cells (H01 to H03) and the detail cells on the panel layout Sheets: Hillsdale G01 (38), H01 (13), H02 (3); Kent G01 (17), H01 (14), H02 (4), H03 (4); Manchester G01 (2), H01 (4); Varisco H01 (4), H02 (1); Englewood G01 (one "G02"). Kent's key plan labels "B01" and "B02" are not links either. Code, low, owner: lead thread (links).
- The title block has no job number field. Nothing to disagree.
- "TBD" as maker and part on junction box and similar rows of the Bill of Materials (Englewood G05, Kent G12 and G13, Manchester G03, Varisco G03, Noor G02, Add-on G02). TBD is in the Abbreviations list; not counted as a template word. Job data.
- No street address in the title block or on the cover: Noor, Noor Add-on. Not failed (as helper A did for Camden). Job data, low.
- The job name prints twice in the title block (name line and client line the same): Hazlet, Varisco, Mountainside. Job data, low.

## Englewood Parks: WORSE on looks (close), final WORSE (passes all nine)

Fifth-pass faults:
- G03 one small wall (Garrett Field House) of tables alone on a sheet: STILL.
- Loose "SW (by others)" box in the Mackay Park Offices closet (C01): FIXED (joined under the PoE switch).
- Camera list ends "and 6 more" (C03): STILL.
- Indoor cameras on the roof photo (B01, B03, B04): STILL (the notes say so).
- B02 enlarged view blurry, lower half of the sheet blank: STILL. B-englewood-parks-1.jpg.
- Haze on B01 and B02 against B03 to B06: STILL.
- Solar Power under the radios, no Cellular Network cloud (C03): STILL.
- C-1-29 bubble cut by the enlarged view's edge (B02): FIXED. The view still shows no cones.
- "NS-5AC Radio" box with no line (C02): FIXED (gone).
- Bill of Materials runs a short tail onto G06: STILL.

Nine checks: all pass. 269 links, none wrong. Legend 64, Device Count 64, 64 tags on the plans. Cones on all 59 cameras. 60 cable rows, all with a length.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | enlarged view | Blurry source, no cones in the view, lower half of the sheet blank. | job | medium | plan tone | B-englewood-parks-1.jpg |
| 4, 5 (B01, B02) | backdrop | Hazier than B03 to B06. | job | low | plan tone | |
| 4, 6, 7 | roofs | Indoor cameras drawn on the roof photo. | job | low | job data (hub) | |
| 18 (G03) | whole sheet | One small table-only wall alone on a sheet. | code | low | wall and panel layouts | |
| 12 (C03) | camera list | "and 6 more"; solar kit under the radios, no cellular cloud. | code | low | system diagram | |
| 21 (G06) | whole sheet | Short Bill of Materials tail on its own sheet. | code | low | schedules and tables | |

## Fort Lee BOE: WORSE on looks, final WORSE (fails 9)

Fifth-pass faults:
- Backdrop is the owner's marked-up scan (B01, B02): STILL.
- Long diagonal speaker lines; bubbles on "200", "202": STILL.
- One-row Patching Schedule alone on sheet 8: STILL.
- PA-2-01 cable half jammed against the divider (B02): not looked at closely this pass.

Nine checks: check 9 fails. C01 and C02 show revision row 1 only; the other 11 Sheets show rows 0 and 1.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5 (B01, B02) | backdrop | Owner's marked-up scan with handwriting and photo ground. | job | medium | plan tone | |
| 5 (B02) | rooms 200, 202 | Bubbles on the room numbers; long diagonal lines. | job | low | floor plan engine | |
| 8 (D01) | whole sheet | One-row Patching Schedule alone on a sheet. | code | low | schedules and tables | |
| 6, 7 (C01, C02) | title block | Revision row 0 missing (check 9). | code | low | cover and title block | |

## Hazlet Schools: WORSE on looks, final WORSE (fails 3, 5, 7, 8)

Fifth-pass faults:
- B01 plan title cut at the right ("Grades 5 & 6", "Floor Plan"): STILL. B-hazlet-1.jpg.
- B04 scan with hand-written names: STILL.
- PA-1-04 alone in its closet with no line (C01): FIXED in part. A note beside it now says "Survey only: existing PA head end to remain".
- Existing head ends drawn as new plywood boards (G01, G02): FIXED. One sheet of three table-only "Existing Conditions" columns.
- Cover has no street address: FIXED.
- "SEE NOTE" texts loose with no leader (B01, B02): STILL, and they are 4.33 pt.

Nine checks:
- 3: B01 to B04 are NTS and carry no bar scale (north arrow is there).
- 5: Legend 30 and 30 bubbles; Device Count 26 (the four existing head ends are left out).
- 7: the Cable Schedule (G02) has no Length column; 26 rows.
- 8: "SEE NOTE n" at 4.33 pt (B01, B02, eight places); the "E" status mark at 2.6 pt (B01 to B04); floor-name superscripts at 3.81 pt (C01).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | top right | Plan title cut at the picture's edge. | job | medium | plan tone | B-hazlet-1.jpg |
| 7 (B04) | backdrop | Scan with hand-written names. | job | medium | plan tone | |
| 4, 5 | plan | "SEE NOTE" texts loose, no leader, 4.33 pt (check 8). | job | low | floor plan engine | |
| 4-7 | plan | NTS, no bar scale (check 3). | job | medium | plan tone | |
| 11 (G02) | Cable Schedule | No Length column (check 7). | job | medium | job data (hub) | |
| 11 (G02) | Device Count | 26 where the Legend says 30 (check 5). | code | low | schedules and tables | |
| 4-7 | existing marks | "E" at 2.6 pt (check 8). | code | low | plan tags and bubbles | |
| 8 (C01) | floor names | Superscripts 3.81 pt (check 8). | code | low | risers | |
| 4-7 | title block | Address reads "Hazlet, NJ" only. | job | low | job data (hub) | |

## Hillsdale GGW: EQUAL on looks, final EQUAL (fails 4, 5, 8)

Fifth-pass faults:
- Three table-only walls on one sheet (G02): STILL.
- Tag text 4.4 pt (B01): FIXED. Tags measure 6.2 pt on B01 to B03.

Nine checks:
- 4: the 91 wireless-lock tags (CR) are on the plans and in no schedule. Search finds CR-2-03 once, on B02. The Point Schedule lists the doors by point name, not by tag.
- 5: Legend 143, 143 on the plans; Device Count 123 (the 20 future locks are left out).
- 8: the "F" future mark is 2.75 pt (20 places, B01 and B02); the tag range under the ACP box is 4.33 pt (B01, B02).

New: B02, two future-lock bubbles (CR-2-31, CR-2-32) stand in white space west of the building, beside the notes.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 11 (G02) | whole sheet | Three walls as tables only. | job | low | wall and panel layouts | |
| 5 (B02) | left of the plan | Two future-lock bubbles outside the building. | job | low | floor plan engine | B-hillsdale-1.jpg |
| 10, 18, 19 | schedules | No schedule lists the 91 wireless locks by tag (check 4). | code | medium | schedules and tables | |
| 14 (G05) | Device Count | 123 where the Legend says 143 (check 5). | code | low | schedules and tables | |
| 4, 5 | future marks | "F" at 2.75 pt (check 8). | code | low | plan tags and bubbles | B-hillsdale-1.jpg |
| 4, 5 | under the ACP box | Tag range 4.33 pt (check 8). | code | low | plan tags and bubbles | |

## Kent Place: EQUAL on looks, final EQUAL (fails 6, 8, 9)

Fifth-pass faults:
- Bubbles and symbols on "SECURITY", "LAUNDRY", "VENDING", "GENDER" (B02): STILL, low.
- Tags small on Arch D: STILL. At 11x17 they are 4.8 pt on B01 and B04, 4.1 pt on B02, 5.7 pt on B03 (8.7 to 12 pt on the Arch D sheet).
- Key plan hatched box: STILL.
- Seven "AMP" boxes as one strip; AMP leaders cross speaker tags (B02): STILL. The jammed "A1,(2)U1" is FIXED in part ("A1+2" on three amplifiers; four still read "A1,U1" tight to the divider). B-kent-place-1.jpg.

Nine checks:
- 6: no cone on any of the 102 cameras (B01, B03, B04).
- 8: B02 tags and codes 4.1 pt (335 pieces) and 3.99 pt; L01 detail text 3.85 pt (237 pieces); C01 superscripts 3.05 pt; bar scale labels and "KEY PLAN" 4.33 pt (B01 to B04); key plan Sheet labels 3.46 pt; the Patching Schedule note 4.33 pt (D01 to D05).
- 9: C02 shows revision row 2 only; G05 and H03 show rows 1 and 2; the other 41 Sheets show 0, 1 and 2.

New: B04 backdrop prints far paler than B01 to B03 (walls barely show).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | MDF | Seven AMP boxes in one strip, leaders cross tags, bubbles on room names. | code, job | low | symbols and legend | B-kent-place-1.jpg |
| 7 (B04) | backdrop | Much paler than B01 to B03. | job | low | plan tone | |
| 4, 6, 7 | all cameras | No view cones (check 6). | job | medium | floor plan engine | |
| 5 (B02) | tags | 4.1 pt at 11x17 (check 8). | code | low | plan tags and bubbles | |
| 36 (L01) | detail text | 3.85 pt (check 8). | code | low | typicals and details | |
| 8 (C01) | floor names | Superscripts 3.05 pt (check 8). | code | low | risers | |
| 4-7, 10-14 | bar scale labels, key plan labels, Patching note | 3.46 to 4.33 pt on Arch D (check 8). | code | low | cover and title block | |
| 9, 20, 35 (C02, G05, H03) | title block | Revision rows missing (check 9). | code | low | cover and title block | |

## Manchester HS: EQUAL on looks, final EQUAL (fails 3, 4)

Fifth-pass faults:
- Hairline routes across rooms (B01): STILL, low.
- Wall sheet tables only (G02): not looked at this pass; no fix is listed for it.
- One-row Patching Schedule alone on sheet 7: STILL.
- Grey pad behind each lock symbol (B01): STILL. B-manchester-1.jpg.

Nine checks:
- 3: B01 is the locker-room part of the lower level and has no key plan (by eye).
- 4: the 17 wireless-lock tags (CR) are on the plan and in no schedule. The Point Schedule lists points 101 to 122 by room, not by tag.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | every lock | Grey pad behind the symbol. | code | low | symbols and legend | B-manchester-1.jpg |
| 9 (G02) | whole sheet | Table-only wall, mostly blank (carried from pass five). | job | low | wall and panel layouts | |
| 7 (D01) | whole sheet | One-row Patching Schedule alone. | code | low | schedules and tables | |
| 4 (B01) | whole sheet | Partial plan, no key plan (check 3). | job | low | floor plan engine | |
| 8 (G01) | Point Schedule | Locks listed by point number, not by tag (check 4). | code | medium | schedules and tables | |

## Maria Varisco: EQUAL on looks, final EQUAL (fails 3, 7)

Fifth-pass faults:
- B04 music room on a half-sheet evacuation plan: STILL.
- B03 aerial turned sideways: STILL (north arrow points right).
- Wall sheet tables only: not looked at this pass; no fix is listed for it.
- Indoor cameras and runs on the roof photo (B02): STILL.
- B01 aerial edge to edge against the frame: STILL.

Nine checks:
- 3: B04 is NTS with no north arrow and no bar scale; B02 (Cafe and Hall) and B04 (Music Room) are partial plans with no key plan.
- 7: four Cable Schedule rows have no length, all on B04: ACP-1-02, CR-D-01-02, DC-D-01-02, LU-D-01-02.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 7 (B04) | whole sheet | Evacuation-plan backdrop on half the sheet; NTS, no north arrow, no key plan (check 3). | job | medium | plan tone | |
| 6 (B03) | backdrop | Aerial sideways. | job | low | plan tone | |
| 5 (B02) | roof | Indoor cameras on the roof photo; no key plan (check 3). | job | low | job data (hub) | |
| 4 (B01) | whole plan | Aerial runs to the frame left and right. | job | low | floor plan engine | |
| 11 (G01) | whole sheet | Walls as tables only (carried from pass five). | job | low | wall and panel layouts | |
| 12 (G02) | Cable Schedule | Four rows with no length (check 7). | job | low | job data (hub) | |

## Mountainside Schools: EQUAL on looks, final EQUAL (fails 8)

Fifth-pass faults:
- Loose "K" by each keypad (B01, B02): STILL. B-mountainside-1.jpg.
- Riser address line is Beechwood's only (C01): FIXED (district line; each school has its heading).
- Deerfield trunk thinner and greyer than Beechwood's (C01): FIXED.
- Blurry backdrop, plan about half the sheet (B01, B02): STILL in part; B02 now fills about 70%.
- Patching Schedule (two rows) alone on a sheet: STILL. Enclosure Schedule alone on a sheet: not looked at this pass.

Nine checks:
- 8: bar scale labels 4.33 pt at 11x17 (B01, B02); Patching Schedule note 4.33 pt (D01); S07 detail text 4.29 pt (71 pieces).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5 | each keypad | Loose "K" beside the symbol. | job | low | symbols and legend | B-mountainside-1.jpg |
| 4, 5 | backdrop | Soft source picture. | job | low | plan tone | |
| 8, 9 | whole sheets | Two-row and one-row schedules each alone. | code | low | schedules and tables | |
| 20 (S07) | detail text | 4.29 pt (check 8). | code | low | typicals and details | |
| 4, 5, 8 | bar scale labels, Patching note | 4.33 pt on Arch D (check 8). | code | low | cover and title block | |

## Noor-Ul-Iman: EQUAL on looks, final BETTER

Fifth-pass fault:
- C-1-01's cone over the east wall dimensions (B01): STILL, low.

Nine checks: all pass. 27 links, none wrong (Drawing List, "See C01", Legend and Cable Schedule detail and Sheet cells). Bookmarks for all 10 Sheets. North arrow and bar scale on B01. Legend 8, Device Count 8, 8 bubbles. Eight cones. Eight cable rows, each with a length. No text under 4.5 pt. Title block the same on all 10 Sheets.

Open, low: the cone over the dimensions (job, floor plan engine); no street address on the cover or title block (job data).

## Noor-Ul-Iman Add-on: EQUAL on looks, final BETTER

Fifth-pass faults:
- Three indoor cameras and the MDF on the roof photo (B01): STILL.
- Wall sheet tables only (G01): STILL.

Nine checks: all pass. 37 links, none wrong. Bookmarks for all 11 Sheets. North arrow and bar scale on B01. Legend 6, Device Count 6, 6 bubbles. Six cones. Six cable rows, all with a length, From, Termination Location and To. No text under 4.5 pt. Title block the same on all 11 Sheets.

Open, low: indoor cameras on the roof photo (job data); table-only wall (job, wall and panel layouts); no street address (job data).

## One line per job

- Englewood Parks: WORSE (close), 6 faults (0 high), top fault: B02 enlarged view blurry with half the sheet blank. Passes all nine.
- Fort Lee BOE: WORSE, 4 faults (0 high), top fault: plan backdrop is the owner's marked-up scan. Fails 9.
- Hazlet Schools: WORSE, 9 faults (0 high), top fault: B01 plan title cut; NTS plans with no cable lengths. Fails 3, 5, 7, 8.
- Hillsdale GGW: EQUAL, 6 faults (0 high), top fault: 91 wireless locks in no schedule. Fails 4, 5, 8.
- Kent Place: EQUAL, 8 faults (0 high), top fault: no view cones on 102 cameras. Fails 6, 8, 9.
- Manchester HS: EQUAL, 5 faults (0 high), top fault: 17 wireless locks in no schedule. Fails 3, 4.
- Maria Varisco: EQUAL, 6 faults (0 high), top fault: B04 evacuation-plan backdrop, NTS. Fails 3, 7.
- Mountainside Schools: EQUAL, 5 faults (0 high), top fault: text under 4.5 pt on S07 and the bar scales. Fails 8.
- Noor-Ul-Iman: BETTER, 1 fault (0 high), top fault: cone over the east wall dimensions.
- Noor-Ul-Iman Add-on: BETTER, 2 faults (0 high), top fault: indoor cameras on the roof photo.

WORSE jobs that would be EQUAL with only a clean backdrop: Fort Lee, Englewood (it would then be BETTER, as it passes all nine), Hazlet (plain plans also bring a scale, so checks 3 and 7 could follow).

What would make a job BETTER soonest: Mountainside needs three text sizes raised (S07 detail text, bar scale labels on Arch D, the Patching note). Manchester needs a key plan on B01 and the locks listed by tag. Varisco needs B04 to scale with a north arrow, key plans on B02 and B04, and four lengths.

## Faults that repeat, by owning area, most common first

1. Schedules and tables (7 jobs). Wireless locks in no schedule by tag (Hillsdale 91, Manchester 17: code, medium); Device Count leaves out existing or future Devices without saying so (Hazlet, Hillsdale); a one- or two-row schedule alone on a sheet (Fort Lee, Manchester, Mountainside); short Bill of Materials tail (Englewood).
2. Plan tone and backdrop (6 jobs: Fort Lee, Hazlet, Englewood, Varisco, Mountainside, Kent B04). Job side. NTS plans follow from it (Hazlet, Varisco B04).
3. Text under 4.5 pt at 11x17 (4 jobs, code). Status marks "E" and "F" at 2.6 to 2.75 pt (Hazlet, Hillsdale); riser floor-name superscripts 3.05 to 3.81 pt (Kent, Hazlet); detail text on Kent L01 (3.85 pt) and Mountainside S07 (4.29 pt); bar scale labels, key plan labels and the Patching note at 4.33 pt on Arch D sheets (Kent, Mountainside); tag range label under the ACP box 4.33 pt (Hillsdale); Kent B02 tags 4.1 pt.
4. Wall and panel layouts (5 jobs: Englewood, Hillsdale, Manchester, Varisco, Noor Add-on). Unsurveyed walls print tables only. Job side (survey data).
5. Floor plan engine (6 jobs). No cones on Kent (job: cones not turned on); no key plan on partial plans (Manchester, Varisco B02 and B04); bubbles on room names (Fort Lee, Kent); bubbles outside the building (Hillsdale B02); loose "SEE NOTE" (Hazlet); cone over dimensions (Noor).
6. Cover and title block (2 jobs, 3 more if ruled so). Revision rows missing on Sheets added later (Fort Lee C01, C02; Kent C02, G05, H03). Site address in place of the district line on plan Sheets (Englewood, Hazlet, Mountainside), scored P pending the lead.
7. Job data (hub) (5 jobs). Indoor cameras on a roof photo (Englewood, Varisco, Noor Add-on); no cable lengths (Hazlet all, Varisco four rows); no street address (Noor, Noor Add-on); "Hazlet, NJ" address on plan Sheets.
8. Symbols and legend (3 jobs). AMP strip (Kent); grey pad (Manchester); loose "K" (Mountainside).
9. System diagram (1 job). "and 6 more", solar kit under the radios (Englewood).
10. Links (5 jobs). Board, Enclosure and panel schedule reference cells are not links. Code, low, lead thread.
11. Schedules with no plan Sheet column (all jobs). Code, low.

Fixed since the fifth pass: Hillsdale tags (6.2 pt); Hazlet wall sheets, cover address, PA-1-04 note; Mountainside riser address and trunk; Englewood C-1-29 bubble, loose SW box and radio box; Kent "A1+2" on three amplifiers.
