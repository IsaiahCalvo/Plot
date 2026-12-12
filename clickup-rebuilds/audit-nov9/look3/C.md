# Look pass 3, helper C (Nov 9, build 289522a5): Plot's issued set against Schneider SE-011 only

Jobs: River Edge, Saddle River, Saint James, Somerset County ES, South Amboy, Specialty Steel, St Leos, Watchung Hills, YMCA Camp Mason. Looks only, from copies of the 23:04-23:05 PDFs. Pictures in look3/img/ (prefix C-).

Schneider reference used, page kind by page kind (se-011-pages.png, system-diagram/schneider-sec-d01.png, plan-tone/saddle-river-vs-se011-150dpi.png):
- Cover 01: job name, address, submittal, revision, logo; half the sheet blank.
- Legend 02: symbols, abbreviations, cable types, bubble key; lower third blank.
- Plans 05/10/15: crisp black architect line at full strength, plan in the middle 50 to 60% of the sheet, notes top right, one bubble per Device in clear space with a short leader, never two bubbles touching.
- Risers 30/31: fill the sheet, floor lines across, every panel a box.
- System diagram 35: WAN, firewall, LAN bar, 12 labeled pieces of gear, legend; middle 60% of the sheet.
- Schedules 36/41/56: full-width ruled tables; 36 is a short table alone on a sheet.
- Wall and panel layouts 37-44: every wall drawn with dimensions, panel faces with boards, termination tables.
- Details 72/73: board drawings with landed wires, about a third of the sheet blank.

Cover, legend, drawing list, schedule sheets and typical detail pages are at Schneider's level on all nine jobs; they are not listed again below unless something is wrong on them.

## River Edge

Second-pass gaps: lobby tags stacked: STILL on the site plan (the known "symbols on one spot" item, not counted), FIXED in the inset. ACP-1-01 bubble on the callout frame: FIXED. "A1,(2)F1" crushed: STILL. Symbols 1.5 mm: FIXED. Inset covers the parking lot top and property line: STILL. Riser a fifth of the sheet: FIXED (readable, half the sheet). System diagram tiny: FIXED on size, STILL no head end. One-row Patching Schedule alone: STILL. "Not surveyed" empty box: FIXED.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | IC-1-01 bubble, both views | Left cell "A1,(2)F1" is squeezed until the letters touch; cannot be read at print size. | code | medium | plan tags and bubbles | C-river-edge-1.png |
| 4 | Enlarged plan | The inset is a blown-up raster: walls are soft and blurred beside crisp bubbles. Schneider's enlarged areas are vector line. It also still sits over the top of the parking lot and the property line. | job | medium | plan tone | |
| 6 (C02) | System diagram | Two giant symbols (ACP, IC) under a LAN bar. No PoE switch, 24 VDC adapter or UPS; the existing ACP hangs on the LAN though the tie is a relay pair. Schneider page 35 shows 12 pieces of gear. | code | medium | system diagram | C-river-edge-2.png |
| 7 (D01), 10 (K01) | Schedules | One-row tables alone on two sheets. | code | low | schedules and tables | |
| 9 (G02) | Wall layout | Tables only in a 4 in column, three quarters of the sheet blank. Honest, but Schneider draws the wall. | job | low | wall and panel layouts | |

Verdict: WORSE (close). 5 faults, 0 high.

## Saddle River

