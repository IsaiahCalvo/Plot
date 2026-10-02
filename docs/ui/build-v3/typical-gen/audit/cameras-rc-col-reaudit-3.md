# Re-audit 3: Rock Center and Columbia camera typicals

Auditor: independent; I did not build or fix these. Date 2026-10-02, branch `claude/gallant-brahmagupta-12ilw6` at 73b0421. Checks the fixes claimed in [cameras-rc-col-fixes-2.md](cameras-rc-col-fixes-2.md) against [cameras-rc-col-reaudit.md](cameras-rc-col-reaudit.md) and [cameras-rc-col-reaudit-2.md](cameras-rc-col-reaudit-2.md). (Named `-3` because `-2` is already the second half of the last re-audit.) Rules: PROTOCOL.md and the Fidelity rule and Rulings in `docs/spec/v2/typicals-decisions.md`. Revision clouds and deltas are left off by ruling.

**Result: 14 of 17 regions PASS. 3 FAIL with 3 defects, all device art (crisp art that does not keep Schneider's outline).** Every window, construction, text run, leader and wiring column checked matches.

## How it was checked
- Fresh review set: `REVIEW_ONLY=<the 20 n1-* / cam-rc-* / cam-col-* regions> SCHNEIDER_DIR=... node --experimental-strip-types scripts/typical-gen/review.mjs`. All cam-rc and cam-col SVGs came out byte-identical to the committed ones. The four `n1-*` SVGs changed (the TP3202 mount art is new since the base merge), so N1 was rechecked on the fresh output.
- My own 400 dpi pass (not the fixer's script): each `review/<region>-plot.svg` rendered in Chromium at 400 dpi, and Schneider's same rect rendered from the PDF with PyMuPDF at 400 dpi. For each one: side by side, a red/blue overlay (red = Schneider only, blue = Plot only), and difference clusters. I read every large cluster at 1x to 4x zoom, and each column by eye in bands (title and views, key and notes, wiring).
- I also ran `scene-check.mjs` at 400 dpi on Columbia N3, O1 and O2, and measured the offset between Schneider and Plot by cross-correlation.
- Crop pairs are in `cameras-rc-col-reaudit-3/`: Schneider | Plot | overlay at 400 dpi, scaled down.

## Earlier defects: checked
| Earlier finding | Now |
|---|---|
| N3 window past the 360 pt rule | Fixed. N3 ends at the rule. None of P1's words or slashes are left. |
| P1 window cut its own column | Fixed. "Ceiling Slab", "Finished Ceiling", "Note:", the whole note, "thru J-hooks or 3/4" conduit" and "Telecom Outlet" are all whole. |
| P1 surface camera outline | Fixed. The flat body over the hemisphere matches N1's and Schneider's outline. |
| P2 recessed and concrete cameras | Fixed. Side-view dome on the flanged body at his size, as in N2. |
| P3 camera under the pendant kit | Fixed. The kit hides the camera's top as his does, and the body, band and hemisphere sit on his. |
| P5 camera | Fixed, as P2. |
| R1 P4705-PLVE | Fixed. Two domes, a centre block and the notched housing at his width. The housing bands sit within about 1 pt. |
| Q2 P3265-LVE side view | Fixed. Flat shield, top tab, separate lower block, visible dome, and line weights close to his. |
| Columbia O2 delta fragment | Fixed. No part of the delta is left. |

## Rock Center regions

### n1 (n1-whole, recessed, surface, wiring): PASS
The new TP3202 art keeps his outline, feet and threaded rod. Its lines are a little heavier than his gray raster, which is within crisp art. The P3265-LV dome, construction, callouts, key, note and wiring all match.

### cam-rc-n2: PASS
### cam-rc-n3: PASS
Window, pendant, conduit, JBs, callouts, key and note all match. "conduit" runs to the rule in Schneider too.
### cam-rc-p1: PASS
### cam-rc-p2: PASS

### cam-rc-p3: FAIL (1)
1. **TQ5001-E wall mount (3) drawn as a bare silhouette** (`rc-p3-wall-mount.png`). Schneider draws a distinct back plate against the stone wall: a tall box with rounded corners, a heavy outline and an inner rectangle. The arm runs into it, with its own inner lines and a lower step at the elbow over the pendant kit. Plot draws one outline around the whole mount, with no inner lines. The plate comes out as a stepped bump on the end of the arm, not a box. The silhouette follows his outer edge within a pixel or two, but crisp art has to keep his line work and not only his outer edge. Fix: trace the plate box, its inner rectangle and the arm's inner lines from his raster, as Q2's P3265-LVE was traced.
- Camera (1), pendant kit (2), JB 4, Outdoor Panel, Stone Wall, the leaders, the key, the notes and the wiring all match.

### cam-rc-p4: FAIL (1)
1. **TQ3201-E mount outline off by 2 to 3 pt** (`rc-p4-mount.png`). With the mount turned to the sloped panel, Plot's right clip sits about 3 pt right of Schneider's. The body's right side and the trim ring's right end run about 2 pt past his. The left and centre clips sit within about 1 pt. Fix: fit the TQ3201-E art to his outline, mainly the right clip and the ring's length, not only to his box.
- Dome (1), JB 4, both Outdoor Panels, the leaders, the key, the notes and the wiring all match.

### cam-rc-q1: FAIL (1)
1. **TP3201 trim ring wider and deeper than his** (`rc-q1-mount.png`). Schneider's trim ring is a thin band under the mount body: two dark lines and a faint lower edge. Plot's ring starts about 3 to 6 pt further left, and its square left end sits under the "See Note 1" arrowheads. It ends about 2 pt further right and hangs about 2 pt deeper. The body's left wall is also about 1 pt further left. The dome and clips match. The last re-audit said the ring was "within about 1 pt"; at 400 dpi it is not. Fix: fit the ring's length and depth to his raster.

### cam-rc-q2: PASS
### cam-rc-o1: PASS
The wiring matches box for box. The notes about the Cab Roof Bold Italic face from the last re-audit still apply.
### cam-rc-p5: PASS
### cam-rc-r1: PASS

## Columbia regions
### cam-col-n1: PASS
### cam-col-n2: PASS
### cam-col-n3: PASS
The red arcs at the left edge of Schneider's crop are N2's revision cloud, which crosses his rule. Plot rightly leaves it off.
### cam-col-o1: PASS
The typical aligns with Schneider exactly (offset 0, 0 in the scene-check frame). Tooling note, not a typical defect: the `cam-col-o1` review window in `review-cameras.mjs` is framed 1.26 pt right of Schneider's crop (offset measured on the review PNGs). So the review overlay doubles every line, and the `col-o1` row in the review set looks worse than the drawing is. The title anchor `[987.9, 35.88]` should be re-measured against the new 853.2 pt rect.
### cam-col-o2: PASS
The whole delta and cloud are gone. The P3245-LVE, TP3103-E, T91E61 and TQ1601 art match side by side.

## Count per region
| Region | Result | Defects |
|---|---|---|
| n1 (whole, recessed, surface, wiring) | PASS | 0 |
| cam-rc-n2 | PASS | 0 |
| cam-rc-n3 | PASS | 0 |
| cam-rc-p1 | PASS | 0 |
| cam-rc-p2 | PASS | 0 |
| cam-rc-p3 | FAIL | 1 |
| cam-rc-p4 | FAIL | 1 |
| cam-rc-q1 | FAIL | 1 |
| cam-rc-q2 | PASS | 0 |
| cam-rc-o1 | PASS | 0 |
| cam-rc-p5 | PASS | 0 |
| cam-rc-r1 | PASS | 0 |
| cam-col-n1 | PASS | 0 |
| cam-col-n2 | PASS | 0 |
| cam-col-n3 | PASS | 0 |
| cam-col-o1 | PASS | 0 |
| cam-col-o2 | PASS | 0 |
| **Total** | **14 PASS, 3 FAIL** | **3** |

The worst three are P3's wall mount (missing back plate and inner lines), Q1's trim ring (3 to 6 pt too long) and P4's mount (right clip and ring 2 to 3 pt off).
