# Look pass 5, helper C (Nov 10, build c36fea8d): Plot's issued set against Schneider SE-011 only

Jobs: River Edge, Saddle River, Saint James, Somerset County ES, South Amboy, Specialty Steel, St Leos, Watchung Hills, YMCA Camp Mason. Looks only, from copies of the newest non-audit PDF in each job folder (stamped 00:23 to 00:26 UTC Nov 10; St Leos is "St Leos-check.pdf", the only current PDF there). Every page of each set was looked at on a contact sheet; plans, risers and system diagrams were looked at closer. Pictures in look5/img/ (prefix C-). Covers, legends, drawing lists, schedule sheets and typical pages are at Schneider's level on all nine and are not listed unless something is wrong.

Seen across the nine on this build: the System Diagram now has a network switch over the LAN bar on every job (the "two symbols, no head end" fault is mostly gone); thin white casing behind symbols replaced the white tiles; "TO MDF" sits beside the closet label, not on it; no cable schedule leaves a few rows alone (South Amboy, Watchung fixed). Not fixed: the Patching Schedule (D01) still prints one or two rows alone on its own sheet; one-closet risers still use a third to half of the sheet.

## River Edge

Fourth-pass faults: blurred raster inset: STILL. Pale site backdrop: STILL. System diagram no head end: PARTLY FIXED (switch over the LAN bar now; still no PoE, 24 VDC adapter or UPS). Riser small: STILL. D01 one row alone: STILL. G02 tables only in a column: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Enlarged plan | Blown-up raster: soft, blurred walls and "MAIN LOBBY" beside crisp bubbles; sits over the parking lot top and property line. | job | medium | plan tone | C-river-edge-1.png |
| 4 | Site plan | Backdrop very pale: parking stripes and building outline nearly vanish. | job | low | plan tone | |
| 6 (C02) | System diagram | SW, ACP, IC only; no 24 VDC adapter or UPS shown. | code | low | system diagram | |
| 5 (C01) | Riser | One closet and one drop in the middle third of the sheet. | code | low | risers | |
| 7 (D01) | Patching Schedule | One row alone on a sheet. | code | low | schedules and tables | |
| 9 (G02) | Wall layout | Tables only in a narrow column, left-centre. | job | low | wall and panel layouts | |

Verdict: WORSE (close). 6 faults, 0 high. A crisp inset would make it EQUAL.

## Saddle River

Fourth-pass faults: bubbles packed at MDF / Secretary / Corridor: STILL (the job-side fixer did not clear it). Pale backdrop under heavy bubbles: STILL. Loose "SEE NOTE 4/5/6": STILL. Home runs under bubbles: STILL. Riser right 40% blank: STILL. "and 3 more" on C02: STILL (C02 otherwise better: switch, LENS, head end, telephone, amplifiers all drawn).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | MDF (Data G-106) | AMP-1-01's bubble overlaps AMP-1-02's and covers the right edge of the three AMP symbols; AMP-1-03 touches SPK-1-36; "TO MDF" sits under SPK-1-36's symbol on "Corridor"; PA-1-01 over "SEE NOTE 5" and the MDF label's corner. "A1,(2)U1" letters touch the ring. | job (placement); code (ring size on a dense 11x17 plan) | medium | plan tags and bubbles | C-saddle-river-1.png |
| 5 | Whole plan | Backdrop faint blue-grey; 57 heavy black rings are all the eye sees; room names sit under rings (Secretary, Reception). | job | medium | plan tone | C-saddle-river-1.png |
| 5 | "SEE NOTE 4/5/6" | Loose text in the plan. | job | low | floor plan engine | |
| 5 | Home runs | Thin lines cross rooms and pass under bubbles. | job | low | floor plan engine | |
| 7 (C01) | Riser | Right 40% blank. | code | low | risers | |
| 8 (C02) | Speakers list | "and 3 more". | code | low | system diagram | |

Verdict: WORSE (close). 6 faults, 0 high.

## Saint James

Fourth-pass faults: system diagram leaves out rack, switch, injectors: PARTLY FIXED (switch drawn; injectors not). Riser small: STILL. Pale backdrop: STILL. "TO MDF" on the MDF label: FIXED (sits beside it).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (C01) | Riser | One closet, one drop, about a third of the sheet width, left of centre. | code | low | risers | |
| 4 (B01) | Plan | Backdrop pale grey; plan fills only the middle 40% of the sheet height. | job | low | plan tone | |

Verdict: EQUAL. 2 faults, 0 high.

## Somerset County ES

