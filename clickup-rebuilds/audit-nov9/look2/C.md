# Look pass 2, helper C (Nov 9, build f718e8d): Plot's issued set beside the original and beside Schneider SE-011

Jobs: River Edge, Saddle River, Saint James, Somerset County ES, South Amboy, Specialty Steel, St Leos, Watchung Hills, YMCA Camp Mason. Looks only. Worked from copies of the 21:53 PDFs. Pictures in look2/img/. Schneider reference: handoff/schneider-compare-nov9/se-011-pages.png (cover 01, legend 02, plans 05-15, risers 30-31, system diagram 35, schedules 36/41/56, wall and panel layouts 37-44, details 72-73).

Checked on all nine and clean: Drawing List matches the real sheets, every "See Gxx / Cxx / Lxx" points at a sheet that exists, no schedule table is cut at a page foot or overlaps another, plan bubbles are one size per job.

## River Edge (02-river-edge)

First pass: lobby bubbles cover the lobby: STILL (smaller, but now on top of each other). Inset cuts the property line: STILL. "A1,(2)F1" cell squeezed: STILL. "-- / --" bubbles: FIXED. No aerial: FIXED. Riser in a quarter of the sheet: STILL.

| Page | Where | What looks worse (than original / than Schneider) | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | Lobby door, site plan and inset | AES-1-01 sits on top of EK-1-01 (hides half its tag) in both views; IC-1-01 touches both. Original: one small symbol and one tag. Schneider never stacks tags. | job (placement); code lets bubbles overlap | high | river-edge-1.png, river-edge-2.png |
| 4 | ACP-1-01 bubble, site plan | Bubble sits on the rounded callout frame of the inset marker. | job | low | river-edge-2.png |
| 4 | IC-1-01 bubble | Left cell "A1,(2)F1" is crushed to unreadable. | code | medium | river-edge-2.png |
| 4 | Symbols | Demo marks and the IC symbol are about 1.5 mm; the bubble is 6 times the symbol. Original IC box is readable. | code | low | river-edge-1.png |
| 4 | Inset | Inset still covers the top of the parking lot and the property line. | job | medium | |
| 5 (C01) | Riser | One closet and one drop, in the middle fifth of the sheet. Does not fill the Sheet. | code | medium | |
| 6 (C02) | System diagram | Two symbols under a LAN bar in the center, labels about 4 pt, 85% of the sheet blank. No head end (PoE switch, 24 VDC adapter, UPS). Schneider page 35 fills the sheet with labeled gear. | code | medium | |
| 7 | Patching schedule | One row of 4 pt text on a full sheet. Could share G01. | code | low | |
| 9 (G02) | Wall layout | Empty dashed box with "This wall or rack was not surveyed. Fit the equipment listed below." on a customer sheet. Schneider draws every wall. | code (wording); job (no survey) | medium | |

## Saddle River (14-saddle-river)

First pass: 57 bubbles hide rooms: partly FIXED (smaller, still cover Secretary, Corridor, Storage names). MDF area clutter: STILL. Plan too pale: STILL (a little better). All speaker models one look: STILL. Basement plan a third of the sheet: FIXED. Conduit callouts became notes: STILL. Riser a quarter of the sheet: FIXED on width, right 40% still blank.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 5 (B02) | MDF (Data G-106) | A cable line is drawn through the "MDF (Data G-106)" label text; "TO MDF" sits on DRY PIPE / room text; AMP-1-01, PA-1-01, AMP-1-02, AMP-1-03, SPK-1-36, SPK-1-37 crowd the label. "A1,(2)U1" cells crushed. | job; code for cell text and line through label | high | saddle-river-1.png |
| 4, 5, 6 | Whole plan | Architect's plan is pale grey: room names readable only when zoomed. Original keeps it black; Schneider's plans are crisp black line. | code (tone) | medium | saddle-river-1.png |
| 5 | Speakers | Six models, one symbol and one bubble. Original colors each model with counts beside the plan. No Legend with Qty on the plan sheet here (Watchung has one). | code | medium | |
| 5 | Notes 4 to 6 | Conduit paths still not drawn; "SEE NOTE 5 / 6" float in the plan. | job | medium | |
| 7 (C01) | Riser | Seven zone drops stacked on one trunk at the left, one closet; right 40% blank. Closet box holds only "PA-1-01, AMP-1-01..03" as text. Schneider's riser shows each panel. | code | low | |
| 8 (C02) | System diagram | PA, LAN bar, AMP, one speaker symbol in a 3 cm column in the center; labels about 4 pt; rest blank. No controller, switch, ATA, mixer (they are on V02). | code | medium | saddle-river-2.png |
| 18 (V02) | Head end detail | Large blank band between the notes and the wiring strip; port labels about 3 pt. | code | low | |

