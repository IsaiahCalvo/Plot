# Look pass 3, helper B (Nov 9, build 289522a5)

Ten jobs. Looks only. Worked from copies of each job's main PDF taken about 23:10 UTC on Nov 9 (files stamped 23:03-23:04). Page numbers are Plot's sheet-in-set numbers. Pictures are in `img/` with the prefix `B-`.

The bar: Schneider's SE-011. I looked at the contact sheet, then rendered pages 2, 15, 30, 35, 37, 56 and 72 from the full PDF in the repo (legend, plan, riser, system diagram, wall layout, point schedule, terminations detail) and compared kind by kind. Measured on Schneider: plan tag text 5.9 pt in 0.4 in bubbles on 11x17; system diagram labels 5.5 pt; a drawn wall layout with dimensions for every wall; the system diagram uses the middle half of its sheet.

Side: job = fixable with the CLI or hub data. code = how Plot draws. Not reported, as told: symbols on one spot (Kent Place), Hazlet's rub-out patches, horns not aimed.

## Englewood Parks: WORSE

Second-pass gaps:
- System diagram small, 3 pt labels: FIXED (fills the sheet, 7.3 pt).
- "SOL" not joined; camera list ends "and 6 more": SOL FIXED (hangs under the radios). "and 6 more" STILL.
- Gear names pass their riser boxes: FIXED.
- Five riser sheets, one closet each: FIXED (four sites on C01, two on C02, floor names printed).
- Five wall sheets with an empty dashed box: dashed box FIXED. Sheets still nearly empty: STILL.
- Tag text 4.8 pt on the aerials: STILL (5.2 pt; Schneider 5.9 pt).
- B02 blank band, blurry inset, "Snack Shop IDF" vs "Snack Shop": STILL.
- Rink interior cameras on a blank roof: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 17-19 (G02-G04) | whole sheets | Three wall sheets hold a heading and one or two short tables. Left half of G02 (Rink IDF) says "Fit the equipment listed below." and lists nothing. Schneider draws each wall. | job (no survey) and code (a panel with nothing to list still prints) | medium | wall and panel layouts | B-englewood-parks-1.png |
| 2 (A02) | Symbols, Abbreviations, Device Labeling | The radio and the solar kit are both named "Equipment" (PTP = Equipment, SOL = Equipment). | job | medium | job data (hub) | B-englewood-parks-2.png |
| 2 (A02) | Cable Types, row A1X | "Existing CAT5e/CAT6" runs into the Applications column. | code | low | schedules and tables | B-englewood-parks-2.png |
| 10 (C01) | Mackay Park Offices | A second "SW (by others)" box sits in the closet with no line to it, under a box named "Remain As-Is". | job | low | job data (hub) | |
| 12 (C03) | camera list | List ends "and 6 more". | code | low | system diagram | |
| 4 (B01) | rink roof | 24 cameras, most of them indoors, sit on the roof photo. No interior plan or photo per camera. | job | medium | job data (hub) | |
| 5 (B02) | right half | Enlarged view is a blurry blow-up; lower right 40% of the sheet is blank; closet is "Snack Shop IDF" in one view and "Snack Shop" in the other. | job | low | plan tone | |
| 4-9 | aerials | The photo tone lays a grey haze over the aerials, so colors look washed. Tags are 5.2 pt in 0.28 in bubbles. | code | low | plan tags and bubbles | |

Riser, system diagram, details (O03), schedules: equal to Schneider's.

## Fort Lee BOE: WORSE

Second-pass gaps:
- System diagram: speakers not joined, 3 pt labels, blank sheet: FIXED (head end on the LAN, horn and speakers under it, phone and LENS links drawn).
- Grey tone dirties the photo and the hand-written street name: tone FIXED (scan prints in color). Hand marks STILL.
- "TO MDF" and the diagonal over PA-2-01 and SPK-2-01: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5 (B01, B02) | backdrop | The plan is the owner's marked-up scan: hand-written "308 Tom Hunter Rd / Fort Lee NJ", circled S and L marks, a watermark, a satellite photo around it. Schneider's plan is a clean line drawing. | job | medium | plan tone | B-fort-lee-1.png |
| 5 (B02) | rooms 202, 200 | Speaker lines run as long diagonals across the rooms; "TO MDF" prints on the PA symbol; SPK-2-03 sits on the "200" room number. | job | medium | floor plan engine | B-fort-lee-1.png |
| 8 | whole sheet | Patching Schedule is one row alone on a sheet. | code | low | schedules and tables | |
| 9 (G01) | Current table | "Total of published currents 0.00 A" under a row that says "On the UPS". | code | low | wall and panel layouts | |

