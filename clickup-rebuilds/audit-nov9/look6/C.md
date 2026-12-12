# Look pass 6, helper C (Nov 10, build 87d5701e)

Nine jobs. Looks only; no job file changed. Worked from copies of each job's main PDF taken at 01:03 UTC and checked byte for byte against the job folders at 01:14 UTC. All nine are stamped 01:01 or 01:02 UTC Nov 10 (after 00:58, as the brief asks). St Leos is "St Leos-check.pdf", the only current PDF in that folder.

This report was finished by a second helper C after the first was cut off by a restart. The first helper's PDF copies, page renders and ten proof pictures were reused after checking them against the current PDFs; every script check was run again from scratch.

Bar: Schneider's SE-011 as judged in my earlier passes. I did not render SE-011 again and did not open the ClickUp originals.

Not checked: detail and typical sheets beyond thumbnails and the font-size script; later schedule sheets beyond thumbnails. Left out as told: one-closet risers that fill a third to 60% of the sheet, YMCA bubbles on their symbols, the grey of South Amboy B01 to B03, 0.12 in symbol ink.

Pictures are in `img/` with the prefix `C-`. Side: job = fixable with the CLI or the job's data; code = how Plot draws.

## Result table

P = pass, F = fail, - = nothing to test (no camera).

| Job | Looks | 1 links | 2 bookmarks | 3 north, bar, key | 4 tag search | 5 counts | 6 cones | 7 cable lengths | 8 text 4.5 pt | 9 title block | Final |
|---|---|---|---|---|---|---|---|---|---|---|---|
| River Edge | WORSE (close) | P | P | P | P | P | - | P | F | P | WORSE |
| Saddle River | WORSE (close) | P | P | P | P | P | - | P | P | F | WORSE |
| Saint James | EQUAL | P | P | P | P | P | F | P | P | P | EQUAL |
| Somerset County ES | EQUAL | P | P | P | P | F | - | F | F (half size) | F | EQUAL |
| South Amboy | WORSE | P | P | F | F | F | - | P | F | F | WORSE |
| Specialty Steel | WORSE (close) | P | P | P | P | P | - | P | F (half size) | P | WORSE |
| St Leos | WORSE | P | P | F | F | P | - | P | F | F | WORSE |
| Watchung Hills | EQUAL | P | P | P | P | P | - | F | F | F | EQUAL |
| YMCA Camp Mason | EQUAL | P | P | P | P | P | P | P | P | P | BETTER |

One job is BETTER: YMCA Camp Mason. Two caveats on it are listed under its heading; neither is a fail by the rulings. The nearest after it is Saint James (fails 6 only: no cones on its five cameras).

## Three points that need the lead's ruling

1. Check 8 on Arch D sets (Somerset, Specialty Steel, St Leos). These three are issued at Arch D (36 x 24 in). I scored "at 11x17" by scaling the sheet down to 17 in wide (times 0.472). At Arch D as issued every one of them passes (smallest text 8.6 pt). Scaled to 11x17 they fail, mostly at 4.33 pt. If the rule is meant at the issued size, all three pass check 8; that changes no final verdict (each fails another check or is WORSE on looks, except that Specialty Steel would then pass all nine and still be WORSE on looks).
2. Check 9 and per-Sheet revision rows. On Saddle River, Watchung and South Amboy, Sheets added in a later revision print only the revisions since they were added, so the revision rows differ between Sheets. The check says the rows "read the same on every Sheet", so I failed it. If per-Sheet history is intended, Saddle River and Watchung pass check 9 (South Amboy too). It changes no final verdict.
3. Check 7 and backbones. YMCA's fiber backbone (N2) has no row in the Cable Schedule. Its length (589 ft) is in the Bill of Materials and its two ends (MDF, IDF 1) are on C01 and in B01 note 6, so I passed it. If a cable must have a Cable Schedule row to pass, YMCA fails 7 and drops to EQUAL.

## How each check was done

