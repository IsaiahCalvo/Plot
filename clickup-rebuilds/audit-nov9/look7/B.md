# Look pass 7, helper B (Nov 10, build 77777dd3)

Ten jobs. Looks only; no job file changed. Worked from copies of each job's main PDF taken at 02:21 UTC Nov 10. At 02:24 the copies were still byte-for-byte the same as the job folders.

Stamps: Englewood, Fort Lee, Hazlet and Hillsdale are stamped 02:15:42 to 02:15:58 UTC, a few seconds before the 02:16 the brief gives. The other six are 02:17. The machine results in check-v7/ were written at 02:19 to 02:20, after all ten PDFs.

The nine checks were not scored by hand. Each job's machine result is read from check-v7/<Job>.json.

Looked at by eye: every plan Sheet, riser, System Diagram, wall Sheet and one schedule Sheet of each job, plus door details (Hillsdale, Kent, Manchester, Varisco) and one panel layout (Kent, Manchester, Varisco). Not looked at: cover, legend and drawing list pages (except Fort Lee's legend), camera and AV detail Sheets, Kent's schedules past G06, Kent's G04, H02, H03.

Left out as told (known): one-closet risers, Hazlet NTS plans and rub-out patches, and, by the coordinator's message during this pass, a short Patching Schedule alone on D01 and a schedule's short last page (both fixed in the next build). That drops four sixth-pass faults from the open lists: Fort Lee D01, Manchester D01, Mountainside D01 and Englewood's G06 Bill of Materials tail. All four are still in these PDFs.

Pictures are in `img/` with the prefix `B-`.

## Result table

| Job | Looks | Machine check | Failing checks | Final |
|---|---|---|---|---|
| Englewood Parks | WORSE (close) | pass | none | WORSE |
| Fort Lee BOE | WORSE | pass | none | WORSE |
| Hazlet Schools | WORSE | fail | plans (no bar scale, B01 to B04); cables (26 of 26 rows with no length) | WORSE |
| Hillsdale GGW | EQUAL | pass | none | BETTER |
| Kent Place | EQUAL | pass | none | BETTER |
| Manchester HS | EQUAL | pass | none | BETTER (see flag) |
| Maria Varisco | EQUAL | fail | plans (no north arrow, B04) | EQUAL |
| Mountainside Schools | EQUAL | pass | none | BETTER |
| Noor-Ul-Iman | EQUAL | pass | none | BETTER |
| Noor-Ul-Iman Add-on | EQUAL | pass | none | BETTER |

Six BETTER, one EQUAL, three WORSE. Pass six had two BETTER.

Flag for the lead: Manchester B01 is a partial plan (the locker-room part of the lower level) and has no key plan. The machine passes "plans". By the brief's rule the job is BETTER. If a missing key plan on a partial plan should hold a job back, Manchester is EQUAL.

## Eye spot-checks (key plan on partial plans, cones)

| Job | Key plan on partial plans | Cones |
|---|---|---|
| Englewood | No partial plan. B02's enlarged view has its callout on the main plan. | Sensible on B01, B03 to B06 and B02's main plan. None in B02's enlarged view. |
| Fort Lee | No partial plan. | No cameras. |
| Hazlet | No partial plan. | No cameras. |
| Hillsdale | No partial plan. | No cameras. |
| Kent | Key plan on B01 and B02. | On for all cameras, aimed into rooms and along walls. B01 reads busy at the main lobby (see Kent). |
| Manchester | B01 is partial, no key plan. | No cameras. |
| Varisco | Key plans now on B02 and B04, each with a box at the right building. | Sensible. B02's cones lie on the roof photo because the cameras are indoor. |
| Mountainside | No partial plan. | No cameras. |
| Noor | No partial plan. | Sensible. C-1-01's cone still crosses the east wall dimensions. |
| Noor Add-on | No partial plan. | Sensible. Three indoor cones lie on the roof photo. |

## Englewood Parks: WORSE on looks (close), final WORSE. Machine: pass.

Sixth-pass faults:
- B02 enlarged view blurry, no cones, lower half of the sheet blank: STILL in part. The view is now larger and fills the right half; it is still a soft enlargement with no cones, and the lower third of the Sheet is blank. B-englewood-parks-1.jpg.
- Haze on B01 and B02 against B03 to B06: STILL.
- Indoor cameras on the roof photo (B01, B03, B04): STILL.
- G03 one small table-only wall alone on a sheet: STILL.
- C03 "and 6 more"; solar kit under the radios, no cellular cloud: STILL.
- G06 short Bill of Materials tail: STILL, now known (not listed).

New: none.

Fewest fixes to reach EQUAL (the job would then be BETTER):
1. B02: drop the enlarged view, or replace its picture with a sharper one and turn its cones on. The main plan already shows all eight Devices legibly.
2. Move the Garrett Field House wall from G03 onto G02 (G02 has room for a third column).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | enlarged view | Soft picture, no cones, lower third of the sheet blank. | job | medium | plan tone | B-englewood-parks-1.jpg |
| 4, 5 (B01, B02) | backdrop | Hazier than B03 to B06. | job | low | plan tone | |
| 4, 6, 7 | roofs | Indoor cameras drawn on the roof photo. | job | low | job data (hub) | |
| 18 (G03) | whole sheet | One small table-only wall alone on a sheet. | code | low | wall and panel layouts | |
| 12 (C03) | camera list | "and 6 more"; solar kit under the radios, no cellular cloud. | code | low | system diagram | |

## Fort Lee BOE: WORSE on looks, final WORSE. Machine: pass.

Sixth-pass faults:
- Backdrop is the owner's marked-up scan (B01, B02): STILL. Handwriting ("308 Tom Hunter Rd", "S = STROBES", "L = LOCKDOWN"), a "PROOF" watermark and photo ground. B-fort-lee-1.jpg.
- Bubbles on the room numbers "200" and "202" (B02): FIXED. Both bubbles now stand clear above the numbers.
- Long diagonal speaker lines (B01, B02): STILL, low.
- One-row Patching Schedule alone on sheet 8: STILL, now known (not listed).
- Revision row 0 missing on C01 and C02: FIXED by the machine result (title block passes).

New: none.

Fewest fixes to reach EQUAL (the job would then be BETTER): one. Replace the B01 and B02 backdrop with a clean plan (a traced outline or the scan with the handwriting, watermark and photo ground removed).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5 (B01, B02) | backdrop | Owner's marked-up scan with handwriting, watermark and photo ground. | job | medium | plan tone | B-fort-lee-1.jpg |
| 4, 5 | speaker runs | Long thin diagonal lines across rooms. | job | low | floor plan engine | |

## Hazlet Schools: WORSE on looks, final WORSE. Machine: fail (plans, cables).

Machine: B01 to B04 have no bar scale (the plans are NTS, known). All 26 Cable Schedule rows have no length. Counts pass: 30 on plans, 26 counted, and the Device Count now says "New work only. The plans and Legend also show 4 existing".

Sixth-pass faults:
- B01 plan title cut at the right ("Grades 5 & 6", "Floor Plan"): STILL. B-hazlet-1.jpg.
- B04 scan with hand-written names: STILL.
- "SEE NOTE" texts loose, 4.33 pt: FIXED. Note markers now print in an oval.
- NTS, no bar scale: STILL (known; machine fail).
- Cable Schedule has no Length column: STILL (machine fail).
- Device Count 26 against Legend 30: FIXED (the total row now explains it).
- "E" at 2.6 pt, superscripts 3.81 pt: FIXED by the machine result (text height passes).
- Address reads "Hazlet, NJ" only on B01 to B04: STILL.

New, low: B03, the "MDF (Secretary)" label covers the start of "Main Entrance" and the end of the principal's name.

Fewest fixes to reach EQUAL: one. Plain plans for all four schools (due Nov 10). They remove the cut title and the handwriting. If they come to scale, the bar scale and cable lengths follow and the job could be BETTER.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | top right | Plan title cut at the picture's edge. | job | medium | plan tone | B-hazlet-1.jpg |
| 7 (B04) | backdrop | Scan with hand-written names. | job | medium | plan tone | |
| 11 (G02) | Cable Schedule | No lengths (machine: cables). | job | medium | job data (hub) | |
| 6 (B03) | closet label | Label over "Main Entrance". | job | low | floor plan engine | |
| 4-7 | title block | Address reads "Hazlet, NJ" only. | job | low | job data (hub) | |

## Hillsdale GGW: EQUAL on looks, final BETTER. Machine: pass.

Sixth-pass faults:
- Three table-only walls on one sheet (G02): STILL, low.
- Two future-lock bubbles outside the building (B02): FIXED. The 20 future locks sit on their doors, greyed, with an "F" mark. The two bubbles that still stand outside the wall (CR-2-02, CR-2-30) are at exterior stair doors.
- No schedule lists the wireless locks by tag: FIXED. The Point Schedule has a Plan Tag column.
- Device Count 123 against 143: FIXED ("New work only. The plans and Legend also show 20 future").
- "F" at 2.75 pt, tag range 4.33 pt: FIXED by the machine result.

New, low:
- B01, CR-1-07: the left code cell reads "A1,L" jammed against the divider.
- L03: two wireless-lock details fill the top third of the Sheet; the rest is blank (the details have no wiring).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 11 (G02) | whole sheet | Three walls as tables only. | job | low | wall and panel layouts | |
| 4 (B01) | CR-1-07 bubble | Code "A1,L" tight to the divider. | code | low | plan tags and bubbles | |
| 22 (L03) | lower two thirds | Blank under two short details. | code | low | typicals and details | |

## Kent Place: EQUAL on looks, final BETTER. Machine: pass.

Sixth-pass faults:
- Seven AMP boxes in one strip, leaders across tags (B02): FIXED. One AMP box with "AMP-1-01 to AMP-1-07".
- Bubbles on room names (B02: "TEAM RM / MS", "LOCKER", "MDF", "SECURITY"): STILL, low.
- B04 backdrop much paler than B01 to B03: STILL, low.
- No view cones: FIXED. Cones on B01, B03 and B04.
- Text sizes (B02 tags, L01, C01 superscripts, bar scale and key plan labels, Patching note): FIXED by the machine result.
- Revision rows on C02, G05, H03: FIXED by the machine result.

Cones, as asked: B01 reads busy at the main lobby. Four fisheye discs and several wedges stack over "MAIN LOBBY", "ENTRY" and "GYM LOBBY", three to four layers deep, on a backdrop that is already colored by room. Every tag and symbol is still legible at Arch D, so I did not mark the job down. B03 and B04 are not busy. B-kent-place-1.jpg.

Door details one per Sheet (L01, L02): each fills its Sheet; neither looks empty.

New: none beyond the busy lobby.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | main lobby, entry, gym lobby | Cones stack three to four deep over room names. | job | low | floor plan engine | B-kent-place-1.jpg |
| 5 (B02) | MDF and corridor | Bubbles on room names. | job | low | floor plan engine | |
| 7 (B04) | backdrop | Much paler than B01 to B03. | job | low | plan tone | |

## Manchester HS: EQUAL on looks, final BETTER (see flag). Machine: pass.

Sixth-pass faults:
- Grey pad behind each lock symbol (B01): STILL, low.
- Table-only wall, mostly blank (G02): STILL, low.
- One-row Patching Schedule alone on sheet 7: STILL, now known (not listed).
- Partial plan, no key plan (B01): STILL by eye. The machine passes "plans".
- Locks listed by point number, not by tag: FIXED. The Point Schedule has a Plan Tag column.
- Hairline routes across rooms (B01): STILL, low.

New, low: L01 holds one wireless-lock detail in the top quarter of the Sheet; the rest is blank. B-manchester-1.jpg.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | whole sheet | Partial plan, no key plan. | job | low | floor plan engine | |
| 4 (B01) | every lock | Grey pad behind the symbol. | code | low | symbols and legend | |
| 12 (L01) | lower three quarters | Blank under one short detail. | code | low | typicals and details | B-manchester-1.jpg |
| 9 (G02) | whole sheet | Table-only wall, mostly blank. | job | low | wall and panel layouts | |

## Maria Varisco: EQUAL on looks, final EQUAL. Machine: fail (plans).

Machine: B04 has no north arrow. Cables now pass (26 rows, all with a length).

Sixth-pass faults:
- B04 evacuation-plan backdrop, NTS, no north arrow, no key plan: FIXED in part. B04 now has a scale (1" = 8'-3 3/8"), a bar scale and a key plan. It still has no north arrow, and the backdrop is still the evacuation plan ("YOU ARE HERE", exit arrows) on about half the Sheet. B-varisco-1.jpg.
- B03 aerial sideways (north arrow points right): STILL.
- B02 indoor cameras on the roof photo: STILL. Key plan: FIXED.
- B01 aerial runs to the frame left and right: STILL.
- G01 walls as tables only: STILL.
- Four Cable Schedule rows with no length: FIXED.

New, low: H01 holds two small board schedules (two rows each) alone on a Sheet. This is not a Patching Schedule or a last page, so I list it.

One fix to reach BETTER: a north arrow on B04.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 7 (B04) | whole sheet | No north arrow (machine: plans). Evacuation-plan backdrop on half the sheet. | job | medium | plan tone | B-varisco-1.jpg |
| 6 (B03) | backdrop | Aerial sideways. | job | low | plan tone | |
| 5 (B02) | roof | Indoor cameras on the roof photo. | job | low | job data (hub) | |
| 4 (B01) | whole plan | Aerial runs to the frame left and right. | job | low | floor plan engine | |
| 11 (G01) | whole sheet | Walls as tables only. | job | low | wall and panel layouts | |
| 14 (H01) | whole sheet | Two two-row schedules alone on a sheet. | code | low | schedules and tables | |

## Mountainside Schools: EQUAL on looks, final BETTER. Machine: pass.

Sixth-pass faults:
- Loose "K" beside each keypad (B01, B02): FIXED. The keypad symbol stands alone.
- Soft source picture (B01, B02): STILL, low.
- Two-row Patching Schedule alone (D01): STILL, now known (not listed).
- Two-row Enclosure Schedule alone (G01): STILL. Not a Patching Schedule or a last page, so I list it.
- S07 detail text 4.29 pt; bar scale labels and Patching note 4.33 pt: FIXED by the machine result.

New: none.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5 | backdrop | Soft source picture. | job | low | plan tone | |
| 9 (G01) | whole sheet | Two-row Enclosure Schedule alone on a sheet. | code | low | schedules and tables | |

## Noor-Ul-Iman: EQUAL on looks, final BETTER. Machine: pass.

Sixth-pass fault: C-1-01's cone over the east wall dimensions (B01): STILL, low.

New: none. The one-closet riser stands mid Sheet.

Open, low: the cone over the dimensions (job, floor plan engine); no street address in the title block (job data).

## Noor-Ul-Iman Add-on: EQUAL on looks, final BETTER. Machine: pass.

Sixth-pass faults:
- Three indoor cameras and the MDF on the roof photo (B01): STILL, low.
- Wall sheet tables only (G01): STILL, low.

New: none.

Open, low: indoor cameras on the roof photo (job data); table-only wall (job, wall and panel layouts); no street address (job data).

## One line per job

- Englewood Parks: WORSE (close), 5 faults (0 high), top fault: B02 enlarged view soft with no cones. Machine passes.
- Fort Lee BOE: WORSE, 2 faults (0 high), top fault: plan backdrop is the owner's marked-up scan. Machine passes.
- Hazlet Schools: WORSE, 5 faults (0 high), top fault: B01 plan title cut; scans, NTS, no cable lengths. Machine fails plans and cables.
- Hillsdale GGW: BETTER, 3 faults (0 high), top fault: three table-only walls.
- Kent Place: BETTER, 3 faults (0 high), top fault: cones stack deep at the B01 main lobby.
- Manchester HS: BETTER (flag: no key plan on partial B01), 4 faults (0 high), top fault: no key plan.
- Maria Varisco: EQUAL, 6 faults (0 high), top fault: B04 has no north arrow. Machine fails plans.
- Mountainside Schools: BETTER, 2 faults (0 high), top fault: soft plan backdrop.
- Noor-Ul-Iman: BETTER, 1 fault (0 high), top fault: cone over the east wall dimensions.
- Noor-Ul-Iman Add-on: BETTER, 2 faults (0 high), top fault: indoor cameras on the roof photo.

WORSE jobs that would be EQUAL with only a clean backdrop: Fort Lee (then BETTER), Hazlet (BETTER only if the plain plans come to scale with cable lengths), Englewood (B02's enlarged view only; then BETTER).

## Faults that repeat, by owning area, most common first

1. Plan tone and backdrop (6 jobs: Fort Lee, Hazlet, Englewood, Varisco, Mountainside, Kent B04). Job side. All three WORSE verdicts rest on it.
2. Wall and panel layouts (5 jobs: Englewood, Hillsdale, Manchester, Varisco, Noor Add-on). Unsurveyed walls print tables only. Job side (survey data).
3. Floor plan engine (6 jobs). No key plan on Manchester B01; cones deep at Kent's lobby; bubbles on room names (Kent B02); closet label over a room name (Hazlet B03); cone over dimensions (Noor); long diagonal runs (Fort Lee); aerial to the frame (Varisco B01).
4. Job data (hub) (4 jobs). Indoor cameras on a roof photo (Englewood, Varisco, Noor Add-on); no cable lengths (Hazlet); "Hazlet, NJ" address on plan Sheets.
5. Typicals and details (2 jobs). A short wireless-lock detail leaves most of its Sheet blank (Manchester L01, Hillsdale L03). Code, low. New this pass.
6. Schedules and tables (2 jobs). A small schedule that is not Patching alone on a sheet (Mountainside G01 Enclosure Schedule, Varisco H01 board schedules). Code, low.
7. System diagram (1 job). "and 6 more", solar kit under the radios (Englewood).
8. Symbols and legend (1 job). Grey pad behind lock symbols (Manchester).
9. Plan tags and bubbles (1 job). "A1,L" tight to the divider (Hillsdale CR-1-07).

Fixed since the sixth pass: Fort Lee bubbles off the room numbers and revision rows; Hazlet note ovals, Device Count note and text sizes; Hillsdale future locks on their doors, Plan Tag column, Device Count note, text sizes; Kent cones, single AMP box, text sizes, revision rows; Manchester Plan Tag column; Varisco key plans on B02 and B04, B04 scale and bar scale, four cable lengths; Mountainside loose "K" and text sizes.
