# Fixes: Rock Center and Columbia camera typicals (cam-rc-*, cam-col-*)

Answers [cameras-rc-col.md](cameras-rc-col.md) and [cameras-rc-col-2.md](cameras-rc-col-2.md), defect by defect. Not a PASS claim: the independent auditor re-audits.

## What changed (root cause)
The generator no longer composes these 16 regions (and N1) from stock scenes. Each one is **Schneider's column lifted by construction** (`scripts/typical-gen/lift-scene.py`, see COMPARE.md "Scene lift"): every vector path (walls, ceilings, slabs, break lines, boxes, conduit, J-hooks, hangers, leaders with their open-circle ends and arrowheads, dimension lines, column rules), every word (exact text, face, size, position, line breaks, the ¾ glyph, rotation), and his pattern hatches and stipple (raster pattern cells turned into vector line work at his pitch and phase), in his paint order. Only two things are not his:
1. **Device rasters** become crisp vector art fitted to the ink bounds of his raster (outline box, size, position, side or front view as he shows it). Where he drew the device as vector (Columbia cameras, Rock Center O1), his line work is kept.
2. **Revision clouds and delta 4** (Columbia) are left off as job revision marks (needs Isaiah's sign-off, as the audit says).

The wiring column is lifted too (Columbia's own Data Outlet, jack, pigtail, surge protector with balloon 2 and GND / OUT / IN, BNC, TU6001 - / + / L, Network and Cam ports, two-line tags). The typical's data (parts, terminals, cables, notes) stays attached: words that come from data are bound (`scripts/typical-gen/scene-regions/binds.json`), so the terminal editor and a device swap still change the drawing; while the data says what Schneider wrote, his words stay exactly in place (a test checks all 17).

## Check
`scripts/typical-gen/scene-check.mjs` renders Plot's column and Schneider's at 300 dpi; `cameras-rc-col-fixes/<region>.png` is Schneider | Plot | difference (red = Schneider only, blue = Plot only, after a 1 px tolerance), saved at 2/5 scale. Mismatch is the share of inked pixels that differ. What remains in every region: device art (maker line work in place of his shaded raster), sub-pixel glyph edges (Carlito / Liberation Sans in place of Calibri / Arial, metric-identical), and in Columbia the left-off clouds.

| Region | Mismatch | What the remaining red/blue is |
|---|---|---|
| rc-n1 | 4.2% | glyph edges; TP3202 and P3265-LV art |
| rc-n2 | 5.8% | glyph edges; dome art |
| rc-n3 | 5.8% | glyph edges; dome art; P1's "Ceiling Slab", "Finished Ceiling", "Note:" at the crop's right edge belong to P1 (drawn there) |
| rc-p1 | 7.8% | TQ3201-E and P3807-PVE art |
| rc-p2 | 10.2% | P3807-PVE art in both views |
| rc-p3 | 14.2% | P3807-PVE, TQ3101-E art; TQ5001-E traced silhouette |
| rc-p4 | 5.7% | TQ3201-E art (turned 5° with the panel) |
| rc-q1 | 6.7% | TP3201 art (turned 7°) |
| rc-q2 | 5.1% | P3265-LVE side view with its weathershield |
| rc-o1 | 3.6% | glyph edges only |
| rc-p5 | 8.5% | P3827-PVE art |
| rc-r1 | 7.4% | P4705-PLVE art |
| col-n1 | 14.3% | revision cloud and delta 4 (left off); glyph edges |
| col-n2 | 14.8% | revision cloud and delta 4 (left off) |
| col-n3 | 3.5% | glyph edges |
| col-o1 | 3.9% | glyph edges |
| col-o2 | 24.4% | the cloud round the whole detail and delta 4 (left off) |

## Patterns (cameras-rc-col.md)
- P1 stock scenes → **fixed**: every view is Schneider's own construction (outdoor panels, two-leaf stone wall, slab with break lines and surge JB, cab roof with its three devices, hanger rod, every Columbia scene).
- P2 ceiling dies into the wall → **fixed**: his geometry, path for path.
- P3 wall thickness and hatch → **fixed**: his strips and his hatch cell (dense slash, stipple) as vector.
- P4 slab hatch → **fixed**: his 6 pt cell, his phase.
- P5 invented words → **fixed**: only his words exist (no view titles, no Exterior / Interior, no "Main unit" pointer, no "120V (by others)" in the wiring, no "M/C BNC").
- P6 key numbers → **fixed**: his balloons and numbers (4 on the JB in P4 and Q1; none on the R1 camera).
- P7 text positions and wraps → **fixed**: his runs at his origins, his line breaks.
- P8 wiring geometry → **fixed**: his column, box for box.
- P9 sheet frame → **fixed**: his column rules and sheet border are lifted (tagged `frame`; the app's detail sheet leaves them to its own frame). Neighbours no longer bleed in: a word or path belongs to the column holding its middle. Clouds: left off, see C-d.
- P10 fonts → **fixed**: each run keeps its face; Calibri runs (RC O1, Columbia) are Carlito.
- Claim 1 (art) → **fixed**: art sits in his outline box at his size; Q2 uses Axis's side view (shield out) as he shows it.
- Claims 2-4 → **fixed**: callouts, Columbia's own wiring boxes, geometry are his.

## Region by region (defect → status)
All geometry and wording defects are fixed by construction: the region is Schneider's column. Art means: maker vector in his box.

**cam-rc-n2**: 1 ceiling/wall junction → fixed (his). 2 wall thickness, conduit on the back face with CAT6 inside → fixed. 3 cable from the left, callout side → fixed. 4 concrete hatch → fixed (his dense cell). 5 Telecom Outlet / CAT6 Patch Cord / Junction Box stacked, angled leaders → fixed. 6 view, key and Note positions → fixed. 7 wiring → fixed. 8 divider → fixed.

**cam-rc-n3**: 1 hatched threaded conduit with the cord inside → fixed. 2 wider JB, outlet in its top, raceway → fixed. 3 one "Junction Box" label with two leaders, Telecom Outlet above the slab → fixed. 4 slab hatch → fixed. 5 key and Note height → fixed. 6 wiring → fixed. 7 divider; N2 text no longer in the window → fixed.

**cam-rc-p1**: 1 hatched hanger rod → fixed. 2 dome size → fixed (art in his box). 3 Ceiling Slab / Finished Ceiling labels → fixed (they belong to P1 and are drawn). 4 surface view small dome under the JB, no clipping → fixed. 5 callout places → fixed. 6 key and Note → fixed. 7 slab, wiring, divider → fixed.

**cam-rc-p2**: 1 camera size → fixed (art in his box). 2 junction and wall → fixed. 3 views position, no clipping → fixed. 4 key and Note → fixed. 5 wiring, divider → fixed.

**cam-rc-p3**: 1 sloped Outdoor Panel over the two-leaf stippled Stone Wall, kit on the outer leaf → fixed. 2 JB (4) top right with the outlet and balloon 4 → fixed. 3 conduit and patch cord through the cavity to the JB → fixed. 4 "See Note 1" with three leaders → fixed. 5 pendant kit with the camera below at his size → fixed (art in his boxes; TQ5001-E traced). 6 key and Note at his place, his wrap "…with other / vendors." → fixed. 7 wiring, two-line home words → fixed.

**cam-rc-p4**: 1 two Outdoor Panels, camera in the slope → fixed. 2 JB (4) with outlet and conduit → fixed. 3 key 4 → fixed. 4 "See Note 1" two leaders → fixed. 5 dome size → fixed (his box, turned with the panel). 6 key, Note, his wrap → fixed. 7 wiring two lines, divider → fixed.

**cam-rc-q1**: P4's 1, 2, 3, 4, 6, 7 → fixed; TP3201 size → fixed (art in his box, turned 7°).

**cam-rc-q2**: 1 no view title, no Exterior / Interior → fixed. 2 slab with two break lines and the JB at accessible location holding the Ditek (2) → fixed. 3 camera, JB and conduit on one face → fixed. 4 P3265-LVE with weathershield → fixed (Axis side view, shield out, in his box). 5 "CAT6" vs "Cat6" per place → fixed (his words). 6 key and Note → fixed. 7 wiring start, camera on the sheet, short ground lead, two-line label, vertical "To Ground (Max Resistance 25 Ohms)" → fixed.

**cam-rc-o1**: 1 cab roof JB with T8007 (4), CLF1EOC (3), F9111 (2), 120V, Coax Patch Cord (RG-59), To Elevator Travel Cable, Network Patch Cord, TU6005 loop to the sensor (1) on its swivel mount on the cab wall; no invented Cab Wall, pointer or title → fixed (his vector devices kept). 2 Calibri → fixed (Carlito). 3 key 1 wrap at "Swivel" → fixed. 4 BNC barrel, Male RJ-45 Connector, A1, Network port, no extra patch cord → fixed. 5 TU6001 3-pin on - / + / L, no 120V lead in the wiring → fixed. 6 TU6005 from the Cam port, Network and Cam labels, box sizes and places → fixed.

**cam-rc-p5**: 1 camera size → fixed (art in his box). 2 junction, wall, cable → fixed. 3 view, callout, key → fixed. 4 wiring, divider → fixed.

**cam-rc-r1**: 1 no added JB; outlet loose above the ceiling, cord through the fitting → fixed. 2 P4705-PLVE art → Axis's own P4705-PLVE drawing in his box (Axis draws it from the side, so the two domes read as one; see Open items). 3 no balloon on the camera → fixed. 4 callouts → fixed. 5 slab, wiring, divider → fixed.

**Columbia, shared**: C-a Mounting Details under the title, italic line → fixed. C-b no invented view titles → fixed. C-c Columbia's own wiring boxes (small Data Outlet with leader, jack, pigtail plug, wide Camera box, surge in the JB), two-line "To PoE Network / Switch" → fixed. C-d clouds and delta 4 → left off (revision marks), **needs Isaiah's sign-off**.

**cam-col-n1**: 1 thick hatched wall in a break-line section, outlet box, break lines, conduit, coupling, back box with cable, black dome, plain "Wall", vertical "To Network Switch (By Others)" → fixed (his vector camera kept). 2 "¾"" → fixed. 3 Patch Cable label place, black dome → fixed. Wiring camera box → fixed.

**cam-col-n2**: 1 slab, thick hatched finished ceiling, back box with cable, ¾" conduit with break lines to the separate JB (by others) with the outlet, To Network Switch → fixed. 2 black dome at his size → fixed. Wiring → fixed.

**cam-col-n3**: 1 slab, hatched ceiling, Cable Support, JB above the ceiling, conduit elbow to the second JB by the stippled masonry wall, 1" EMT through it, side-view camera with black dome, Waterproof Sealant → fixed. 2 small surge box with balloon 2 and GND / OUT / IN, ground up as "To Ground", three-line ground label, patch cable label in the JB, camera on the sheet → fixed.

**cam-col-o1**: 1 two-line title → fixed. 2 wall, Elevator Ceiling, M/C box (2, "M/C" and "T"), To EMR, black dome → fixed. 3 A1, M/C R with BNC in the dashed EMR box, three-line RG59/U label, BNC into M/C T in the dashed Elevator Cab box, patch cable to the Camera → fixed.

**cam-col-o2**: 1 P3245-LVE mini dome under the pendant kit (2) → fixed (his vector). 2 pole with break line, dashed cable, base; back box (4) and wall mount (3) at his size → fixed. 3 key list and Mounting Details → fixed. 4 wiring as N3 → fixed. 5 cloud → left off (C-d).

## Open items for the re-audit
- Device art is the maker's line drawing, not Schneider's picture: inner detail differs by design. Axis draws the P4705-PLVE (R1) from the side, so its two domes overlap where Schneider's picture shows both; the P3807-PVE and P3827-PVE drawings are fitted to his dome-picture boxes.
- TQ5001-E (P3) has no maker vector drawing: its outline is Schneider's picture traced to a silhouette.
- Columbia revision clouds and delta 4: left off pending Isaiah.