Fourth-pass faults: "A1,L" edge to edge: STILL. Smudge blocks: STILL. LPS-1-01 missing from C02: STILL (C02 now has switch and "Access Controlled Doors").

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | IC-1-01 bubble | "A1,L" touches the ring and the divider. | code | low | plan tags and bubbles | |
| 4 | Left of gym, lower right | Dark grey smudge blocks; ragged, unreadable lower right wing. | job | low | plan tone | |
| 6 (C02) | System diagram | LPS-1-01 not shown. | code | low | system diagram | |
| 7 (D01) | Patching Schedule | Two rows alone on an Arch D sheet. | code | low | schedules and tables | |

Verdict: EQUAL. 4 faults, 0 high.

## South Amboy

Fourth-pass faults: B01-B03 look damaged: STILL (inside of the building is cleaner white now, symbols have casing, but still a grey aerial, still grey in the PDF: pdfimages says gray, 1 component, so Color 55 still does not print). Backdrop cut mid-word: STILL. C01 backbone in the top of the sheet: STILL (two groups in the upper 60%, bottom 40% blank; "stands mid Sheet" did not land here). C02 backbone loop to the sheet edge: STILL. Cable Schedule orphan row: FIXED. Legend names "Equipment", "Alarm Hub": STILL (the job-side fixer did not change them).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5, 6 (B01-B03) | Whole plan | Grey aerial outside, fat grey room numbers and grid labels (H12, I12) bigger than the bubbles, white grid lines under Devices; rub-out streaks cut words ("Li_rary/ Media Center", "T. / T.", "s.", "43_", "_56"). Looks damaged. | job (rub-outs, source picture); code or job (tone not printing as set) | high | plan tone | C-south-amboy-1.jpg |
| 4 | Bottom edge | Backdrop cut mid-word ("Mech./", "500"). | job | low | plan tone | |
| 7 (B04) | ES First Floor | Backdrop is a hand-lettered sketch scan (room numbers by hand, broken walls). Readable, not Schneider's line. | job | low | plan tone | |
| 9 (C01) | Campus Backbone | Two groups in the upper 60%; Elementary box tied to nothing. | code | low | risers | |
| 10 (C02) | Backbone line | N1 line runs from the MDF right to the sheet edge and down to IDF 1. | code | low | risers | |
| 2 (A02) | Symbols | SVR "Equipment", PIM "Alarm Hub". | job | low | job data (hub) | |

Verdict: WORSE. 6 faults, 1 high. With a clean backdrop: EQUAL.

## Specialty Steel

Fourth-pass faults: G01 blank wall layout: FIXED (sheet gone; G01 is now the schedules). Blurry scan, white patch by MDF, "ker-room": STILL. "A1,(5)U1H" crushed: FIXED on legibility (reads; fills the cell edge to edge). Bubbles touching (VAR-1-02 / HRN-1-06; HRN-1-05 on its symbol): STILL. Photo leaders across Devices: STILL. Riser left 60%: STILL. D01 one row alone: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Backdrop | Blurry phone scan, pale; white patch right of "MDF (Office)" wipes the top wall; "Locker-room" reads "ker-room" beside HRN-1-05. | job | medium | plan tone | C-specialty-steel-1.jpg |
| 4 | VAR-1-02 / HRN-1-06, HRN-1-05 | Bubbles touch each other; HRN-1-05's bubble touches its symbol. | job | low | plan tags and bubbles | C-specialty-steel-1.jpg |
| 4 | Photo leaders | Red dashed lines cross the plan; one ends on HRN-1-05's symbol, one runs through HRN-1-01. | job | low | floor plan engine | C-specialty-steel-1.jpg |
| 5 (C01) | Riser | Left 60% only, small. | code | low | risers | |
| 7 (D01) | Patching Schedule | One row alone on an Arch D sheet. | code | low | schedules and tables | |

Verdict: WORSE (close). 5 faults, 0 high. With a clean backdrop: EQUAL.

## St Leos

Fourth-pass faults: all STILL but one. Smears, grey rectangles, PROOF watermarks, map colors: STILL. Small bubbles under 1 in room numbers, ACP-1-01 touching symbol and CR-1-01: STILL. Image cut mid-word: STILL. Blurry aerial pages (4, 8): STILL. "L1+2": STILL. Campus Backbone in the top quarter: FIXED (stands mid sheet).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5, 7, 9 (B02, B04, B06) | Around every Device | Blurred smears where icons were rubbed out, flat grey rectangles (right of F10, bottom right), "PROOF" watermarks, green and blue map colors, white grid lines. Looks damaged. | job | high | plan tone | C-st-leos-1.jpg |
| 5, 7, 9 | Bubbles | Small bubbles under 1 in room numbers; ACP-1-01's ring touches CR-1-01's and its symbol. | job | medium | plan tags and bubbles | C-st-leos-1.jpg |
| 5, 7, 9 | Image edge | Cut mid-word ("Parkin", "Afternoon Bus Lo"). | job | low | plan tone | |
| 4, 8 (B01, B05) | Whole plan | Blurry aerial blow-up. | job | medium | plan tone | |
| 5 | CR bubbles | "L1+2" cell. | code | low | plan tags and bubbles | |

