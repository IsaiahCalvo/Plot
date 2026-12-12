# Audit: Rock Center and Columbia camera typicals (cam-rc-*, cam-col-*)

Auditor: independent (did not build these). Date 2026-10-01. Rule: PROTOCOL.md and the Fidelity rule in docs/spec/v2/typicals-decisions.md.

**Result: all 16 regions FAIL.** No region is one-to-one with Schneider. Continued in [cameras-rc-col-2.md](cameras-rc-col-2.md) (Columbia regions and the count table).

## How it was checked
- Schneider: rendered straight from the source PDFs (SE-011 Rev2 pp. 95-99, Columbia Site O Rev4 pp. 67-68) with PyMuPDF at 300 dpi, using the column rects in scripts/typical-gen/review-cameras.mjs.
- Plot: review/<region>-plot.svg rendered in Chromium (/opt/pw-browsers) at the same 300 dpi and the same window (both images line up on the title, as the review does).
- Each region read side by side, as a red/blue overlay, and in zoomed tiles. Crop pairs (left Schneider, right Plot) are in `cameras-rc-col/`: `<region>-mount.png` (title, mounting views, key list, notes) and `<region>-wiring.png` (wiring column) for every region, plus `rc-n2-ceiling-wall.png`, `rc-n2-concrete-wall.png`, `rc-r1-slab-hatch.png`.

## The manifest's "justified" claims: checked, none hold
1. *"Camera art is the maker's vector line work, so shapes differ and scale is one per view."* Crisp art is allowed only at Schneider's outline, size and position. In P1, P2, P3, P5, R1 and Columbia O2 Plot draws a **different product view or a much larger body** (P2/P5: the big P3807 housing about twice Schneider's small side-view dome; R1: one dome where Schneider shows the dual-lens P4705; O2: a large housing for a P3245-LVE mini dome). Not allowed.
2. *"Callout spots chosen by the collision-free placer, so they sit a little off."* They are not a little off: leaders change from Schneider's angled leaders to horizontal ones, callouts move to the other side of the drawing, one callout with two leaders becomes two callouts (N3 "Junction Box"), and some labels end on nothing (P3 "See Note 1", N2 concrete "CAT6 Patch Cord" at the foot of the wall). Not allowed.
3. *"The wiring column uses SE-011's N1 boxes for every job."* That is the opposite of the rule for Columbia: Columbia's own boxes, plugs, leaders and labels (Data Outlet with leader, small jack, pigtail plug, wide Camera box, surge protector inside the JB) are replaced. Not allowed.
4. *"Schneider's CAD export stacks lines, so his crop looks heavier."* Line weight is not the main gap here; geometry is. Where weights can be compared (wiring lines, slab outlines) they are close. This claim does not cover anything listed below.

## Defect patterns (fix once, fixes many)
- **P1. Mounting views are re-composed from a generic template instead of Schneider's construction.** Plot draws one of a few stock scenes (wall + finished ceiling; slab + finished ceiling; cross-hatched exterior wall with invented "Exterior / Interior" labels) and drops Schneider's actual build-up: sloped Outdoor Panels (P3, P4, Q1), the two-leaf stone wall (P3), the slab with break lines and surge-protector JB (Q2), cab roof with JB holding three devices (O1), the hanger rod (P1), and every Columbia scene. Hits 15 of 16.
- **P2. Ceiling dies into the wall wrongly** (what Isaiah saw). Schneider: the finished ceiling runs over the top of the stud wall and stops at its far face; the wall stops under the ceiling; the conduit rises on the wall face past the ceiling. Plot: the wall runs up through and above the ceiling, the ceiling butts into the wall's near face, the conduit sits inside the wall. N2, P2, P5, and copied into P3, N1 (col). See `rc-n2-ceiling-wall.png`.
- **P3. Wall construction and thickness.** Schneider's gypsum wall is a thin strip (about 1/20 in. on paper); Plot's is about twice that. Schneider's concrete wall is a thin strip with a fine dense hatch; Plot uses a wide strip with a coarse 45° hatch. See `rc-n2-concrete-wall.png`.
- **P4. Slab hatch pattern.** Schneider: double-line slab with short, dense slashes (about 3.5 per 0.1 in.). Plot: sparser, longer 45° slashes and a mitred right end. All slab views. See `rc-r1-slab-hatch.png`.
- **P5. Invented words.** View titles Schneider does not have (Q2 "Wall Mounted - Exterior", O1 "Elevator Cab - Interior", all Columbia views), "Exterior"/"Interior" labels, "Finished Ceiling" where Schneider has an Outdoor Panel, "Main unit", "EMR"/"M/C" pointers, "M/C BNC" box text, "120V (by others)" in the wiring.
- **P6. Key numbers changed.** Schneider numbers the JB **4** in P4 and Q1 (it skips 3); Plot renumbers it 3. Key balloons dropped (P3 balloon 4 on the JB) or added (R1 balloon 1 on the camera, which Schneider leaves unballooned).
- **P7. Text and layout positions.** Key list, Note heading and note text sit lower or in another column position (e.g. P4 key list ~0.25 in. lower; P1/P2 keys and notes run off the left of the column); note lines re-wrap ("…installation with / other vendors" becomes one line); "To Ditek Surge Protector in IT Room" wraps to three lines instead of two; Columbia "To PoE Network Switch" wraps to three instead of two; Columbia O1 title is one clipped line ("…Elevator Camer") instead of two lines.
- **P8. Wiring column geometry.** Same parts, wrong places: the JB starts about 0.1 in. lower, and the IP Camera sits about 0.9 in. higher (Schneider's long patch-cord run is shortened by more than half). In Q2, P3 and the Columbia ones the camera box falls off the bottom of the detail.
- **P9. Sheet frame.** Schneider's vertical column dividers between details are missing; neighbouring typicals bleed into the window (N3 shows N2's "Ceiling Slab", "Finished Ceiling", "Note: Reference…"). The Columbia revision clouds and delta 4 are also absent; those are revision marks, so they likely should stay off, but that needs Isaiah's sign-off under the rule.
- **P10. Fonts.** RC O1 and Columbia callouts and key lists set in Calibri by Schneider are in Liberation Sans in Plot; they should be Carlito.

