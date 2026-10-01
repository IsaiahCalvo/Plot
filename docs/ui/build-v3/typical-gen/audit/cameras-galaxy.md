# Audit: Galaxy camera typicals (cam-gx-*)

Auditor: independent (did not build these). Date 2026-10-01. Protocol: `audit/PROTOCOL.md`.
Source: Galaxy Core and Shell Rev3, pages 146-151, rendered with PyMuPDF at 300 dpi using the column rects in `scripts/typical-gen/review-cameras.mjs`.
Plot: `review/cam-gx-*-plot.svg` rendered with Playwright (Chromium) at 300 dpi. Each was also rendered with the viewBox widened 3 in each side, so anything Plot draws outside the column could be seen.
Crop pairs are in `audit/cameras-galaxy/<region>-<part>.png`, with Schneider on the left and Plot on the right, on the same paper coordinates.

Part 2 (N6 to N17 and O1, plus the counts): [cameras-galaxy-2.md](cameras-galaxy-2.md).

## Verdict

No region passes. The upper "mounting view" of every Galaxy camera is not Schneider's Galaxy view. It is a generic view built from a template (thin glass wall plus soffit, finished ceiling, "Telecom Outlet" box, "Exterior/Interior" labels). The template carries Rock Center SE-011 wording and construction into Galaxy. The builder's "justified" notes do not hold up:
- "Crisp art, shapes differ in detail": the art is not the same outline, size or view. Several cameras are drawn from the front instead of the side, and others are 1.3 to 1.6 times larger. Protocol item 2 needs the same outline, size and position.
- "Callout spots chosen by the placer": the callouts are not only moved. Many are missing, extra or reworded.
- "Wiring column uses SE-011's boxes for every job": this is an unapproved difference by definition. It also moves and stretches the Galaxy column until it runs off the sheet.
- "CAD export stacks lines": true for weight on screen only. It does not explain any defect below.

## Common defects (referenced per region as C1 to C11)