- 1 links: script (PyMuPDF). Every link annotation read: the words under it and its target Sheet. A link passes when its words name the target Sheet, or when its words are a Typical code and the target Sheet's text holds that code. 2,076 links on the nine sets, none wrong (two flagged by the script on St Leos C01 and one on Saint James B01 were clipped words, checked by hand). Not clicked in a viewer.
- 2 bookmarks: script. One outline entry per page, in page order, each starting with the Sheet number and carrying the title. All nine pass.
- 3 north arrow, bar scale: script (the "N" word and tick labels on each B Sheet), then by eye on the renders. Key plan: by eye.
- 4 tag search: script. Every plan tag counted per Sheet; one sample tag per device type listed; Cable Schedule Typical and Sheet cells read from the extracted tables where the tables extracted (River Edge, Saint James, part of Saddle River, South Amboy and Watchung), by the Sheet links elsewhere. Scored by the ruling.
- 5 counts: script for the plan tags (unique tags per B Sheet by prefix); Legend Qty and Device Count read from the page text and added by hand.
- 6 cones: by eye at 130 dpi, plus the PDF layer list (only YMCA has a "View cones" layer).
- 7 cable lengths: script over the Cable Schedule rows (From, To, Length per row; 358 rows), bad rows read again by hand.
- 8 text size: script (span size in the page text, scaled to a 17 in wide sheet, title block left out). Text inside backdrop pictures is not counted.
- 9 title block: script, then by eye on rendered title block strips for the jobs that differed. Page text searched for template words.

## Seen on every job (not counted as a fail)

- Check 4, one code fault for all jobs: the Camera, AV and Paging, Intercom and Point schedules have no plan Sheet column; the Patching Schedule names neither the Sheet nor the detail. Only the Cable Schedule names both. Code, low, owner: schedules and tables.
- Check 1 passed everywhere (Drawing List rows, "See ..." notes, Legend Typical rows, plan bubbles and Cable Schedule detail and Sheet cells all open the right Sheet). Reference cells that are not links: Somerset G01 (H01 twice, L01 twice, L02 twice) and H01 (4); St Leos G01 (15) and H01 to H04 (11); South Amboy G01 (13) and H01 to H03 (43). New: the Sheet numbers inside the key plan are not links (Watchung B01 to B09, South Amboy B01 to B03). Code, low, owner: lead thread (links).
- The title block has no job number field. Nothing to disagree, so check 9 is not failed for it.
- "TBD" as maker or part number in the Bill of Materials (YMCA G03 three times, Saint James G02, Saddle River G04, Specialty Steel G01 and K01, Somerset G03, South Amboy G07, Watchung G13). TBD is in the Abbreviations list, so not counted as a template word. Job data.
- Patching Schedule (D01) with a few rows alone on a sheet: River Edge 1 row, Specialty Steel 1, Somerset 2, Saddle River 4. Code, low. Listed per job below.

## River Edge: WORSE (close) on looks, final WORSE (fails 8)

Fifth-pass faults:
- B01 enlarged plan is a blown-up raster, soft beside crisp bubbles: STILL. It now sits in its own frame with a title and scale, which helps, but the walls and "MAIN LOBBY" are still blurred.
- B01 site backdrop very pale: STILL.
- C02 shows SW, ACP and IC only, no 24 VDC adapter or UPS: STILL.
- C01 riser small: STILL (known, not counted).
- D01 one row alone: STILL.
- G02 tables only in a narrow column: STILL.

New, from the nine checks:
- Check 8: the two "E" (existing) marks on B01 are 2.75 pt.
- Note for check 5 (passed): the Legend counts four symbols and the plan carries four tags; the Device Count totals 1 because it counts new Devices only.
- Note for check 4 (passed): each tag is on B01 twice, once on the site plan and once on the enlarged plan.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Enlarged plan | Blown-up raster: soft walls and room name beside crisp bubbles. | job | medium | plan tone | C-river-edge-1.jpg |
| 4 (B01) | Site plan | Backdrop very pale: parking stripes and building outline nearly vanish. | job | low | plan tone | |
| 6 (C02) | System diagram | SW, ACP, IC only; no 24 VDC adapter or UPS. | code | low | system diagram | |
| 7 (D01) | Whole sheet | One row alone on a sheet. | code | low | schedules and tables | |
| 9 (G02) | Wall layout | Tables only, in a narrow column left of centre. | job | low | wall and panel layouts | |
| 4 (B01) | Existing marks | "E" at 2.75 pt (check 8). | code | low | plan tags and bubbles | |

A crisp inset would make the looks EQUAL.

## Saddle River: WORSE (close) on looks, final WORSE (fails 9)

