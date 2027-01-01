# Re-audit: Rock Center and Columbia camera typicals, part 2

Continues [cameras-rc-col-reaudit.md](cameras-rc-col-reaudit.md). Crop pairs are in `cameras-rc-col-reaudit/`. Each is Schneider | Plot | overlay, where red is Schneider only and blue is Plot only.

## Rock Center regions (continued)

### cam-rc-p2: FAIL (2)
1. **Recessed view camera** (`rc-p2-camera-recessed.png`). Schneider draws the same side-view dome as N2: a hemisphere on a flanged body, about 0.57 in. tall on paper. Plot draws Axis's P3807-PVE profile turned 90 degrees, a rounded housing about 0.37 in. tall. That is about two-thirds of Schneider's height, with a different outline and no hemisphere. Fix: use Schneider's side-view dome outline at his size, as in N2.
2. **Concrete view camera** (`rc-p2-camera-concrete.png`). Same defect in the second view.

### cam-rc-p3: FAIL (1)
1. **Camera (1) under the pendant kit** (`rc-p3-camera.png`). Schneider draws a wide, flat dome body with a clear hemisphere under it, as wide as the pendant kit's skirt. Plot draws the narrower U-shaped P3807 housing, so the outline and width differ. Fix: use Schneider's dome outline at his size.
- Checked and passing: the TQ5001-E wall mount (3) is a traced silhouette, and it follows his outline and position within a pixel or two. The TQ3101-E pendant kit (2), the Outdoor Panel, the two-leaf stippled Stone Wall, the JB (4), the three "See Note 1" leaders, the key list, the note wrap "…with other / vendors." and the wiring all match.

### cam-rc-p4: PASS
Two Outdoor Panels, the TQ3201-E turned with the sloped panel, the vector dome, JB 4, the two "See Note 1" leaders, the key, the note wrap and the wiring all match.

### cam-rc-q1: PASS
Same build as P4, with the TP3201 turned 7 degrees. The trim ring sits within about 1 pt of his, which is acceptable for crisp art.

### cam-rc-q2: FAIL (1)
1. **P3265-LVE side view outline** (`rc-q2-camera.png`). Schneider's weathershield is a flat, horizontal plate. A small tab stands on top of the body at the back, and a separate lower block sits under the body against the JB. His clear dome is plainly drawn. Plot's shield is wider and tilted up. It has no top tab, the lower block is merged into one tall body, and the dome is only a faint arc. Fix: match his outline, with a flat shield at his height, the tab, the lower block, and a visible dome.
- The slab with its break lines, the surge JB with Ditek (2), the camera, JB and conduit on one face, the vertical "To Ground (Max Resistance 25 Ohms)" and the wiring all match.

### cam-rc-o1: PASS
Cab roof JB with T8007 (4), CLF1EOC (3) and F9111 (2), the TU6005 loop to the swivel-mounted sensor (1), callouts in Carlito, the key 1 wrap at "Swivel / Mount", and the notes all match. The wiring matches box for box, including the BNC barrel, Male RJ-45, A1, Network and Cam ports, and the TU6001 -/+/L. Note only: Schneider's "Cab Roof" is Calibri Bold Italic. Plot ships no Carlito Bold Italic face, so the browser slants the bold face to fake the italic. It overlays within a pixel today; adding the real face would remove the risk.

### cam-rc-p5: FAIL (1)
1. **Camera** (`rc-p5-camera.png`). The P3827-PVE profile is drawn where Schneider has the N2-style side-view dome. Plot's is about two-thirds of his height with a different outline and no hemisphere, the same defect as P2. Fix as in P2.

### cam-rc-r1: FAIL (1)
1. **P4705-PLVE art** (`rc-r1-camera.png`). Schneider's view shows **two lens domes side by side** under a wide housing, about 0.8 in. across. Plot draws Axis's side view: one dome under a housing about 0.57 in. across, about 0.7 times his width. Schneider's view shows both domes, so one dome is a defect. Fix: draw the two-dome front view at his width and position.
- The loose Telecom Outlet above the ceiling, the cord through the fitting, no balloon on the camera, the callouts, the slab and the wiring all match.

## Columbia regions
Clouds and delta 4 are left off by ruling. Columbia's column rule between N1 and N2 belongs to N1's window. The app's sheet draws its own frame, so this is not counted.

### cam-col-n1: PASS
The hatched wall in a break-line section, the Data Outlet box, break lines, ¾" conduit, coupling, back box with its cable, black dome, "Wall", the vertical "To Network Switch (By Others)", the italic Mounting Details line and the wiring all match. The delta is dropped whole.

### cam-col-n2: PASS
The slab, the thick hatched finished ceiling, the back box, ¾" conduit with break lines to the separate JB (by others) holding the Data Outlet, and the black dome at his size all match.

### cam-col-n3: PASS
The slab, hatched ceiling, Cable Support, both JBs, the conduit elbow, 1" EMT through the stippled masonry wall, the side-view dome and Waterproof Sealant all match. In the wiring, the surge protector carries balloon 2 and GND/OUT/IN, "To Ground" rises from GND, the ground label is on three lines, and the 3' patch cable sits in the JB.

### cam-col-o1: PASS
The two-line title, wall, Elevator Ceiling, M/C (2) with T, To EMR and the black dome all match. In the wiring, A1 and M/C R with BNC sit in the dashed EMR box, the RG59/U label is on three lines, and M/C T with BNC sits in the dashed Elevator Cab box.

### cam-col-o2: FAIL (1)
1. **Delta 4 fragment left in** (`col-o2-delta.png`). The cloud is gone, but the left edge of the delta-4 triangle is still drawn at the bottom-right corner of the window, just above the sheet line. The `drop` box [328, 734, 348, 762] misses part of it. Fix: drop the whole delta, as N1 and N2 already do.
- The P3245-LVE, TP3103-E (2), T91E61 (3) and TQ1601 (4) art matches his outline, size and position. The pole, break line, dashed cable, base, keys and wiring all match.

## Count per region
| Region | Result | Defects |
|---|---|---|
| cam-rc-n1 (n1-*) | PASS | 0 |
| cam-rc-n2 | PASS | 0 |
| cam-rc-n3 | FAIL | 1 |
| cam-rc-p1 | FAIL | 2 |
| cam-rc-p2 | FAIL | 2 |
| cam-rc-p3 | FAIL | 1 |
| cam-rc-p4 | PASS | 0 |
| cam-rc-q1 | PASS | 0 |
| cam-rc-q2 | FAIL | 1 |
| cam-rc-o1 | PASS | 0 |
| cam-rc-p5 | FAIL | 1 |
| cam-rc-r1 | FAIL | 1 |
| cam-col-n1 | PASS | 0 |
| cam-col-n2 | PASS | 0 |
| cam-col-n3 | PASS | 0 |
| cam-col-o1 | PASS | 0 |
| cam-col-o2 | FAIL | 1 |
| **Total** | **9 PASS, 8 FAIL** | **10** |

## Fix once, fixes many
- Window rects in `scripts/typical-gen/scene-regions/rc.json` should follow Schneider's column rules. p96: N3 is 58 to 360 pt and P1 is 360 to 886.5 pt. The other RC rects differ from the rules only in blank space; I checked every text run.
- For the P3807 and P3827 (P1, P2, P3, P5), crisp art must keep Schneider's dome outline. Fitting the maker's housing into his box keeps the box but changes the outline, which the Fidelity rule does not allow.
