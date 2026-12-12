# Review 2: HALO 3C typical (Miscellaneous Type M1 Detail, rebuilt)

What I checked: render.png, plus my own re-render of M1 from the "HALO Test" job, cropped at 2.5x to 10x. I compared it with maker.png (IG p.31), halo.md, guide.txt, spec.json, and Schneider SE-011 p.95 (Camera Type N1 Detail, rendered at 400 dpi).

Type sizes match Schneider exactly. Body text is 0.07 in (5.04 pt; SE-011 uses 5.04 pt). Captions and the device name are 0.0833 in (6 pt; SE-011 uses 6 pt). The title is 0.1383 in (9.96 pt; SE-011 uses 9.96 pt).

The wiring diagram matches the N1 layout piece for piece: the dashed Junction Box, the Telecom Outlet with its jack, the plug, the A1 tick, the label box with the yy/zz legend, "To PoE Switch (By Others)", the "CAT6 Patch Cord" tick, and the plug at the device. The only change is the device, which is right.

Fixed since review 1:
- Both jacks print, named IN and OUT, and the patch cord lands on IN.
- The 8-screw block prints in the maker's order: GROUND, +5VDC OUT, INPUT (B), INPUT (A), RELAY (B), RELAY (A), RS-485 (B), RS-485 (A).
- In the hard lid view, "Finished Ceiling" now clears the framing bracket by about 3 pt.
- In the grid view, the outlet hangs from the slab instead of sitting on the tile.
- The notes are numbered 1 to 6.
- Note 2 splits the grid and hard lid steps and says "anchors".
- Note 3 says counterclockwise.
- Note 4 is reworded.
- The ceiling callout no longer repeats itself.
- "Mounting Plate" is used everywhere.
- The title reads "Detail".
- The key reads "HALO (IPVideo), IoT Smart Sensor 3C with Mounting Plate, HALO-V3.00C".
- The label reads VS-yy-zz.

## Findings

1. **Grid view, right-hand callouts: two leaders cross, and one runs through the tile.** The "3/4" Hole in Tile" leader runs from its label up and left to the tile edge at the hole. On the way it passes through the "Ceiling 8'-0" AFF" arrowhead, at about x = 1290 px, y = 838 px on render.png. It then runs inside the lay-in tile for about 0.7 in of the sheet. Fix it one of two ways:
   - Swap the order of the two labels, so the Hole label sits below the Ceiling label and their leaders don't cross.
   - Or bring the Hole leader in under the tile and point it up into the gap.

   No leader should cross another leader or run through a drawn part. Schneider p.95 has no crossing leaders. Source: brief ("no wire crosses a device box or a word"), SE-011 p.95.

2. **Wiring diagram, sensor box: the jacks are in the wrong order.** Plot draws IN on the left and OUT on the right. The maker's photo of the back of the unit shows OUT on the left and IN on the right, next to the terminal block. Draw OUT first, then IN, to match the unit. The patch cord still lands on IN. This is small, but the brief asks for the maker's order. Source: maker.png (IG p.31 photo), IG p.18.

3. **Grid view: the outlet box hangs higher than the spec says (minor, does not block).** The spec mounts the box 8 in above the ceiling (`heightIn: -8`). The sensor is drawn 5.8 in wide, which sets the scale. At that scale, the box bottom sits about 16 in above the tile, two-thirds of the way up the 24 in plenum. Draw it about 8 in up, or change the spec to match the drawing. Source: spec.json (TO/JB mount).

4. **Cable: STP or A1. Isaiah decides; this does not block.** The maker asks for shielded CAT6 (STP), grounded through the shield (IG p.8, guide.txt lines 236 and 987). Note 5 says so, and the drawing keeps A1 until EDC picks a code. That is right for now. If EDC pulls STP, Isaiah's rule gives it its own A code. Source: IG p.8, cable-codes.md ("Each cable variant ... has its own code").

5. **Spec and job disagree on the code (housekeeping, does not block).** spec.json says code "M8" and title "Miscellaneous Type M8 Detail", but the job renders "Miscellaneous Type M1 Detail". Make the saved spec match the job so the next rebuild doesn't rename it.

Checked and fine:
- **Cable:** one A1 home run with a label box and home words (cable-codes.md, "CAT6 is always A1").
- **Polarity and relays:** no conductors land, so neither is in play. The relay stays unwired, as note 4 says.
- **Facts:** 8'-0" AFF (IG p.21); 12 ft vape radius, vent and fan spacing (IG p.21); 1/8" to 3/4" ceiling and the 3/4" hole (IG p.26); PoE 802.3af Class 3, 11 W (DS p.2); 500 mA relay (IG p.32); the back box (DS p.3); the T10 screw and counterclockwise lock (IG p.26).
- **Sizes:** the sensor is drawn at its published 5.80 x 2.07 in.
- **Hard lid view:** the patch cord runs from the jack through the mud ring into the sensor, and no line crosses a word.
- **Words:** no typos, and the notes follow writing-rules.md. The sensor is not an operable part, so ADA reach does not apply.

VERDICT: FIX