Legend, riser, system diagram, wall layout, details: equal.

## Hazlet Schools: WORSE

Second-pass gaps:
- Rub-out blocks (B01, B02): known, not judged.
- System diagram: speakers loose, "PAHE", tiny: FIXED.
- Sheet numbers skip C05: FIXED (C01, C02 only).
- Tone differs sheet to sheet: FIXED (all faded grey-blue).
- "BS / --" bubbles: FIXED (code alone).
- Four riser sheets: FIXED (four schools on C01).
- Cover has no street address: STILL.
- Plan runs past the frame at right on B01: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | top right | Plan title is cut by the crop: "Grades 5 & 6" loses the 6, "Floor Plan" loses the n. | job | medium | plan tone | B-hazlet-1.png |
| 4 (B01) | top left | The note box wipes out the sheet frame line from the corner to mid-sheet. | code | low | floor plan engine | B-hazlet-1.png |
| 7 (B04) | whole plan | Backdrop is a scan with the owner's hand-written teacher names and arrows. | job | low | plan tone | |
| 8 (C01) | Sycamore Drive | PA-1-04 sits alone in its closet with no line. | job | low | risers | |
| 10, 11 (G01, G02) | all four walls | Existing head ends are drawn as new 8x4 plywood boards with a wiring trough, and "Total of published currents 0.00 A". Reads as work that is not in scope. | job | medium | wall and panel layouts | |
| 1 | cover | No street address, only "Hazlet, NJ". | job | low | cover and title block | |
| 4, 5 | callouts | "SEE NOTE 4" texts are small and loose beside the devices, no leader. | job | low | floor plan engine | |

## Hillsdale GGW: EQUAL

Second-pass gaps:
- Bubbles too big, hide door tags: FIXED (smaller, leaders, grey future bubbles sit back).
- DS bubbles blank lower half: FIXED.
- Doors on the LAN bar: FIXED (under the panels).
- Diagram small, 3 pt: FIXED.
- Cable Types columns touch: STILL.

Faults that remain (none stops the set):

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 11-13 (G02-G04) | whole sheets | Three wall sheets are tables only, one wall per sheet, each using a third of the sheet. Eleven new panels and three supplies have no drawn wall. The Key numbers point at no drawing. | job (no survey) and code (three could share one sheet) | medium | wall and panel layouts | B-hillsdale-1.png |
| 4 (B01) | all tags | Tag text 4.4 pt (Schneider 5.9 pt). | code | low | plan tags and bubbles | |
| 2 (A02) | Cable Types L1, L6, L1H | Wrapped description touches the Applications text. | code | low | schedules and tables | |
| 4 (B01) | IDF 1 | Four "ACP" boxes print as one strip beside the label. | code | low | symbols and legend | |

Plan, riser, system diagram, panel layout (H01) and schedules match Schneider's. H01 is clearer than Schneider's panel page.

## Kent Place: EQUAL

Second-pass gaps:
- Paging plan core crowded, room names covered: STILL (part of it is the known one-spot item).
- C-1-52 on "MAIN LOBBY": not rechecked.
- Legend "EQ" for amp and head end: rows 1-13 of the legend now show their own symbols; amp and head end rows not rechecked.
- System diagram low on the sheet: FIXED.
- Key plan hatched box: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | every speaker | Each symbol prints on a white pad that wipes the plan under it: "TRAINER" reads "TR ER", "LOCKER" "OCKER", "CORRIDOR", "LAUNDRY" and "LANDING" lose letters. | code | medium | symbols and legend | B-kent-place-1.png |
| 5 (B02) | all tags | 5.8 pt tags in 0.3 in bubbles on an Arch D sheet: small at print size next to the 0.375 in symbols. | code | low | plan tags and bubbles | B-kent-place-1.png |
| 4, 5 | key plan | Key plan is a hatched box that shows nothing. | code | low | floor plan engine | |