Verdict: WORSE. 5 faults, 1 high. With a clean backdrop: EQUAL.

## Watchung Hills

Fourth-pass faults: Legend covers SPK-1-240: FIXED (box slid to a clear spot). SPK-1-177 bubble on the frame: FIXED (inside the frame). Room 98 under the key plan and to the frame: STILL. White tile behind each symbol: FIXED (thin casing). Dark zones hide room names: STILL. G13 four rows alone: FIXED (Cable Schedule is one sheet).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Right and bottom | Room 98 runs under the key plan and to the frame; plan lines reach the frame at the lower left. | job | low | plan tone | |
| 4, 5 | Dark zones | "gym 5/6", "weight room" hard to read under dark red; ragged fill edges. | job | low | plan tone | C-watchung-1.jpg |
| 6, 9 | Backdrop | Hand-written survey notes print in the plan ("idf 14 inside amp outside amp", "amp IDF-6"). | job | low | plan tone | |

Verdict: EQUAL. 3 faults, 0 high.

## YMCA Camp Mason

Fourth-pass faults: C02 one camera symbol for four models: STILL in form but reads well now (switch over the LAN bar with closets and counts; the four models listed under the symbol): not counted. Bubbles on symbol tiles: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Bubbles | Each bubble touches its symbol and sits on the cone origin; no leader. | job | low | plan tags and bubbles | |

Verdict: EQUAL. 1 fault, 0 high.

## Verdict lines

- River Edge: WORSE, 6 faults (0 high), top fault: blurred raster inset on B01.
- Saddle River: WORSE, 6 faults (0 high), top fault: bubbles overlapping at the MDF over a backdrop too pale.
- Saint James: EQUAL, 2 faults (0 high), top fault: riser uses a third of the sheet.
- Somerset County ES: EQUAL, 4 faults (0 high), top fault: "A1,L" cell edge to edge.
- South Amboy: WORSE, 6 faults (1 high), top fault: B01-B03 still a damaged-looking grey aerial (Color 55 still not in the PDF).
- Specialty Steel: WORSE, 5 faults (0 high), top fault: blurry scan backdrop with a white patch and a cut room name. (Was 7 faults, 1 high: blank G01 gone.)
- St Leos: WORSE, 5 faults (1 high), top fault: smeared, patched, watermarked color backdrop on B02/B04/B06.
- Watchung Hills: EQUAL, 3 faults (0 high), top fault: room 98 under the key plan. (Was WORSE.)
- YMCA Camp Mason: EQUAL, 1 fault (0 high), top fault: bubbles sit on their symbols.

WORSE jobs that would be EQUAL with a clean backdrop only: South Amboy, St Leos, Specialty Steel, River Edge (crisp inset). Not by backdrop alone: Saddle River (bubble crowd at the MDF must be spread too).

## Repeating faults by owning area, most common first

1. Plan tone (backdrop), 14 faults on 8 jobs, both highs: rub-outs, smears, watermarks, cut edges (South Amboy, St Leos, Specialty Steel, Somerset); blurred raster (River Edge inset, St Leos aerials); too pale under heavy bubbles (Saddle River, River Edge, Saint James); plan into the frame, dark zones, hand notes (Watchung); hand sketch (South Amboy B04). Job side, except South Amboy's tone not printing as set (code or job).
2. Plan tags and bubbles, 6 faults on 6 jobs: bubbles touching each other or a symbol (Saddle River medium, St Leos medium, Specialty Steel, YMCA; job); tight cells "A1,L" (Somerset), "L1+2" (St Leos), "A1,(2)U1" (Saddle River) (code).
3. Risers, 6 faults on 5 jobs: one-closet risers use a third to 60% of the sheet (River Edge, Saint James, Saddle River, Specialty Steel); South Amboy C01 upper 60% and C02 loop. Code, low.
4. Schedules and tables, 3 faults on 3 jobs: Patching Schedule (D01) one or two rows alone on a sheet (River Edge, Specialty Steel, Somerset). Code, low.
5. System diagram, 3 faults on 3 jobs: head-end parts left out (River Edge adapter/UPS, Somerset LPS), "and 3 more" (Saddle River). Code, low.
6. Floor plan engine, 3 faults on 2 jobs: loose "SEE NOTE n", routes under bubbles (Saddle River); photo leaders through Devices (Specialty Steel). Job.
7. Wall and panel layouts, 1 fault: River Edge G02 tables-only column. Job.
8. Job data (hub), 1 fault: South Amboy legend names.
