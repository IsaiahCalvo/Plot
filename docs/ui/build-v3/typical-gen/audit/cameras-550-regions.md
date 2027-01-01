# Audit: 550 Madison camera typicals, defects by region

This file continues `cameras-550.md`. C1 to C11 are the shared defects defined there. Each region lists the shared defects that apply to it, then its own defects. Crop pairs are in `cameras-550/`: `<code>-title.png`, `<code>-mount.png` and `<code>-wiring.png`, plus the zoom files named below.

## cam-550-n1 (page 66, recessed ceiling). FAIL
Shared: C1, C2, C3, C4, C7, C8 (4.4"), C9, C10, C11.
1. *Mounting view, left of the housing.* Schneider runs a safety wire from the slab to the housing, with a "Safety Wire" callout and a filled arrow. Plot has neither (no "Safety" text in the SVG). *Fix:* add both.
2. *Ceiling.* Schneider draws the ceiling as a heavy hatched tile band and labels it "Ceiling" below the band at the left. The housing passes through the band, with its body between the ceiling and the slab. Plot draws a thin "Finished Ceiling" board with a small housing. *Fix:* match the band and the label.

## cam-550-n2 (page 66, pendant wall/column). FAIL
Shared: C1 to C11 (7.2"). Zoom: `n2-ceiling-wall-zoom.png`.
1. *Conduit.* Schneider draws "Cable Patch Cord in ¾" Conduit" as a dashed line rising from the single gang box in the stud cavity, through the ceiling, to the J-hooks. Plot draws a solid double line on the wall face that bends into a sagging cable. *Fix:* draw the dashed conduit in the cavity.

## cam-550-n3 (page 66, surface wall back box). FAIL
Shared: C1, C2, C3, C4, C5, C6 ("Existing Wall" stipple), C7, C9, C10, C11.
1. *Wiring, top-left corner of the junction box.* Schneider puts key ② there, because the back box is the junction box. Plot has no ②. *Fix:* add it.
2. *Mounting view.* Plot adds a "Junction Box" callout that Schneider does not have. *Fix:* remove it.

## cam-550-n4 (page 67, exterior surface wall). FAIL
Shared: C1 to C11 (4").
1. *"Exterior" and "Interior".* Schneider sets them in plain 6 pt at the base, one on each side of the wall. Plot sets them in bold italic, lower down. *Fix:* match.

## cam-550-n5 (page 67, surface wall/column). FAIL
Shared: C1 to C11 (4"). Zoom: `n5-ceiling-wall-zoom.png`.
1. *Conduit.* The same as N2 #1.
2. *Key ②.* Schneider puts ② at the lower left of the adapter plate. Plot puts it on the box. *Fix:* move it.

## cam-550-n6 (page 72, slab ceiling surface). FAIL
Shared: C1, C2, C3, C4, C7, C8 (4.4"), C9, C10, C11.
1. *Mounting Details text.* Plot's text runs off the left edge of the column ("Details:", "amera mounting…"). *Fix:* keep it inside the column.
2. *Wiring box label.* Schneider: "Junction Box (By Others)". Plot: "Double Gang Junction Box (By Others)". *Fix:* use Schneider's words.

## cam-550-n7 (page 72, recessed wall). FAIL
Shared: C1 to C11 (4").
1. *Mounting view.* Schneider recesses the camera into the wall cavity in the TM3201 housing, with the single gang box beside it. Plot draws a surface camera in front of a box. *Fix:* draw it recessed.
2. *Wiring.* Schneider's N7 column has no junction box. Plot adds a dashed "Single Gang Junction Box". *Fix:* remove it.

## cam-550-o1 (page 67, recessed ceiling). FAIL
Shared: C1, C2, C3, C4, C7, C8 (5.9"), C9, C10, C11.
1. The safety wire and its callout are missing, as in N1 #1.
2. The ceiling band and its label differ, as in N1 #2.

## cam-550-o2 (page 68, surface wall back box). FAIL
Shared: C1 to C11 (5.9").
1. Key ② is missing from the wiring junction box corner, as in N3 #1.
2. Plot adds a "Junction Box" callout to the view, as in N3 #2.

## cam-550-o3 (page 68, exterior pendant wall). FAIL
Shared: C1 to C11 (17.3"). Zoom: `o3-bottom-truncated.png`.
1. *Bottom of the column.* Plot's layout is taller than Schneider's, so the "IP Camera" box is cut off at the frame and its caption is lost. *Fix:* use Schneider's vertical layout.
2. *Through-wall conduit.* Schneider labels it "¾" Exterior Rated Conduit and Penetration (By Others)". Plot has only "3/4" Conduit". *Fix:* add the callout.

## cam-550-o4 (page 68, pendant wall/column). FAIL
Shared: C1 to C11 (17.3").
1. The bottom of the column is cut off, as in O3 #1.

## cam-550-p1 (page 69, multi-directional surface ceiling). FAIL
Shared: C1, C2, C3, C4, C7, C8 (6.3"), C9, C10, C11. Zoom: `p1-notes-clipped.png`.
1. *Note.* Schneider sets "Note: The consultant drawings indicate a recessed ceiling mount application. However, Hanwha does not offer a recessed mounting kit for this camera part." in italic, on two lines, between the view and the key list. Plot moves it into its Mounting Details paragraphs, upright, with new line breaks. *Fix:* match Schneider.
2. *Mounting Details text.* It runs off the left edge, as in N6 #1.
3. *Wiring box label.* "Double Gang Junction Box (By Others)" should read "Junction Box (By Others)".

## cam-550-p2 (page 69, multi-directional pendant wall). FAIL
Shared: C1 to C11 (14").
1. *Riser label.* Schneider: "To PoE Network" / "Switch" on two lines. Plot uses three lines. *Fix:* match.
2. *Wiring box label.* The same as P1 #3.

## cam-550-q1 (page 69, exterior multi-sensor pendant wall). FAIL
Shared: C1 to C11 (16.8").
1. *Conduit callout.* Plot is missing "¾" Exterior Rated Conduit and Penetration (By Others)". It has "3/4" Conduit (By Others)" only.
2. *Wiring box label.* The same as P1 #3.

## cam-550-q2 (page 70, multi-sensor slab ceiling). FAIL
Shared: C1, C2, C3, C4, C7, C8 (12.4"), C9, C10, C11.
1. *Mounting Details text.* It runs off the left edge, as in N6 #1.
2. *Wiring box label.* The same as P1 #3.

## cam-550-q3 (page 71, exterior multi-sensor pendant corner). FAIL
Shared: C1 to C11 (20.7").
1. The exterior conduit callout is missing, as in Q1 #1.
2. *Corner mounting hardware ④.* Schneider draws it on the wall corner with its bolt pattern. Plot draws a small plate. *Fix:* match.
3. *Key list.* Schneider sets the circled numbers flush left, with no indent. Plot indents them.
4. *Wiring box label.* The same as P1 #3.

## cam-550-r1 (page 70, pinhole wall). FAIL
Shared: C1 to C11 (0.9" and 0.8"). Zoom: `r1-wiring-zoom.png`.
1. *Mounting view, above the ceiling.* Schneider draws the main unit ② and the "12VDC Power Supply Unit" above the ceiling. It also draws "Incoming 12VDC (By Others)", "CAT6 Manufactured Cable" and "See Note 3". Plot draws ② on top of a "Finished Ceiling" and cuts the power supply label to "VDC Power Supply Unit" at the column edge. *Fix:* match Schneider's positions and keep the words inside the column.
2. *Bracket ③.* It is missing from Plot's art. Plot shows ① and ② only. *Fix:* add it.
3. *Note references.* Schneider's "See Note 2" and "See Note 3" point to the numbered sheet notes. Plot's notes have no numbers, so these references point at nothing (C3). *Fix:* keep the numbered sheet notes.
4. *Wiring, power supply.*
   - Schneider writes "12VDC Power Supply Unit" inside the box. Plot puts a caption under an empty box.
   - Schneider draws two "Manufactured Cable" arrows. Plot has one label on the line.
   - Schneider brings "Incoming 12VDC (By Others)" in horizontally from the left. Plot brings it in from the top as rotated text.
   - Plot is missing the "See Note 2" arrow.

   *Fix:* match all four.
5. *Wiring, main unit.* Schneider writes "Main Unit" with ② inside the box and draws the "RJ45 Connector" and "RJ12 Connector" arrows. Plot has rotated text, no ② and no arrows.
6. *Plugs.* Schneider puts an RJ12 at the main unit output and a plain square at the camera. Plot draws RJ45 plug icons at both ends. *Fix:* match the connector types.

Note, not counted: Schneider has a revision cloud and a delta-2 triangle around "FA1105" in the key list. Isaiah should decide whether revision marks belong in a library typical.

## cam-550-s1 (page 70, bullet on revolving door top). FAIL
Shared: C1, C2, C3, C7, C9, C10, C11. Zoom: `s1-zoom.png`. (The builder rated this one roughest; it is.)
1. *Door top.* Schneider draws the door top as a dot-stippled band, with "Revolving Door" in plain text below it at the left and the door edge as a vertical line dropping from the left end. Plot draws a 45° hatched slab, with "Revolving Door" in bold italic at the right and no door edge line. *Fix:* match.
2. *Camera.* Schneider's bullet is large, and its base sits on the surface. Plot's camera is a small box on a thin post standing above the surface, about a quarter of Schneider's size. *Fix:* use Schneider's outline, size and position.
3. *Conduit and home-run.* Schneider runs the ¾" conduit flat on the surface into the camera base, with an "A1" tag and a "To Network Switch" label at the left. Plot's conduit floats above the surface, its home-run cable droops below the door, and the view has no A1. *Fix:* match.

Note, not counted: Schneider has a revision cloud and a delta 2 around the conduit callouts (see the R1 note).

## cam-550-e1 (page 71, elevator recessed door). FAIL
Shared: C1, C2, C3, C6, C7, C8 (0.8" and 2.4"), C9, C10, C11. Zoom: `e1-wiring-zoom.png`.
1. *Mounting view.* Schneider's view has no ceiling. The main unit ② sits on the stippled "Elevator Cab Maintenance Access Door", the Altronix ④ is at the top, and the sensor ① with bracket ③ passes through the door. Plot draws ② lying on a "Finished Ceiling" and a gray wall. *Fix:* match Schneider's view.
2. *Callouts and art.* Keys ③ and ④ are missing from the art. The "Manufactured Cable" loop and its callout are missing. "Travel Cable (By Others)" and "To Elevator Panel" are not at Schneider's spots.
3. *Wiring, cable tag.* Plot writes "CAT6 Patch Cord" where Schneider writes "CAT6 Patch Cable".
4. *Wiring, M/C box.* Schneider writes "M/C" large, "Transceiver" small, and ④ inside the box, and draws a "RG59 Connector" arrow. Plot writes "RG59" inside the box, puts a rotated "M/C Transceiver" outside it, and has no ④ and no arrow.
5. *Wiring, main unit.* The "Main Unit" box has no ②, and the RJ45 and RJ12 Connector arrows are missing.
6. *Bottom of the column.* The IP Camera box and the "Elevator Fixed Modular Network Camera" caption are cut off below the frame.

## cam-550-e2 (page 71, elevator corner). FAIL
Shared: C1, C2, C3, C6, C7, C8 (8.6" diagonal), C9, C10, C11. Zoom: `e2-zoom.png`. (The builder rated this one roughest; it is.)
1. *Camera art.* Plot's art is broken: loose fragments, a lens dot drawn off the body, and a stray L-shaped line under the camera. It is not Schneider's corner housing (a rounded triangle with a dome circle and a black lens). *Fix:* use Schneider's outline at Schneider's size.
2. *Cab ceiling and wall.* Schneider stipples both. Plot hatches the ceiling and leaves the wall plain gray.
3. *Cable route.* Schneider's "CAT6 Patch Cable" curves down through the ceiling at the corner into the camera. Plot runs it above the ceiling and off to the left, with a tag circle.
4. *Junction box.* Schneider's box sits above the ceiling with the converter ② inside it, an arrow from the left labelled "Junction Box (By Others)", and "Travel Cable (By Others)" plus "To Elevator Panel" at the right. Plot's box sits on the ceiling with its labels in one cluster at the right.
5. *Wiring, M/C box.* Schneider writes "M/C", "Transceiver" and ② inside the box and draws a "RG59 Connector" arrow. Plot writes "RG59" with no ② and no arrow.

## Count per region

| Region | Shared | Own | Total |
|---|---|---|---|
| cam-550-n1 | 9 | 2 | 11 |
| cam-550-n2 | 11 | 1 | 12 |
| cam-550-n3 | 10 | 2 | 12 |
| cam-550-n4 | 11 | 1 | 12 |
| cam-550-n5 | 11 | 2 | 13 |
| cam-550-n6 | 9 | 2 | 11 |
| cam-550-n7 | 11 | 2 | 13 |
| cam-550-o1 | 9 | 2 | 11 |
| cam-550-o2 | 11 | 2 | 13 |
| cam-550-o3 | 11 | 2 | 13 |
| cam-550-o4 | 11 | 1 | 12 |
| cam-550-p1 | 9 | 3 | 12 |
| cam-550-p2 | 11 | 2 | 13 |
| cam-550-q1 | 11 | 2 | 13 |
| cam-550-q2 | 9 | 2 | 11 |
| cam-550-q3 | 11 | 4 | 15 |
| cam-550-r1 | 11 | 6 | 17 |
| cam-550-s1 | 7 | 3 | 10 |
| cam-550-e1 | 9 | 6 | 15 |
| cam-550-e2 | 9 | 5 | 14 |
| **All 20** | | | **253** |

Passes: 0 of 20.