Riser, system diagram, wall layout with rack elevation (G02), schedules, panel pages: equal or better than Schneider's.

## Manchester HS: EQUAL

Second-pass gaps:
- Gateways and routes faintest marks on the sheet: STILL.
- "TO ROOM 120" under the label: STILL.
- Diagram three small symbols, 3 pt: FIXED.
- Empty dashed box on G02: FIXED (tables only).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | gateways, Room 120 | Gateway symbols are 0.12 in dots and the ACP box is smaller than its tag text; routes are hairlines that cut across rooms. | code | medium | symbols and legend | B-manchester-1.png |
| 4 (B01) | Room 120 | "TO ROOM 120" prints under the "Room 120" label. | job | low | floor plan engine | B-manchester-1.png |
| 9 (G02) | whole sheet | Wall sheet is tables only for the one new panel. | job | low | wall and panel layouts | |

## Maria Varisco: EQUAL

Second-pass gaps:
- B04 bubbles tiny, 4.5 pt: STILL (4.7 pt).
- Note box over the aerial on B03: FIXED.
- Evacuation plan not toned: FIXED (grey). "YOU ARE HERE" and arrows STILL.
- No date or revision: FIXED (08/22/2026, Revision 0, row in the title block).
- Three riser sheets: FIXED (three sites on C01).
- Empty dashed boxes: FIXED.
- Diagram small: FIXED.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 7 (B04) | music room | Two devices with 0.28 in bubbles on a plan drawn across half the sheet; the backdrop still shows "YOU ARE HERE", exit arrows and an extinguisher. | job (backdrop) and code (bubble size does not follow the plan) | medium | plan tags and bubbles | B-maria-varisco-1.png |
| 4-6 | all tags | Tag text 4.7 pt. "L1+2" fills its half of the CR-1-01 bubble. | code | low | plan tags and bubbles | |
| 6 (B03) | aerial | House numbers read sideways (aerial turned, north arrow points right). | job | low | plan tone | |
| 11, 12 (G01, G02) | whole sheets | Wall sheets are tables only. | job | low | wall and panel layouts | |

Aerial plans with cones are clearer than Schneider's plan for this kind of job.

## Mountainside Schools: EQUAL

Second-pass gaps:
- MDF label floats off the plan: FIXED.
- Device kinds look alike: FIXED (DPC, BE, motion, keypad, siren symbols differ; tags 8.4 pt).
- Loose "K" by the keypad: STILL.
- One closet per riser sheet: FIXED (both schools on C01).
- Plan uses under half the sheet: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 7 (C03) | keypad symbol | A loose "K" hangs off the lower right of the keypad symbol. | code | low | system diagram | B-mountainside-1.png |
| 6 (C01) | title block | Sheet is titled "Alarm Riser, Beechwood" with Beechwood's address but also holds Deerfield. | code | low | risers | |
| 6 (C01) | Deerfield, first line | The expander line stops short of the bus by a small gap. | code | low | risers | |
| 4, 5 | backdrop | Blurry low-resolution plan, using about half the sheet. | job | low | plan tone | |

## Noor-Ul-Iman: EQUAL

Second-pass gaps:
- "TO MDF" over "CLOSET": STILL, low.
- Thin diagram, 3 pt: text FIXED. Still a LAN bar and one camera symbol, which is all the job has.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Lobby 115B | "TO MDF" and its arrow print on the "CLOSET" name; C-1-01's cone covers the east wall dimensions. | job | low | floor plan engine | B-noor-ul-iman-1.png |

Plan, riser, wall layout with rack (G01), schedules: equal to Schneider's.

## Noor-Ul-Iman Add-on: EQUAL