## Rock Center regions (part 1)

### cam-rc-n2 (SE-011 p95): FAIL
1. Recessed wall view, ceiling/wall junction: pattern P2. Schneider's wall stops under the finished ceiling; Plot runs the wall above it and butts the ceiling into it. Fix: the ceiling caps the wall, and the wall stops at the ceiling's underside. (`rc-n2-ceiling-wall.png`)
2. Recessed wall view, wall: P3, about twice too thick. The conduit is drawn inside the wall, but Schneider has it as a thick double line on the wall's back face with the CAT6 visible inside, rising past the ceiling.
3. Recessed view, cable: Schneider's CAT6 comes in from the left above the ceiling and drops into the conduit. Plot's cable starts far up-left and loops over the top of the wall. The callout sits left of the cable instead of right.
4. Concrete view, wall: P3. Coarse 45° hatch on a wide strip, where Schneider has a fine dense hatch on a thin strip. (`rc-n2-concrete-wall.png`)
5. Concrete view, callouts: "CAT6 Patch Cord" moves to the foot of the wall on a long leader, and "Telecom Outlet" and "Junction Box" use horizontal leaders. Schneider stacks Telecom Outlet / CAT6 Patch Cord / Junction Box with angled leaders at the JB.
6. Views placement: both views sit about 0.3 in. right of and above Schneider's. The key "1 Axis, Fixed Camera, P3265-LV" moves from right of the concrete view to under the left view, about 0.3 in. lower. "Note:" and its text move from the right to under the left view.
7. Wiring column: P8. The JB is about 0.33 in. lower, the camera about 0.3 in. higher, and the whole column is offset right.
8. Sheet: P9 (no column divider).

### cam-rc-n3 (p96): FAIL
1. Pendant view: Schneider's threaded conduit is drawn hatched, with the CAT6 patch cord snaking down inside it. Plot draws a plain double line with no cord. (`rc-n3-mount.png`)
2. Upper JB: Schneider's JB is wider, with the Telecom Outlet in its top face and the CAT6 cable run in a raceway along the slab underside. Plot's JB is smaller, and the cable curves down and away.
3. Callouts: Schneider has one "Junction Box" label with two leaders (upper and lower JB), and "Telecom Outlet" above the slab. Plot uses two separate Junction Box labels, with Telecom Outlet below and right of the slab.
4. Slab: P4.
5. Key list and Note are about 0.15 in. lower than Schneider's.
6. Wiring column: P8. The JB is about 0.11 in. lower and the camera about 0.8 in. higher. (`rc-n3-wiring.png`)
7. Sheet: P9. There is no divider at the right, and N2's text shows at the left of the window.

### cam-rc-p1 (p96): FAIL
1. Recessed view: Schneider's hatched hanger rod from slab to mount is missing.
2. Recessed view, camera: P1/claim 1. Plot's dome is about 1.7 times Schneider's width and hangs much lower below the ceiling.
3. The recessed view has no "Ceiling Slab" or "Finished Ceiling" labels inside the column window. Schneider's labels sit at the left edge.
4. Surface view: Schneider draws a small dome tight under a JB at the slab. Plot draws the large P3807 housing (about 1.5 times taller) and runs the view off the right of the column, so "Surface Ceiling Mou…" and "Te…" are clipped.
5. Surface view callouts: Schneider has "CAT6 Patch Cord" above, "Junction Box" left, and "CAT6 Cable" and "Telecom Outlet" right. Plot stacks Junction Box and CAT6 Patch Cord at the left with horizontal leaders.
6. Key list and Note sit about 0.15 in. lower and partly outside the column's left edge.
7. Slab: P4. Wiring: P8. Sheet: P9.