- **C1 Wiring column moved.** Schneider's wiring column starts about 3.9 in below the title. Plot's starts 0.9 to 2.1 in lower when the view above is taller, and its patch cord to the camera is about 1 in shorter. In the surge-suppressor typicals (N6 to N10, N12 to N14, N16), the IP Camera box lands 1.3 to 2.5 in below the bottom of the column (Plot y = 11.8 to 13.1 in, column ends at 10.56 in), so it is off the sheet. Fix: anchor the wiring column at Schneider's y and keep Schneider's cord lengths and box spacing.
- **C2 Wrapped tags flattened.** Schneider wraps "CAT6A Cables / (By Others)" (and in O1 "Fibers in Travel Cable / (By Others)") onto two lines, set left of the cable. Plot puts them on one line. Fix: keep Schneider's line break.
- **C3 Invented view titles.** Schneider titles views only on N1, N2 and N17. Plot adds "Surface Ceiling Mounted - Interior", "Surface Ceiling Mounted", "Surface Wall Mounted", "Soffit Mounted - Exterior", "Wall Mounted - Exterior", "Corner Mounted - Exterior" and "Elevator Cab - Interior". Fix: remove them.
- **C4 Junction box and conduit replaced.** Schneider seats the camera on a junction box ("Junction Box" callout). A 3/4" conduit runs from the box along the slab or wall face ("3/4" Conduit to above finished ceiling"), and the patch cord leaves the end of the conduit. Plot draws a small "Telecom Outlet (By others)" box in a smaller box and adds the callouts "Telecom Outlet (By others)", "Common Pathway (By Others)" and "CAT6A Patch Cord", all SE-011 wording. It has no conduit and often no "Junction Box" callout, and the cord curves through the air. Fix: draw Schneider's box, conduit and callouts, and nothing else.
- **C5 Camera art not one-to-one.** The view is wrong (front or bottom view in place of Schneider's side elevation) on N4, N5, N6, N7, N8, N9, N10 and N16. The body is a different product outline on N11, N12, N13 and N14. On N1 and N2 the outline is right but the scale is 1.3 to 1.6 times too large. Fix: trace Schneider's side elevation at Schneider's size and position.
- **C6 Construction differs.** Plot's walls are about 2 times Schneider's thickness and its hatch pitch is about 1.4 times coarser. It adds "Exterior" and "Interior" labels that Schneider does not have. It adds soffits, finished ceilings and glass walls where Schneider has none (detailed per region).
- **C7 Leader ends.** Schneider's leaders end in a small open circle on the object, with no arrowhead. Plot uses filled arrowheads on many callouts ("3/4" Conduit...", "Telecom Outlet...", "Common Pathway..."). Fix: use Schneider's open-circle ends.
- **C8 Key list and Note moved.** Schneider puts the key list right under the view, and the Note in a second column beside it, wrapped to 3 lines. Plot puts them 0.3 to 1.6 in lower and further left, and sets the Note on one line that runs past the column edge (N12, N13, N14). Fix: use Schneider's position and line breaks.
- **C9 Revision marks dropped.** These are missing: revision deltas (N5 Δ2, N6 Δ2, N10 Δ2, N14 Δ2 and Δ3, O1 Δ2 and Δ3) and revision clouds (N8, N12, N13, N14, N16). They are Schneider revision markup, so Isaiah must decide whether a typical should carry them. Until he decides, they count as unapproved differences.
- **C10 Column rules missing.** Schneider draws a vertical rule between detail columns. Plot draws none (this is set at sheet level).
- **C11 Overflow.** Plot draws outside its column: N1 from -0.56 in to 8.13 in (column is 6.79 in wide), N10 at -0.11 in, N14's Note at 0, and O1's Sensor Unit past the right edge. Fix: follow Schneider's layout, which fits.

## cam-gx-n1 (page 146, left)

1. Recessed view, the ceiling at the camera (`n1-recessed.png`). Schneider runs the Finished Ceiling as one tile up to the mount. The trim ring sits just under the ceiling face, and the bracket wings sit on top of the tile. Plot cuts the ceiling into two tiles that stop about 0.07 in short of the housing on each side, which leaves open gaps, and the dome hangs below a ring set inside the gap. Fix: make the ceiling run to the housing, with the trim under it as Schneider draws it.
2. Recessed view, the camera and TP3202 mount are about 1.4 times Schneider's size, and the slab-to-ceiling distance is larger (C5).
3. Recessed view, callouts. Schneider has one callout, "CAT6A Patch Cord / To Common Pathway / thru J-hooks or 3/4" conduit", above and right of the cord at x 3.4 in, y 1.1 in. Plot moves it below the ceiling and adds a left "CAT6A Patch Cord" callout and a "Telecom Outlet (By others)" box on the cord, neither of which Schneider has. Fix: one callout at Schneider's spot, and no outlet box.
4. Surface view (`n1-surface.png`). Schneider shows the camera on a tall junction box on the slab, a conduit along the slab underside to the right, the "CAT6A Patch Cord..." callout below it, and a "Junction Box" callout. Plot has a short box with an inner "Telecom Outlet" box, the cord in the air rising through the slab hatch, the callouts "Common Pathway (By Others)", "CAT6A Patch Cord" and "Telecom Outlet (By others)", and no "Junction Box" callout (C4). The surface view is also 0.8 in further right and crosses into N2 (C11).
5. Slab hatch: Schneider's pitch is about 0.05 in and Plot's is about 0.075 in. Plot's slab is shorter on the left (C6).
6. Key list (`n1-keylist.png`): Schneider has it at x 1.3 in, y 2.4 in, under the recessed view. Plot has it at x -0.4 in, outside the column (C8, C11).
7. Wiring: the "To PoE Switch" text and the label box are 0.1 in higher, and the box is 0.06 in taller (`n1-wiring-top.png`). Also C2.
8. Wiring, patch cord: Schneider's is 2.8 in long and Plot's is 0.9 in. The IP Camera box is 1.1 in higher (`n1-wiring-bottom.png`, C1).
9. C10.

## cam-gx-n2 (page 146, right)

1. Recessed wall view (`n2-recessed.png`). Schneider draws a thin wall (about 0.05 in) that stops at the Finished Ceiling. The ceiling tile comes in from the left and butts the top of the wall. Plot draws a wall about 0.12 in thick that runs 0.3 in above the ceiling, with the ceiling dying into its side lower down (C6). Fix: the wall stops under the ceiling, and the ceiling meets it as Schneider draws.
2. Recessed view: Schneider has a junction box on the room side of the wall, a 3/4" conduit up the face, and the cord curling left above the ceiling. Plot has a tiny outlet box inside the wall, conduit lines inside the wall, and the cord running over the top of the wall. The "Junction Box" callout is missing, and "Telecom Outlet", "CAT6A Patch Cord" and "Common Pathway" are added (C4).
3. Concrete wall view (`n2-concrete.png`): same as defect 2. The hatched wall is about 2.4 times thicker with coarser hatch. A "CAT6A Patch Cord" leader runs 1.2 in down through the wall to the bottom. "Junction Box" is missing.
4. Both views: the patch-cord callout is on the left and the cord is a long S. Schneider puts it on the right with a short curl. C7 on "3/4" Conduit".
5. Camera art is about 1.3 times larger, and the dome profile differs (C5).
6. Key list: Schneider has it at x 2.4 in, y 3.0 in, between the views. Plot has it at x 0.25 in, y 3.7 in (C8).
7. Wiring: starts 1.0 in lower (C1). C2. C10.

## cam-gx-n3 (page 147, left)

1. View title "Surface Ceiling Mounted - Interior" is invented (C3).
2. Mount (`n3-view.png`). Schneider puts the gang box plate (2) and the M3068-P dome (1) directly under a junction box on the slab. Plot draws a vertical pipe through the slab with a box on it and the dome hanging 0.35 in lower, detached. Fix: seat the camera on the box.
3. Conduit: Schneider runs a 3/4" conduit along the slab to x 3.3 in, ending in a flex cord. Plot has no conduit. "3/4" Conduit to above finished ceiling" and "Junction Box" are missing, and "Common Pathway", "CAT6A Patch Cord" and "Telecom Outlet" are added (C4).
4. The patch-cord callout is at x 2.9 to 3.8 in. Schneider has it at x 1.1 to 1.6 in, above the slab with its leader down to the cord end.
5. Key list: Schneider y 1.33 in, Plot y 1.25 in, Plot further left (C8).
6. Wiring: the patch cord is 1.0 in shorter and the camera 1.0 in higher (`n3-wiring.png`, C1). C2. C10.

## cam-gx-n4 (page 147, middle)

1. "Surface Ceiling Mounted" title is invented (C3).
2. Camera (`n4-view.png`): Plot draws the P3245-LVE from below (round, with stray bracket lines on either side). Schneider draws a side elevation of the dome under a junction box (C5).
3. Junction box, conduit and both callouts are missing, and the outlet callouts are added (C4).
4. Wiring (`n4-wiring.png`): C1 (camera 0.9 in higher), C2. C10.

## cam-gx-n5 (page 147, right)

1. "Surface Wall Mounted" title is invented (C3).
2. Camera (`n5-view.png`): Plot draws the front of the dome, inside a bracket outline. Schneider draws a side elevation on a junction box on the face of the wall (C5).
3. Wall: Schneider's hatched wall is about 0.05 in thick and Plot's about 0.12 in. Plot's wall starts 0.2 in lower (C6).
4. Junction box is replaced by an outlet box. "Junction Box" is missing. "Telecom Outlet", "Common Pathway" and a 1.2 in "CAT6A Patch Cord" leader to the wall bottom are added. "3/4" Conduit..." uses an arrowhead (C4, C7).
5. The patch-cord callout is on the left with a long S cord. Schneider puts it on the right with a short curl at the top of the conduit.
6. Revision delta Δ2 at x 1.9 in, y 2.0 in is missing (C9).
7. Key list: Plot is 0.65 in lower and 0.5 in further right (C8).
8. Wiring: starts 0.6 in lower (C1). C2. C10.