Second-pass gaps: cable line through the MDF label: FIXED (label has a clear box). MDF crowd: STILL (eight bubbles, leaders now clean). Crushed "A1,(2)U1": STILL. Plan pale: FIXED (reads like Schneider's at 150 dpi). One look for six speaker models: partly FIXED (two fills, legend lists each). Conduit notes floating: STILL. Riser right 40% blank: STILL, low. System diagram tiny: FIXED. V02 blank band: STILL.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5 (B02) | PA-1-01, AMP-1-01, AMP-1-02 bubbles | Left cells "A1,(2)U1" squeezed to unreadable. | code | medium | plan tags and bubbles | C-saddle-river-1.png |
| 5 | Secretary / Corridor C02A / Staff Toilet | SPK-1-29, -40, -41, -33, -30 bubbles are packed edge to edge and cover the room names; SPK-1-39 touches the "Secretary" label. Schneider keeps every bubble in clear space. | job | medium | plan tags and bubbles | |
| 5 | "SEE NOTE 4 / 5 / 6", "TO MDF" | Loose text in the plan; "TO MDF" sits on DRY PIPE and Storage text; conduit runs of notes 5 and 6 are not drawn. | job | low | floor plan engine | C-saddle-river-1.png |
| 5 | Home runs | Thin cable lines cross rooms and pass through speaker symbols (SPK-1-39 area, the long run across Commons). Schneider draws no routes on plans. | job | low | floor plan engine | |
| 8 (C02) | Speakers list | "and 3 more" under the speaker symbol; no controller, switch or ATA boxes. | code | low | system diagram | |
| 18 (V02) | Head end detail | Notes at about 4 pt; a blank band between notes and the wiring strip. | code | low | typicals and details | |

Verdict: WORSE (close). 6 faults, 0 high.

## Saint James

Second-pass gaps: ghost "Cl" under C-1-04: FIXED. Plan pale: FIXED (Faded, readable). Plan in the middle 45%: STILL, same as Schneider's plans. No cones: STILL, Schneider has none. Riser a strip: FIXED (readable). System diagram small: FIXED on size.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 6 (C02) | System diagram | Cloud, firewall, LAN, one camera symbol. The rack, PoE switch and five injectors drawn on G01 are not on it. | code | low | system diagram | |
| 5 (C01) | Riser | One closet and one drop; right half blank. | code | low | risers | |

Verdict: EQUAL. 2 faults, 0 high. Plan (C-saint-james-1.png), wall layout G01 and R1 detail stand beside Schneider's 05, 37 and 72.

## Somerset County ES

Second-pass gaps: "SEE NOTE 5" across the IC symbol: FIXED. "A1,L" edge to edge: STILL. Plan on under half of Arch D: STILL (same share as Schneider's). No legend on plan: STILL, Schneider has none. Riser 30%: STILL, readable. Lock power supply missing from system diagram: STILL. Schedules 15 to 20% of Arch D: FIXED (G01 shares five tables).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | IC-1-01 bubble | "A1,L" fills its cell edge to edge. | code | low | plan tags and bubbles | |
| 4 | Doors by 216 and 228, gym left side | White rub-out blobs on door swings; dark grey smudge blocks left of the gym and lower right. | job | low | plan tone | C-somerset-1.png |
| 6 (C02) | System diagram | Lock power supply (LPS-1-01) not shown. | code | low | system diagram | |

Verdict: EQUAL. 3 faults, 0 high. Panel layout H01 and schedule sheet G01 match Schneider's 43 and 41.

## South Amboy

Second-pass gaps: tone hides walls, rub-out patches: STILL (changed, not better). "-- / C1": STILL. Untagged green squares: now grey squares, tagged. ES plan pale: FIXED. C01 3 pt text: FIXED. C02 thin strip: FIXED. Enclosure Schedule alone: FIXED (G01 shares four tables). "Not surveyed" box: FIXED.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4, 5, 6 (B01-B03) | Whole plan | Photo tone on a color map: dark aerial outside, blank white inside, fat grey room numbers larger than the bubbles. White rub-out streaks cut walls and words ("L_rary/ Media Center", "Lib rary", "440", "104", "436" broken). Thick white grid lines and grid labels (H11, I12) sit under Devices. Looks damaged. | job (rub-outs); code (tone on a map that is not a photo) | high | plan tone | C-south-amboy-1.png |
| 4, 5, 6 | About 45 CR bubbles | Still "-- / C1": the one-code rule did not take here, the left cell prints two dashes. | code | medium | plan tags and bubbles | C-south-amboy-1.png |
| 4 | Bottom and left edge | Backdrop is cut mid-word ("Mech./", "500"); plan stops at a hard edge with half rooms. | job | low | plan tone | |
| 9 (C01) | Campus Backbone | Two groups in the top 45%; the Elementary box has no line to anything; rest blank. | code | low | risers | C-south-amboy-2.png |
| 10 (C02) | Backbone line | The N1 line leaves the MDF, runs down, right to the sheet edge and back up to IDF 1: a long empty loop. | code | low | risers | |
| 20 (G07) | Cable Schedule | One orphan row alone on a sheet. | code | low | schedules and tables | |
| 2 (A02) | Symbols | SVR is named "Equipment", PIM "Alarm Hub". | job | low | job data (hub) | |

Verdict: WORSE. 7 faults, 1 high. System diagram C04 is at Schneider's level.

## Specialty Steel

Second-pass gaps: plan not toned: FIXED. Horn no aim: known, not counted (arcs are there). White patch by the MDF label: STILL. HRN-1-05 on a room name: STILL. "A1,(5)U1H" crushed: STILL. Symbol color differs: FIXED (black). System diagram small: FIXED. Empty wall layout box: changed, now worse (below).

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 8 (G01) | Wall Layout MDF (Office) | The sheet holds a title, "Existing conditions, field verify" and "Fit the equipment listed below." and nothing below: no table, no key. A blank customer sheet, while the closet photo is on B01. | code (prints the sentence with no table); job (no equipment on the closet) | high | wall and panel layouts | C-specialty-steel-2.png |
| 4 (B01) | Backdrop | Blurry phone scan; white patch right of "MDF (Office)" wipes the top wall; "Locker-room" reads "ker-room" under HRN-1-05, whose bubble also touches its own symbol. | job | medium | plan tone | C-specialty-steel-1.png |
| 4 | AMP-1-01 bubble | "A1,(5)U1H" squeezed to unreadable. | code | medium | plan tags and bubbles | C-specialty-steel-1.png |
| 4 | Photo leaders | Seven red dashed lines cross the plan and pass through HRN-1-05 and HRN-1-01. | job | low | floor plan engine | |
| 5 (C01) | Riser | Left 60% only. | code | low | risers | |

Verdict: WORSE. 5 faults, 1 high.

## St Leos

Second-pass gaps: smears and grey rectangles: STILL. No tone: partly FIXED (aerial greyed, map colors still full). "A1 / --": FIXED (prints "A1" alone). "L1+2": STILL. Blurry B05: STILL. C01 3 pt text: FIXED. System diagram small: FIXED. "Not surveyed" boxes: FIXED.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 5, 7, 9 (B02, B04, B06) | Around every Device | Blurred star-shaped smears where icons were rubbed out, flat grey rectangles (right of F10 and bottom right on 5), "PROOF" watermarks, green and blue map colors. Looks damaged; Schneider's plan is clean line. | job | high | plan tone | C-st-leos-1.jpg |
| 5, 7, 9 | Bubbles on Arch D | 7 mm bubbles and 0.375 in symbols under 1 in room numbers; ACP-1-01 bubble touches its symbol and CR-1-01's bubble. Devices are the weakest thing on the sheet. | job (scale, placement) | medium | plan tags and bubbles | C-st-leos-1.jpg |
| 5, 7, 9 | Image edge | Backdrop is cut mid-word at the top and right ("Parkin", "Afternoon Bus Lo"). | job | low | plan tone | |
| 8 (B05) | Whole plan | Blurry aerial blow-up; doors float on a roof. | job | medium | plan tone | |
| 5 | CR bubbles | "L1+2" cell. | code | low | plan tags and bubbles | |
| 10 (C01) | Campus Backbone | Three boxes in the top quarter, rest blank. | code | low | risers | |

Verdict: WORSE. 6 faults, 1 high. C02 risers (three buildings on one sheet), system diagram and panel layouts are at Schneider's level.

## Watchung Hills

Second-pass gaps: "ZNx / --": FIXED (code alone). Rub-out patches, grey streak: STILL, minor. White halo behind each symbol: STILL. Plan runs to the right frame: STILL. Full-strength zone colors: STILL, accepted. System diagram top 40% blank: FIXED. Four orphan cable rows on G13: STILL. Large red horn pictures on page 5: FIXED.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 4 (B01) | Legend box, lower left | The Legend covers SPK-1-240's symbol (only its top edge shows) and part of the aux gym. | job (move the legend); code lets the legend sit on a Device | medium | symbols and legend | C-watchung-1.png |
| 4 | Right and bottom frame | Plan and room 98 run under the key plan and into the frame; SPK-1-177 and SPK-1-05 sit alone outside the building. | job | low | plan tone | |
| 4 to 12 | Every symbol | White rounded box behind each symbol punches a hole in the zone color; about 300 white tiles per set. | code | low | symbols and legend | |
| 4, 5 | Dark zones | Room names under the dark red fill ("weight room", "wrestling") cannot be read; fill edges are ragged. | job | low | plan tone | |
| 28 (G13) | Cable Schedule 2 of 2 | Four rows alone on a sheet. | code | low | schedules and tables | |

Verdict: WORSE (close). 5 faults, 0 high. Riser C01 (12 closets) and wall layouts are at Schneider's level.

## YMCA Camp Mason

Second-pass gaps: flat grey aerial: FIXED. One-color cones: FIXED. Closet labels on cones: FIXED. Ghost labels: FIXED. System diagram small: FIXED on size.

| Page | Where | Fault | Side | Severity | Owning area | Picture |
|---|---|---|---|---|---|---|
| 13 (R02) | Key, items 2 and 3 | Item 2 wraps to a second line that prints on top of item 3 ("ACC-MNT-HPEND-1" over "Verkada, Large Arm Mount"). | code | low | typicals and details | C-ymca-2.png |
| 6 (C02) | System diagram | One camera symbol for four models; the two closets and switches are only words on the LAN bar. | code | low | system diagram | |
| 4 (B01) | Bubbles | Each bubble touches its symbol's white tile (no leader, no gap). | job | low | plan tags and bubbles | C-ymca-1.jpg |

Verdict: EQUAL. 3 faults, 0 high. The plan reads better than a Schneider plan.

## Verdict lines

- River Edge: WORSE, 5 faults (0 high), top fault: "A1,(2)F1" bubble cell unreadable beside a blurred enlarged plan.
- Saddle River: WORSE, 6 faults (0 high), top fault: crushed "A1,(2)U1" cells and bubbles packed over room names at Secretary / Corridor.
- Saint James: EQUAL, 2 faults (0 high), top fault: system diagram leaves out the rack, switch and injectors.
- Somerset County ES: EQUAL, 3 faults (0 high), top fault: "A1,L" cell edge to edge.
- South Amboy: WORSE, 7 faults (1 high), top fault: plans B01-B03 look damaged (rub-out streaks through walls and room names, photo tone on a map).
- Specialty Steel: WORSE, 5 faults (1 high), top fault: G01 wall layout is a blank sheet that says "Fit the equipment listed below" with nothing below.
- St Leos: WORSE, 6 faults (1 high), top fault: smeared, patched, watermarked color backdrop on B02/B04/B06.
- Watchung Hills: WORSE, 5 faults (0 high), top fault: Legend box covers SPK-1-240 on B01.
- YMCA Camp Mason: EQUAL, 3 faults (0 high), top fault: R02 key lines overprint.

## Repeating faults by owning area, most common first

1. Plan tone (backdrop quality), 10 faults on 6 jobs, 2 of the 3 highs: rub-out patches, smears and cut edges left in the backdrop (South Amboy, St Leos, Specialty Steel, Somerset, Watchung), blurred raster blow-ups (River Edge inset, St Leos B05), Photo tone applied to a color map (South Amboy). Mostly job side.
2. Plan tags and bubbles, 8 faults on 7 jobs: combined cable text crushed in the left cell, "A1,(2)F1", "A1,(2)U1", "A1,(5)U1H", "A1,L", "L1+2" (River Edge, Saddle River, Specialty Steel, Somerset, St Leos; code); "-- / C1" still on South Amboy (code); bubbles touching each other, their symbol or room names (Saddle River, St Leos, YMCA; job).
3. System diagram, 5 faults on 5 jobs: fills the sheet now, but small jobs show two or three symbols with no head end (switch, injectors, power supply, UPS) (River Edge, Saint James, Somerset, YMCA, Saddle River). Code, low to medium.
4. Risers, 4 faults on 4 jobs: one-closet risers and the Campus Backbone use half the sheet or less; South Amboy's backbone line makes an empty loop to the sheet edge. Code, low.
5. Schedules and tables, 3 faults on 3 jobs: one to four rows alone on a sheet (River Edge D01 and K01, South Amboy G07, Watchung G13). Code, low.
6. Wall and panel layouts, 2 faults on 2 jobs: Specialty Steel G01 prints the "field verify" sentence with no table at all (high); River Edge tables-only column.
7. Floor plan engine (notes, leaders), 3 faults on 2 jobs: loose "SEE NOTE n" and "TO MDF" text, routes through symbols (Saddle River); photo leaders across Devices (Specialty Steel). Job.
8. Symbols and legend, 2 faults on 1 job: Legend box can sit on a Device; white tile behind every symbol on colored zones (Watchung).
9. Typicals and details, 2 faults on 2 jobs: wrapped key line overprints the next (YMCA R02); 4 pt notes with a blank band (Saddle River V02).
10. Job data (hub), 1 fault: South Amboy legend names ("Equipment", "Alarm Hub").