Fifth-pass faults:
- B02 bubbles packed at the MDF: FIXED in part. The three AMP symbols are clear now and the cell reads "A1+2". Still: the rings of AMP-1-01, AMP-1-02 and AMP-1-03 touch each other, AMP-1-03 touches SPK-1-57's leader side, and "TO MDF" sits on SPK-1-36's symbol. Down from medium to low.
- B02 faint backdrop under 57 heavy rings; room names under rings: STILL.
- Loose "SEE NOTE 4/5/6": STILL.
- Home runs under bubbles: STILL.
- C01 right 40% blank: STILL (known kind, low).
- C02 "and 3 more" in the speaker list: STILL.
- V02 4 pt notes (known in pass four): FIXED. No text under 4.5 pt anywhere in the set.

New, from the nine checks:
- Check 9: the revision 0 row ("11/03/26 Issued for Review EDC") is missing on C01, C02, D01, V04, V05 and V06; those six print revision 1 only. See ruling point 2.
- D01 Patching Schedule, four rows alone on a sheet.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | Whole plan | Backdrop faint blue-grey; heavy black rings are all the eye sees; room names under rings (Secretary, Reception). | job | medium | plan tone | C-saddle-river-1.jpg |
| 5 (B02) | MDF (Data G-106) | AMP-1-01, -02, -03 rings touch; "TO MDF" on SPK-1-36's symbol. | job | low | plan tags and bubbles | C-saddle-river-1.jpg |
| 5 (B02) | "SEE NOTE 4/5/6" | Loose text in the plan. | job | low | floor plan engine | |
| 5 (B02) | Home runs | Thin lines cross rooms and pass under bubbles. | job | low | floor plan engine | |
| 7 (C01) | Riser | Right 40% blank. | code | low | risers | |
| 8 (C02) | Speakers list | "and 3 more". | code | low | system diagram | |
| 9 (D01) | Whole sheet | Four rows alone on a sheet. | code | low | schedules and tables | |
| C01, C02, D01, V04-V06 | Title block | Revision 0 row missing (check 9). | code | low | cover and title block | |

## Saint James: EQUAL on looks, final EQUAL (fails 6)

Fifth-pass faults:
- C01 riser a third of the sheet: STILL (known, not counted).
- B01 backdrop pale grey; plan fills the middle 40% of the sheet height: STILL.

New, from the nine checks:
- Check 6: none of the five cameras (CH52-E multisensors, B01) has a cone. The file has no "View cones" layer.
- Note for check 9 (passed): the title block and the cover have no address line.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Plan | Backdrop pale grey; plan fills the middle 40% of the sheet height. | job | low | plan tone | C-saint-james-1.jpg |
| 4 (B01) | All cameras | No view cones (check 6). | job | medium | floor plan engine | C-saint-james-1.jpg |
| all | Title block | No address line. | job | low | job data (hub) | |

Cones on the five cameras would make this job BETTER.

## Somerset County ES: EQUAL on looks, final EQUAL (fails 5, 7, 8 at half size, 9)

Fifth-pass faults:
- B01 IC-1-01 cell "A1,L" touches the ring and divider: STILL.
- B01 dark grey smudge blocks left of the gym; ragged lower right wing: STILL.
- C02 LPS-1-01 not shown: STILL.
- D01 two rows alone on an Arch D sheet: STILL.

New, from the nine checks:
- Check 5: the Legend and the Device Count each count one Access Control Panel; on B01 the ACP symbol at the IDF has no bubble. Plan bubbles 4, Legend 5, Device Count 5.
- Check 7: two Cable Schedule rows on G01 have no "To" end: ACP-1-01 (Ethernet, 25 ft) and CR-D-01-01 L2 (Request to Exit, 125 ft).
- Check 8 (at half size only, see ruling point 1): L01 detail text 4.06 pt (277 pieces); B01 "SEE NOTE 4 to 7" and the bar scale labels 4.33 pt; D01 footnote 4.33 pt; G02 one key line 4.43 pt. At Arch D these are 8.6 to 9.4 pt.
- Check 9: on C01 and C02 the job name line reads "Somerset County Educational Services" (the customer name, printed twice) where the other 11 Sheets read "Somerset County ES: Physical Security Updates 2026".

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | IC-1-01 bubble | "A1,L" touches the ring and the divider. | code | low | plan tags and bubbles | |
| 4 (B01) | Left of gym, lower right | Dark grey smudge blocks; ragged lower right wing. | job | low | plan tone | |
| 6 (C02) | System diagram | LPS-1-01 not shown. | code | low | system diagram | |
| 7 (D01) | Whole sheet | Two rows alone on an Arch D sheet. | code | low | schedules and tables | |
| 4 (B01) | IDF (Main Office) | ACP symbol has no bubble; Legend counts one (check 5). | job, code | low | plan tags and bubbles | C-somerset-1.jpg |
| 8 (G01) | Cable Schedule | ACP-1-01 and CR-D-01-01 L2 have no "To" end (check 7). | job | low | job data (hub) | |
| 5, 6 (C01, C02) | Title block | Job name replaced by the customer name (check 9). | code | medium | cover and title block | |
| 12 (L01) | Detail text | 4.06 pt at half size (check 8). | code | low | typicals and details | |
| 4 (B01) | Notes, bar scale | 4.33 pt at half size (check 8). | code | low | floor plan engine | |