Second-pass gaps:
- Cameras bunched in a tenth of the sheet: FIXED (1" = 20', building fills the sheet).
- Pale cones: FIXED.
- Thin diagram: same as Noor.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | top edge | The note box wipes out the top frame line for most of the sheet width. | code | low | floor plan engine | B-noor-ul-iman-add-on-1.png |
| 4 (B01) | roof | Three indoor cameras and the MDF sit on the roof photo; "TO MDF" floats mid-roof. | job | low | job data (hub) | |
| 8 (G01) | whole sheet | Wall sheet is tables only. | job | low | wall and panel layouts | |

## Per job

- Englewood Parks: WORSE, 8 faults (0 high), top fault: three near-empty wall sheets, one says "listed below" and lists nothing.
- Fort Lee BOE: WORSE, 4 faults (0 high), top fault: plan backdrop is the owner's marked-up scan with hand writing.
- Hazlet Schools: WORSE, 7 faults (0 high), top fault: B01 plan title cut at the right edge; existing head ends drawn as new wall boards.
- Hillsdale GGW: EQUAL, 4 faults (0 high), top fault: three table-only wall sheets for eleven new panels.
- Kent Place: EQUAL, 3 faults (0 high), top fault: white pads under paging symbols wipe room names.
- Manchester HS: EQUAL, 3 faults (0 high), top fault: gateway symbols and routes too faint and small.
- Maria Varisco: EQUAL, 4 faults (0 high), top fault: B04 evacuation-plan backdrop with tiny bubbles.
- Mountainside Schools: EQUAL, 4 faults (0 high), top fault: loose "K" on the system diagram.
- Noor-Ul-Iman: EQUAL, 1 fault (0 high), top fault: "TO MDF" on the closet name.
- Noor-Ul-Iman Add-on: EQUAL, 3 faults (0 high), top fault: note box wipes the top frame line.

## Repeating faults by owning area, most common first

1. Wall and panel layouts (7 jobs: Englewood, Hillsdale, Manchester, Varisco, Noor Add-on, Hazlet, Fort Lee). Unsurveyed walls print tables only, one wall per sheet, and the Key numbers point at no drawing; a panel with nothing to list still prints its heading (Englewood). Hazlet draws existing head ends as new boards. "Total of published currents 0.00 A" where every row is "Existing" or "On the UPS" (Hazlet, Fort Lee). Mostly job side (no survey); the code part is packing several walls on one sheet and dropping empty panels and zero totals.
2. Plan tags and bubbles (4 jobs: Englewood 5.2 pt, Hillsdale 4.4 pt, Varisco 4.7 pt, Kent 5.8 pt on Arch D). Tag text is under Schneider's 5.9 pt and bubbles are 0.28-0.3 in against 0.4 in. Code.
3. Plan tone and backdrop (5 jobs: Fort Lee, Hazlet, Varisco, Mountainside, Englewood). Owner scans with hand writing, a cut title, a blurry or sideways source, haze on aerials. Job side except the haze.
4. Floor plan engine (5 jobs). Note box wipes the sheet frame line (Hazlet B01, Noor Add-on B01); "TO MDF" text prints on a label or symbol (Fort Lee, Manchester, Noor, Noor Add-on); long diagonal routes (Fort Lee, Manchester); key plan hatched box (Kent).
5. Symbols and legend (3 jobs). White pad under each symbol wipes room names (Kent); gateway and panel symbols much smaller than 0.375 in (Manchester); panels print as one strip (Hillsdale).
6. Job data (hub) (2 jobs). Parts named "Equipment" (Englewood); indoor cameras on a roof photo (Englewood, Noor Add-on).
7. Schedules and tables (3 jobs). Cable Types description runs into Applications (Englewood, Hillsdale); one-row Patching Schedule alone on a sheet (Fort Lee).
8. System diagram (2 jobs). "and 6 more" (Englewood); loose "K" (Mountainside). The second pass's main complaint (small, 3 pt, loose nodes) is fixed on all ten.
9. Risers (2 jobs). Shared sheet keeps one site's name in the title (Mountainside); a box with no line (Hazlet, Englewood). One-closet-per-sheet is fixed on all ten.
10. Cover and title block (1 job). No street address (Hazlet).
