# Re-audit: Rock Center and Columbia camera typicals (cam-rc-*, cam-col-*, N1)

Auditor: fresh and independent. I did not build, fix or first-audit these. Date 2026-10-01. Rules: PROTOCOL.md, the Fidelity rule and the Rulings in docs/spec/v2/typicals-decisions.md. Revision clouds and deltas are left off by ruling, so their absence is not a defect.

**Result: 9 of 17 regions PASS. 8 FAIL with 10 defects.** Construction, text, leaders, hatching and all wiring columns now match Schneider. What is left: two windows set wrong (N3 and P1), the delta on Columbia O2, and the camera art in six Rock Center regions, where the drawing is the maker's product outline and not Schneider's.

## How it was checked
- Schneider's columns rendered straight from the PDFs (SE-011 Rev2 pp. 95-99, Columbia Site O Rev4 pp. 67-68) with PyMuPDF at 300 dpi. Plot's typicals came straight from `src/document/typical-gen` (`generateTypical`) and were rendered in Chromium at the same 300 dpi with embedded Carlito (`scripts/typical-gen/scene-check.mjs`, my own run, output in my scratchpad). I checked that `review/*-plot.svg` (written 19:03) matches the current generator.
- For each region: side by side, a red/blue overlay (red is Schneider only, blue is Plot only), and a difference image. I grouped the difference pixels into clusters and read every cluster at full 300 dpi. I also read each whole column by eye in three bands.
- I checked each detail's window against Schneider's column rules (the vertical lines on the sheet), and I checked every text run in every review SVG for clipping at the SVG's edge.
- I checked fonts against the PDF's font table. SE-011 is all Arial except RC O1, which is Calibri. Columbia is Arial except the delta and title-block Calibri runs. Plot matches this: Liberation Sans for Arial and Carlito for Calibri.
- I checked hatch pitch at 1200 dpi against Schneider's bitmap cell. The slab is a 6 pt slash cell, and Plot's vector slashes have the same pitch and phase. The concrete wall, outdoor panel and Columbia finished ceiling also match, and the stone and masonry stipple matches in density.
- Crop pairs are in `cameras-rc-col-reaudit/`. Each one is Schneider | Plot | overlay at 300 dpi, scaled down. The exception is `rc-p1-frame-clips.png`: Schneider's full column on top, and Plot's window below it, placed where it sits on the sheet.

## The earlier audit's defects: checked
| Earlier finding | Now |
|---|---|
| P1 stock scenes (outdoor panels, stone wall, slab with break lines and surge JB, cab roof JB, hanger rod, Columbia scenes) | Gone. Every view is Schneider's own construction, path for path. |
| P2 ceiling dies into the wall wrongly | Gone. The ceiling caps the wall as in Schneider (N2, P2, P5). |
| P3 wall thickness and concrete hatch | Gone |
| P4 slab hatch | Gone. His cell, his pitch. |
| P5 invented words | Gone. Every word is his, including his "J-hocks" typo in N1 and R1, which is reproduced faithfully. |
| P6 key numbers (JB 4 in P4 and Q1, no balloon on the R1 camera) | Gone |
| P7 text positions and line breaks | Gone. Remaining sub-pixel drift on long lines (about 0.4 pt at the end of a line) is the font substitute, which is allowed. |
| P8 wiring column geometry | Gone. Every RC and Columbia wiring column overlays exactly. |
| P9 neighbours bleeding into the window | **Not gone in N3.** It moved: P1's window now cuts off P1's own words (see N3-1 and P1-1). |
| P10 Calibri runs | Gone. RC O1 and the Columbia Calibri runs use Carlito. |
| Claim 1, device art at Schneider's outline and size | **Not gone** for the P3807 and P3827 (P1, P2, P3, P5), the P4705 (R1) and the Q2 P3265-LVE. See below. |
| Claim 3, Columbia wiring | Gone. Columbia's own Data Outlet with its leader, small jack, pigtail, wide Camera box; surge protector with balloon 2 and GND/OUT/IN; three-line ground label; M/C R and M/C T with BNCs in the dashed EMR and Elevator Cab boxes. |
| RC O1 wiring (BNC barrel, Male RJ-45, A1, Network/Cam ports, TU6001 -/+/L, no extra patch cord, no 120V lead) | Gone. The column overlays Schneider's exactly. |

## Rock Center regions

### cam-rc-n1 (and n1-whole, n1-recessed, n1-surface, n1-wiring): PASS
Construction, callouts, keys, note and wiring overlay exactly. The TP3202 and P3265-LV art matches Schneider's outline, size and position. Words clipped at the edges of the n1-recessed, n1-surface and n1-wiring PNGs come from the review's crop windows, and Schneider's crops are cut the same way.

### cam-rc-n2: PASS
Both side-view P3265-LV domes match Schneider's outline box, the hemisphere and the body flange. The wall, ceiling cap, conduit, callouts, key, note and wiring are exact.

### cam-rc-n3: FAIL (1)
1. **Window runs past Schneider's column rule** (`rc-n3-neighbour-bleed.png`). Schneider's N3 column ends at the rule at x = 360 pt on p96. Plot's N3 window runs to 419.6 pt, so the N3 drawing carries pieces of P1 at its right edge: "Ceiling Sl", "Finished C", "Note:" and loose slab-hatch slashes with no slab outline. Fix: end N3's window at Schneider's rule (360 pt). These words belong to P1 (see P1-1).

### cam-rc-p1: FAIL (2)
1. **Window cuts off P1's own column on both sides** (`rc-p1-frame-clips.png`). Schneider's P1 column runs from the rule at 360 pt to the rule at 886.5 pt. Plot's window is 419.6 to 826.9 pt. In `review/cam-rc-p1-plot.svg` the left edge now reads "ab" for "Ceiling Slab" and "Ceiling" for "Finished Ceiling". The "Note:" heading is missing, the note reads "ce to SEC-N series…", and the left ends of the slab and ceiling are cut. On the right, "thru J-hooks or 3/4" conduit" is cut to "thru J-hooks c", "Telecom Outlet" to "Telecom Outle", and the surface slab loses its right end. Fix: set P1's window to Schneider's column, 360 to 886.5 pt.
2. **Surface view camera outline** (`rc-p1-surface-camera.png`). Schneider draws a wide, flat dome body (about 0.57 in. across) with a smaller clear hemisphere below it. Plot draws Axis's P3807-PVE housing as one deep U shape. The outline box is the same, but the outline is not: the flat body, the step and the hemisphere are gone. Fix: draw a crisp dome with Schneider's outline (flat body over a hemisphere) at his size, as the recessed view already does.

Continued in [cameras-rc-col-reaudit-2.md](cameras-rc-col-reaudit-2.md).