## South Amboy: WORSE on looks, final WORSE (fails 3, 4, 5, 8, 9)

Fifth-pass faults:
- B01 to B03 look damaged: STILL. The grey is known and not counted. What remains: rub-out patches that cut words ("omp. Lab 444", "Sci. Lab" with a bite out of it, "T. / T.", "Mech./"), white grid lines under Devices, fat grey room names and grid labels (H12, I12) three times the height of the bubbles.
- B01 backdrop cut mid-word at the bottom edge ("Mech./", "500"): STILL.
- B04 hand-lettered sketch scan: STILL.
- C01 Campus Backbone in the upper part of the sheet: FIXED in part. The Elementary box is now labelled "Elementary School (See C03)" and the groups stand side by side; the lower half of the sheet is still blank. Low.
- C02 backbone line looping to the sheet edge: FIXED. It drops straight from the MDF to IDF 1.
- A02 legend names "Equipment" and "Alarm Hub": FIXED ("Access Control Server", "Panel Interface Module").

New, from the nine checks:
- Check 3: B05 "ES Partial Ground Floor Plan" has no key plan. B01 to B03 have one.
- Check 4: the 91 wireless locks and trims (CR tags of Typicals C1 and C2) are on the plans and in no schedule. Search finds CR-1-49 once, on B02. The Point Schedule (I01, I02) lists those doors under door numbers (D-1-28 and so on) that are not on the plans, so a plan tag cannot be traced to its row.
- Check 5: Legend 162, Device Count 162, plan bubbles 161. The ACP symbol at MDF (3) on B05 (ACP-P1-01) has no bubble.
- Check 8: B01 to B03 bubble text is 4.24 pt (tags and codes, 362 pieces); key plan Sheet numbers 3.67 pt; B05 SVR-P1-01's bubble 3.9 pt; B04 bubble text 4.47 pt.
- Check 9: revision rows differ. C04, G04 and M02 print revision 2 only; G06 prints 1 and 2; C03 prints 0 and 2; the other 24 print 0, 1 and 2. See ruling point 2.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5, 6 (B01-B03) | Whole plan | Rub-out patches cut room names; white grid lines under Devices; grey room names and grid labels far bigger than the bubbles. Looks damaged. | job | high | plan tone | C-south-amboy-1.jpg |
| 4 (B01) | Bottom edge | Backdrop cut mid-word ("Mech./", "500"). | job | low | plan tone | C-south-amboy-1.jpg |
| 7 (B04) | Whole plan | Hand-lettered sketch scan. | job | low | plan tone | |
| 9 (C01) | Campus Backbone | Lower half of the sheet blank. | code | low | risers | |
| 4-6 (B01-B03) | Bubbles | Tag and code text 4.24 pt (check 8). | code | medium | plan tags and bubbles | C-south-amboy-1.jpg |
| 4-6 (B01-B03) | Key plan | Sheet numbers 3.67 pt (check 8); not links. | code | low | floor plan engine | |
| 8 (B05) | MDF (3) | ACP symbol has no bubble; SVR bubble 3.9 pt (checks 5, 8). | job, code | low | plan tags and bubbles | C-south-amboy-2.jpg |
| 8 (B05) | Whole sheet | Partial plan with no key plan (check 3). | job | low | floor plan engine | |
| I01, I02 | Point Schedule | 91 lock doors listed by door number, not by the plan tag (check 4). | code | medium | schedules and tables | |
| C03, C04, G04, G06, M02 | Title block | Revision rows differ from the other Sheets (check 9). | code | low | cover and title block | |

With a clean backdrop the looks would be EQUAL.

## Specialty Steel: WORSE (close) on looks, final WORSE (fails 8 at half size only)