## Saint James (21-saint-james)

First pass: cable lines stop short: FIXED. "TO MDF" on 110 Maint: FIXED. C-1-01 on Door 5, C-1-04 on CH52: FIXED (leftover below). Plan pale: STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | Door 1 corner | A ghost "Cl" from the rubbed-out "CH52" is still in the backdrop under C-1-04's symbol. | job | low | saint-james-1.png |
| 4 | Whole plan | Plan is very pale grey (room numbers lighter than the original's black). Plan fills the middle 45% of the sheet height; bottom third blank. | code (tone); job (size) | low | saint-james-1.png |
| 4 | Cameras | No view cones. Original has none either, but its orange markers are easier to spot than a 1.5 mm symbol. | job | low | |
| 5 (C01) | Riser | One closet and one drop in a strip; two thirds of the sheet blank. | code | medium | |
| 6 (C02) | System diagram | Cloud, firewall, LAN bar, one camera symbol; small, no rack, switch or injectors. | code | medium | |

## Somerset County ES (07-somerset)

First pass: mangled room numbers: FIXED. Plan on 45% of an Arch D sheet: STILL. Pale walls: FIXED. Phase 2 labels unreadable: FIXED. "A1,L" overflow and SEE NOTE touching: STILL. Scope boxes far from doors: STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | IC-1-01 | "SEE NOTE 5" is printed across the IC symbol; "SEE NOTE 4" touches the bubble; "A1,L" fills its cell edge to edge. | job; code for the cell | medium | somerset-1.png |
| 4 | Whole sheet | Plan uses under half of the Arch D sheet; four bubbles of 7 mm on a 36 in sheet are hard to find. Original fills its sheet and ties each door to its scope box with a leader. | job | medium | |
| 4 | Legend | No legend with counts on the plan (original has one top right). | code | low | |
| 5 (C01) | Riser | One closet, three drops, centered, about 30% of the sheet. | code | medium | |
| 6 (C02) | System diagram | Small column in the center; lock power supply missing. | code | low | |
| 8, 13, 14 | Schedules | Arch D sheets with 15 to 20% used. Sheet size is too big for this job. | job | low | |

## Specialty Steel (09-specialty-steel)

First pass: plan under half the sheet: mostly FIXED. MDF label over Office / Inner Lab: FIXED (white patch still there). Horn has no aim: STILL. Site photos gone: FIXED. Empty wall layout box: STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | Plan tone | The plan is not toned: solid black machine blocks and black text at full strength. Devices (7 mm bubbles, 2 mm symbols) lose to the backdrop. Original fades the plan. | code or job (tone not applied) | medium | specialty-steel-1.png |
| 4 | Horns | Horn is a 2 mm blue triangle with no direction. Original's two-way yellow horn shows where each one points. | code | medium | specialty-steel-1.png |
| 4 | Top of plan | White rub-out patch right of "MDF (Office)". HRN-1-05 bubble covers "Restroom". "A1,(5)U1H" cell crushed. | job; code for cell | low | specialty-steel-1.png |
| 4, 6 | Symbol color | Symbols are filled blue / green here but black line on other line-plan jobs. Sets do not look alike. | code | low | |
| 6 (C02) | System diagram | AMP, speakers, strobes; no Algo 8301 shown as its own box; small, center only. | code | low | |
| 8 (G01) | Wall layout | Empty dashed box and "This wall or rack was not surveyed" while the headend closet photo is on B01. | job (picture); code (wording) | medium | |

## South Amboy (20-south-amboy)

First pass: plan washed to white: partly FIXED (room numbers back as fat grey outlines; walls inside the building still white on white). "-- / C1" bubbles: STILL. Note box on plan: FIXED. MDF label on Library name: FIXED. Four untagged green squares: STILL. ES plan smears: mostly FIXED, still pale. All devices one look: FIXED (red, blue, green symbols).

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4, 5, 6 | Whole plan | Tone leaves corridors and walls nearly invisible; white rub-out patches at the High School Entrance and Main Office. Original is full color with bold room numbers. Schneider's plan lines are crisp. | code (tone); job (patches) | high | south-amboy-1.jpg |
| 4 | Bubbles | About 45 show "-- / C1" with an empty left cell. | code | low | south-amboy-1.jpg |
| 4 | Library | Green squares near "257" with no tag. | job | low | |
| 7 (B04) | ES plan | Hand sketch is very pale; bubbles are small against a plan that fills 60% of the sheet. | job | medium | |
| 9 (C01) | Campus Backbone Riser | Two dashed boxes with 3 pt text in the top quarter; three quarters of the sheet blank. | code | high | south-amboy-2.png |
| 10 (C02) | MS/HS riser | Two closets in a thin strip across the middle; text about 3 pt, cannot be read at print size. Does not fill the Sheet. C03 (ES) is fine. | code | high | south-amboy-2.png |
| 14 (G01) | Enclosure Schedule | A 4-row table alone on a sheet; not shared with the other short schedules. | code | low | |
| 17 (G04) | Wall layout IDF 1 | Empty dashed box, "This wall or rack was not surveyed". | code (wording); job | medium | |

System diagram (page 12) is good: head end present, readable, gear on the right lines.

## St Leos (16-st-leos-lincroft)

First pass: smeared rub-outs: STILL. Stray green line: FIXED. Image runs into the border: STILL (top edge on 5, 7, 9; "Parkin", "Afternoon Bus Lo" cut). Note box on plan: FIXED. "TO IDF 2" on the label: FIXED. Blurry aerial on B05: STILL. Bare site plan: FIXED (callout added). Door types look alike: STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 5, 7 | Around devices | Blurred color smears where icons were rubbed out, plus flat grey rectangles pasted over the aerial (right of E10 on 5, top left on 7). Looks damaged. | job | high | st-leos-1.jpg |
| 5, 7, 9 | Plan tone | Plan is full-strength color with huge blue room text; no grey tone. 5 mm bubbles and 1.5 mm symbols are the weakest thing on an Arch D sheet. Devices do not stand out. | code or job (tone not applied) | high | st-leos-1.jpg |
| 5 | ACP bubbles | "A1 / --" empty right cell; "L1+2" cell. | code | low | st-leos-1.jpg |
| 8 (B05) | Whole plan | Blurry blow-up of an aerial; doors float on a roof. | job | medium | |
| 10 (C01) | Campus Backbone Riser | Three boxes with 3 pt text in the top fifth; rest blank. | code | high | |
| 14 (C05) | System diagram | Readable but small; uses the middle third. | code | low | |
| 17 to 19 | Wall layouts | Empty dashed boxes, "This wall or rack was not surveyed". | code (wording); job | medium | |

## Watchung Hills (19-watchung)

First pass: working / not working lost: partly FIXED (Legend with Qty on each plan, "E" mark on existing; still no color cue). Pages 11-12 a fifth of the sheet: partly FIXED (about 45% now). "ZN1 / --" on 300 tags: STILL. Grid letters cut by border: FIXED. Horn shown twice: STILL on page 5 (large red horn pictures in the backdrop). Hand-written idf notes: not rechecked. Riser labels wrap and run off the sheet: FIXED (riser now fills the sheet, 12 closets in rows, clean).

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 to 12 | Bubbles | Right cell is "--" on nearly every tag. Half of every bubble is empty. | code | medium | watchung-1.jpg |
| 4 | Backdrop | White rub-out patches and a grey diagonal streak near D55; each symbol sits in a white halo box that punches a hole in the zone color. | job; code for the halo | medium | watchung-1.jpg |
| 4 | Edges | Plan runs to the right frame; SPK-1-177 sits alone outside the plan at the left; key plan and north arrow sit on an orange room (98). | job | low | |
| 4 to 12 | Plan tone | Zone colors are full strength (dark red, magenta). Not grey. Acceptable here because zones are the message, but it is not the tone the other jobs use. | job | low | |
| 14 (C02) | System diagram | PA, LAN bar, AMP, two speaker symbols; top 40% of the sheet blank. Ten amplifiers in twelve closets shown as one box; no controller, switch or ATA. | code | medium | |
| 28 (G13) | Cable Schedule 2 of 2 | Four orphan rows alone on a sheet. | code | low | |

## YMCA Camp Mason (22-ymca-camp-mason)

First pass: cones all one pale blue: STILL. C-1-03 bow tie: FIXED. Note box on aerial: FIXED. Aerial runs to border: FIXED. Grey wash kills the color: STILL (stronger now). Closet labels on cones: STILL.

| Page | Where | What looks worse | Side | Severity | Picture |
|---|---|---|---|---|---|
| 4 (B01) | Whole plan | Aerial is a flat slate grey: lake, trees and lawn are the same tone, buildings are hard to find. Original color photo reads at once. | code (tone on photos) | medium | ymca-1.jpg |
| 4 | View cones | One blue for every camera; the multisensor's four views cannot be told apart. | code | medium | ymca-1.jpg |
| 4 | Labels | "MDF (Main Office)" sits inside C-1-01's cone; "IDF 1 (Dining Hall)" on C-1-04's cone edge. Ghost "ECAM-01 CH53-E" and "ECAM-02 CB62-E" labels from the original are still in the backdrop. | job | low | ymca-1.jpg |
| 6 (C02) | System diagram | Cloud, firewall, LAN, one camera symbol; small; no switches or the two closets. Colored here, black on Saint James. | code | low | |

Riser (page 5) is fine: two closets in a row, backbone drawn.

## Verdicts

- River Edge: vs original BETTER, vs Schneider WORSE, top gap: tags stacked on each other at the lobby door.
- Saddle River: vs original EQUAL, vs Schneider WORSE, top gap: MDF area (line through the label, six bubbles on it) on a pale plan.
- Saint James: vs original BETTER, vs Schneider WORSE, top gap: riser and system diagram pages are mostly blank.
- Somerset County ES: vs original EQUAL, vs Schneider WORSE, top gap: plan on half an Arch D sheet with "SEE NOTE 5" over the intercom.
- South Amboy: vs original WORSE, vs Schneider WORSE, top gap: plan tone hides walls; C01 and C02 risers have 3 pt text on blank sheets.
- Specialty Steel: vs original EQUAL, vs Schneider WORSE, top gap: untoned black plan drowns the Devices; horns show no aim.
- St Leos: vs original WORSE, vs Schneider WORSE, top gap: smeared and patched full-color backdrop.
- Watchung Hills: vs original EQUAL, vs Schneider WORSE, top gap: "ZNx / --" half-empty bubbles on 300 tags.
- YMCA Camp Mason: vs original WORSE, vs Schneider WORSE, top gap: flat grey aerial with one-color cones.

## Repeating code-side gaps, most common first

1. System Diagram page is a few small symbols in the center with 4 pt labels and 70 to 85% blank; head end shown as one box or missing (8 of 9 jobs; South Amboy is the good one). Schneider's page 35 fills the sheet with labeled gear.
2. Risers for small jobs and the "Campus Backbone Riser" do not fill the Sheet; text falls to about 3 pt on South Amboy C01/C02 and St Leos C01 (6 jobs). Watchung's multi-closet riser is right.
3. Plan tone is not consistent: too pale on line plans (Saddle River, Saint James, South Amboy), flat grey on aerials (YMCA), not applied at all on Specialty Steel, St Leos, Watchung (7 jobs).
4. Bubble cells: "--" empty halves (South Amboy, Watchung, St Leos) and crushed combined cable text "A1,(2)F1", "A1,(5)U1H", "A1,L", "L1+2" (River Edge, Saddle River, Somerset, Specialty Steel, St Leos) (7 jobs).
5. Wall layout for an unsurveyed closet prints an empty dashed box and "This wall or rack was not surveyed. Fit the equipment listed below." (River Edge, Specialty Steel, South Amboy, St Leos).
6. Symbols are 1.5 to 2 mm against 6 to 7 mm bubbles; one look per device family, horn without aim, cones one color (Saddle River, Specialty Steel, YMCA, River Edge).
7. Legend with Qty on the plan sheet appears only on Watchung; the other line-plan jobs have it only on A02.
8. Symbol color differs between jobs (black line on Saint James / Saddle River, filled color on Specialty Steel, South Amboy, YMCA, St Leos diagrams).
9. Short tables left alone on a sheet: Patching Schedule with one row (River Edge), Enclosure Schedule G01 (South Amboy), 4-row "Cable Schedule 2 of 2" (Watchung).
10. Nothing stops two bubbles overlapping or a cable line crossing a closet label (River Edge, Saddle River).