Fifth-pass faults:
- B01 blurry phone scan; white patch right of "MDF (Office)"; "Locker-room" cut to "ocker-room": STILL.
- B01 bubbles touching (VAR-1-02 / HRN-1-06): FIXED, they stand apart now. HRN-1-05's bubble still touches its symbol: low.
- B01 photo leaders across the plan: STILL (one ends on HRN-1-05's symbol, one passes HRN-1-01).
- C01 riser left 60%: STILL (known, not counted).
- D01 one row alone on an Arch D sheet: STILL.

New, from the nine checks:
- Check 8 (at half size only, see ruling point 1): V01 detail text 4.41 pt (121 pieces); B01 bar scale labels and the D01 footnote 4.33 pt. At Arch D these are 9.2 to 9.3 pt.
- All other checks pass. Legend 19, Device Count 19, bubbles 19.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Backdrop | Blurry phone scan, pale; white patch right of "MDF (Office)" wipes the top wall; "ocker-room" beside HRN-1-05. | job | medium | plan tone | C-specialty-steel-1.jpg |
| 4 (B01) | HRN-1-05 | Bubble touches its symbol. | job | low | plan tags and bubbles | C-specialty-steel-1.jpg |
| 4 (B01) | Photo leaders | Red dashed lines cross the plan; one ends on HRN-1-05's symbol. | job | low | floor plan engine | C-specialty-steel-1.jpg |
| 7 (D01) | Whole sheet | One row alone on an Arch D sheet. | code | low | schedules and tables | |
| 10 (V01) | Detail text | 4.41 pt at half size (check 8). | code | low | typicals and details | |

With a clean backdrop the looks would be EQUAL, and the job would be BETTER if check 8 is ruled at the issued size.

## St Leos: WORSE on looks, final WORSE (fails 3, 4, 8, 9)

Fifth-pass faults:
- B02, B04, B06 smears, flat grey rectangles, "PROOF" watermarks, map colors, white grid lines: STILL.
- Small bubbles under 1 in room numbers; ACP-1-01's ring touches CR-1-01's: STILL.
- Image cut mid-word ("Afternoon Bus Lo", "Parkin"): STILL.
- B01, B05 blurry aerial blow-up: STILL.
- "L1+2" cell: no longer a fault (the Legend now explains "AA+2").

New, from the nine checks:
- Check 3: B02 to B06 each show part of the campus map and none has a key plan; B01 (site) points only to B05. My judgement, scored as helper A scored Calvary B02.
- Check 4: the four Intercom Desk Stations (DS-1-01 to DS-1-04, B04 and B05) are on the plans and in no schedule. Search finds DS-1-03 once, on B04.
- Check 8: C02 floor-name superscripts 3.2 pt at half size (6.8 pt as issued). At half size only: L01, L03, L04 detail text 4.17 to 4.21 pt, plan "SEE NOTE" and bar scale labels 4.33 pt.
- Check 9: two job names. A01, A02, A03 and B01 read "Access Control Addon, Phase 2"; the other 22 read "Saint Leo the Great School - Access Control Addon". Systems Description reads "Access Control and Intercom" on B02 to B05 and "Access Control and Video Intercom" on the other 22.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5, 7, 9 (B02, B04, B06) | Around every Device | Blurred smears, flat grey rectangles, "PROOF" watermarks, map colors, white grid lines. Looks damaged. | job | high | plan tone | C-st-leos-1.jpg |
| 5, 7, 9 | Bubbles | Small bubbles under 1 in room numbers; ACP-1-01's ring touches CR-1-01's. | job | medium | plan tags and bubbles | C-st-leos-1.jpg |
| 5, 7, 9 | Image edge | Cut mid-word. | job | low | plan tone | |
| 4, 8 (B01, B05) | Whole plan | Blurry aerial blow-up. | job | medium | plan tone | |
| 5-9 (B02-B06) | Whole sheet | Part plans with no key plan (check 3). | job | low | floor plan engine | |
| 7, 8 (B04, B05) | DS-1-01 to -04 | In no schedule (check 4). | code | low | schedules and tables | |
| 11 (C02) | Floor names | Superscripts 3.2 pt at half size (check 8). | code | low | risers | |
| all | Title block | Two job names and two Systems Descriptions across the Sheets (check 9). | job | medium | cover and title block | |

With a clean backdrop the looks would be EQUAL.

## Watchung Hills: EQUAL on looks, final EQUAL (fails 7, 8, 9)

Fifth-pass faults:
- B01 room 98 runs under the key plan and to the frame: STILL.
- B01, B02 dark red zones hide "gym 5/6" and the like: STILL.
- B03, B04, B06 hand-written survey notes in the backdrop ("idf 14 inside amp outside amp", "idf-4 amp"): STILL.

New, from the nine checks:
- Check 7: four Cable Schedule rows on G12 have no length and no pathway: tag ZN-06-07, from SPK-2-05, SPK-2-07, SPK-2-08 and SPK-2-12 (Sheet B09) to AMP-1-06.
- Check 8: 447 "E" (existing) marks on B01 to B09 at 2.75 pt; key plan Sheet numbers 3.67 pt; C01 floor-name superscripts 3.23 pt.
- Check 9: the revision 0 row is missing on C02 and D01 (revision 1 only). See ruling point 2.
- Check 5 passes: Legend 498, plan bubbles 498; the Device Count totals 51 because it counts new Devices only (3 + 37 + 10 + 1 in the Legend).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Right and bottom | Room 98 runs under the key plan and to the frame. | job | low | plan tone | C-watchung-1.jpg |
| 4, 5 (B01, B02) | Dark zones | Room names hard to read under dark red. | job | low | plan tone | |
| 6, 7, 9 (B03, B04, B06) | Backdrop | Hand-written survey notes print in the plan. | job | low | plan tone | |
| 26 (G12) | Cable Schedule, ZN-06-07 | Four rows with no length (check 7). | job | low | job data (hub) | |
| 4-12 (B01-B09) | Existing marks | "E" at 2.75 pt, 447 times (check 8). | code | medium | plan tags and bubbles | C-watchung-2.jpg |
| 4-12 (B01-B09) | Key plan | Sheet numbers 3.67 pt (check 8); not links. | code | low | floor plan engine | C-watchung-1.jpg |
| 13 (C01) | Floor names | Superscripts 3.23 pt (check 8). | code | low | risers | |
| 14, 15 (C02, D01) | Title block | Revision 0 row missing (check 9). | code | low | cover and title block | |

## YMCA Camp Mason: EQUAL on looks, final BETTER (passes all nine)

Fifth-pass fault:
- B01 bubbles sit on their symbols: known and on purpose, not counted.

The nine checks:
- 1: 46 links, all right (Drawing List, Legend Typicals, plan bubbles, "See C01", Cable Schedule Typical and Sheet cells). No reference cell without a link.
- 2: 12 bookmarks, number and title.
- 3: B01 has a north arrow and a bar scale (0, 20', 40', 80'; measured 1.33 in for 80 ft at 1" = 60'). A whole site plan, so no key plan is due.
- 4: C-1-03 is found on B01, D01 and twice on G03 (Cable Schedule, Camera Schedule); its cable row names R1 and B01.
- 5: Legend 4, Device Count 4, bubbles 4.
- 6: all four cameras have cones, colored by model.
- 7: four cable rows, each with From, To and Length.
- 8: no text under 4.5 pt in the drawing field.
- 9: name, revision row and Systems Description the same on all 12 Sheets; no template words.

Caveats (not fails by the rulings):
- The fiber backbone N2 has no Cable Schedule row; its length is in the Bill of Materials and its ends on C01. See ruling point 3.
- The title block and cover have no address line (the same on every Sheet).
- "TBD" as maker and part of the camera junction box and as the N2 part number on G03.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 10 (G03) | Cable Schedule | No row for the N2 backbone (589 ft in the Bill of Materials). | code | low | schedules and tables | |
| all | Title block | No address line. | job | low | job data (hub) | |

Picture of the plan: C-ymca-camp-mason-1.jpg.

## One line per job

- River Edge: WORSE (close), 6 faults (0 high), top fault: blurred raster inset on B01. Fails 8.
- Saddle River: WORSE (close), 8 faults (0 high), top fault: faint backdrop under heavy rings on B02. Fails 9.
- Saint James: EQUAL, 3 faults (0 high), top fault: no view cones on 5 cameras. Fails 6.
- Somerset County ES: EQUAL, 9 faults (0 high), top fault: job name replaced by the customer name on C01 and C02. Fails 5, 7, 8 (half size), 9.
- South Amboy: WORSE, 10 faults (1 high), top fault: B01 to B03 backdrop still looks damaged. Fails 3, 4, 5, 8, 9.
- Specialty Steel: WORSE (close), 5 faults (0 high), top fault: blurry scan backdrop with a white patch and a cut room name. Fails 8 (half size only).
- St Leos: WORSE, 8 faults (1 high), top fault: smeared, patched, watermarked backdrop on B02, B04, B06. Fails 3, 4, 8, 9.
- Watchung Hills: EQUAL, 8 faults (0 high), top fault: 447 "E" marks at 2.75 pt. Fails 7, 8, 9.
- YMCA Camp Mason: BETTER, 2 low notes, passes all nine.

WORSE jobs that would be EQUAL with a clean backdrop only: South Amboy, St Leos, Specialty Steel, River Edge (crisp inset). Saddle River needs a stronger backdrop too, and its MDF crowd is now only a low fault, so a backdrop fix would likely carry it as well.

What would make a job BETTER soonest:
- Saint James: turn cones on for its five cameras.
- Specialty Steel: a clean backdrop, and check 8 ruled at the issued size (or the bar scale labels, D01 footnote and V01 text raised).
- Watchung: lengths on four cable rows, larger "E" marks, key plan numbers and riser superscripts, and the revision row ruling.
- Somerset: a bubble on the ACP, two "To" ends, the job name on C01 and C02, and the Arch D ruling.

## Faults that repeat, by owning area, most common first

1. Plan tone (7 jobs: River Edge, Saddle River, Saint James, Somerset, South Amboy, Specialty Steel, St Leos, plus Watchung low): poor or pale source pictures, rub-outs, cut edges. Job side; both highs are here.
2. Plan tags and bubbles (6 jobs): "E" existing marks at 2.75 pt (Watchung 447, River Edge 2; code); bubble text 4.24 pt on South Amboy B01 to B03 (code); a head-end ACP symbol with no bubble where the Legend counts it (Somerset B01, South Amboy B05); rings touching (Saddle River, St Leos, Specialty Steel); "A1,L" tight cell (Somerset).
3. Cover and title block (5 jobs): revision rows that differ by Sheet (Saddle River, Watchung, South Amboy; code, needs a ruling); job name replaced by the customer name on Somerset C01 and C02 (code); two job names on St Leos (job).
4. Schedules and tables (6 jobs): Patching Schedule of 1 to 4 rows alone on a sheet (River Edge, Specialty Steel, Somerset, Saddle River); plan tags in no schedule (South Amboy's 91 lock doors listed by door number, St Leos' 4 desk stations); no Cable Schedule row for a backbone (YMCA). Code.
5. Floor plan engine (6 jobs): no cones (Saint James, job); no key plan on a part plan (South Amboy B05, St Leos B02 to B06, job); key plan Sheet numbers 3.67 pt and not links (Watchung, South Amboy, code); bar scale labels and "SEE NOTE" text that fall to 4.33 pt when an Arch D sheet is read at 11x17 (Somerset, Specialty Steel, St Leos, code); loose notes and routes under bubbles (Saddle River); photo leaders through Devices (Specialty Steel).
6. Risers (4 jobs): floor-name superscripts under 4.5 pt (Watchung C01 3.23 pt, St Leos C02 3.2 pt at half size); blank right or lower part (Saddle River C01, South Amboy C01). Code, low.
7. Typicals and details (3 jobs, half size only): detail text 4.06 to 4.41 pt on Somerset L01, St Leos L01, L03, L04, Specialty Steel V01. Code, low.
8. System diagram (3 jobs): head-end parts left out (River Edge adapter and UPS, Somerset LPS); "and 3 more" (Saddle River). Code, low.
9. Job data (hub) (4 jobs): cable rows with no "To" end (Somerset, 2) or no length (Watchung, 4); no address line (Saint James, YMCA).
10. Links (5 jobs): Sheet names in the Enclosure, Board and panel schedules are not links (Somerset, St Leos, South Amboy); key plan numbers are not links (Watchung, South Amboy). Code, low, lead thread.
11. Wall and panel layouts (1 job): River Edge G02 tables-only column. Job.
12. Schedules with no plan Sheet column (all jobs): Camera, AV and Paging, Intercom, Point; Patching names neither Sheet nor detail. Code, low.

Fixed since the fifth pass: South Amboy C02 backbone line, C01 Elementary label and the Legend names; Saddle River V02 small notes and the AMP symbols at the MDF; Specialty Steel VAR-1-02 / HRN-1-06 bubbles; St Leos "L1+2" (explained in the Legend).
