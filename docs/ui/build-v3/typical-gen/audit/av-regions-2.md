# Audit: AV / paging typicals, region by region (S6–S10)

Continued from [av-regions.md](av-regions.md). Global defects G1–G8 are in [av.md](av.md).

## s6-elevation: FAIL

1. **Two reference points in one view.** The horn is dimensioned 7'-10 3/4" to its bottom and the strobe 7'-0" to its center. Dimension both to center (G3b). Pair: `av/g3-dimension-text.png`.
2. G3a: both dimension lines run through their text, and the two texts stack against each other.
3. The key lists "Double-Gang Box (by others)" twice (items 3 and 4). Schneider lists a part once.
4. The manifest says "6 in clear between". As drawn, the horn bottom is 94.75 in and the strobe top is 86.4 in, so the gap is about 8.35 in. The claim is wrong, but the drawing is fine.
5. No Operation block (as S4.4). G5.

## s6-wiring: FAIL

1. G2: two home runs go straight into the RJ45s with no telecom outlets, box or patch cords.
2. **Wrong reference.** The cited reference, RCH page 16, is a QSC 70 V speaker schematic. It has nothing on PoE devices. The right model is SEC-O01 N1 / SEC-M01 M4.
3. The second cable (STB) has a label box but no legend. That is acceptable, since Schneider prints the legend once per diagram.

## s7-sections: FAIL

1. G2: CAT6 runs into the RE84 can. Schneider's PoE ceiling device (N1) shows a "Telecom Outlet" above the ceiling and a "CAT6 Patch Cord" to the device. Pair: `av/s7-cat6-into-can.png`.
2. S1 defects 1, 2, 4 repeat here: rails on the gypsum, callout 1 on the gypsum line, key item 4. G6.
3. The wiring box draws a cone with an RJ45 and has no 70 V. That is correct for Nyquist. The wiring has G2 as well.

## s8-wiring: FAIL

1. **P2 has no route in the elevation.** The call switch at 44 in has no cable or conduit drawn to the speaker or the ceiling. Only "CAT6 Cable to ceiling" is shown, for the speaker. Schneider draws conduit for every device. Pair: `av/s8-elevation.png`.
2. **Text collision.** In the elevation, "7'-1"" sits on the 44 in extension line. Also G3: the speaker is dimensioned to its bottom and the switch to its center.
3. **Wrong reference.** RCH page 16 is a 70 V schematic and has no CAN bus. The manifest admits Bogen has no Nyquist drawing. The speaker-side word "GND" is assumed: bogen.md says only "5V and ground".
4. P2 has no label box and no home label. Schneider labels every field cable.
5. Note 3: ADA 308 limits the operable part (the button), not "top of the plate". The result is conservative, but the rule is stated wrong.
6. The caption "Classroom Wall" is a room name. Schneider captions the mounting ("Recessed Wall Mounted - Interior").
7. G1 (two boxes in the key, none in the wiring), G2 (speaker CAT6), G4.

## s9-wiring: FAIL

1. **Terminal words.** Plot prints "70V In (Red)", "COM (Black)", "Out (Green)". Bogen's drawing prints **70V / RED**, **COM / BLACK**, **GREEN**. "In" and "Out" are made up. The AT35A has flying leads spliced in the box, but Plot draws screw-terminal circles. Pair: `av/s9-attenuator.png`.
2. **The out cable is not identified.** It reuses code P1 with no label box, and its COM conductor is spliced onto the incoming Black at a dot outside any enclosure (G1). Bogen's single COM node is at the attenuator. Give the out line its own code and label, and make the COM splice in the double-gang box.
3. **Key item with no callout.** Key item 3 ("Ceiling speakers on the attenuated line, Type S1") has no circle 3 in the elevation. Pair: `av/s9-key-3.png`.
4. **Height differs from the cited set.** Elyon's RCH volume controls (A2, A3, A6, A9) are at 48 in to center. Plot uses 44 in. Both are inside ADA reach, but this is an unapproved difference from the reference it names.
5. G3a, G4, G5.

## s10-wiring: FAIL

1. **FXS/FXO is a modular jack, not screw terminals.** Bogen draws a line cord from the MVP130BG's FXS/FXO RJ11 jack to the TPU's two **TEL** screws, in **blue and green**. Plot draws screw terminals "FXS/FXO T" and "FXS/FXO R", a field cable P4 with ticks, and Green/Red. Draw the jack and the cord the way Plot already draws the RJ45. Pair: `av/s10-wiring.png`.
2. **Power drawn as field cables.** The MVP's POWER is a barrel jack (Bogen: "POWER"). Plot draws a "24 VDC" terminal fed by cable code "DC". The TPU's line cord is drawn as a terminal "120 VAC Cord" with code "AC" (G8).
3. **GND left out.** The TPU's strip is printed "70 V ... COM GND" next to "DO NOT GROUND SPEAKER LINES!". Plot drops GND. Show it, bonded to equipment ground, with COM left floating.
4. **Text breaks and crowding.** "To Zone Speakers, 70 / V Line" splits the number from its unit. "To LAN (SIP Phone System)" runs into "To 24 VDC Plug-In Supply".
5. G2: the LAN home run has no outlet or patch cord. G1: no enclosure. The legend says xx/yy, but the head-end has no floor/device pattern; Schneider's panel cables use yy-board/zz-port.

## s10-backboard: FAIL

1. **Unapproved change of view.** Elyon's reference (RCH page 15) is a rack elevation. Plot draws a plywood backboard, and the manifest marks this "justified". Under the fidelity rule it needs Isaiah's sign-off. Pair: `av/s10-backboard.png`.
2. **Nothing connects on the board.** No cords, conduit, sleeve or cable path to the ceiling, and no dimensions. Schneider and Elyon both dimension equipment heights. The heights exist only in data.
3. The leader for key 3 ends on the board's bottom-right corner, not on the board face.

## Count per region

| Region | Defects (region + global) | Worst |
|---|---|---|
| s1-sections | 5 | rails bear on gypsum |
| s1-wiring | 3 | free-air splices between speakers |
| s1-transformer | 3 | 25 V / 70 V taps not drawable |
| s2-elevation | 5 | dimension 7'-1 1/4" vs Elyon 7'-6" |
| s3-elevations | 4 | dimension to bottom, wall not drawn |
| s3-wiring | 4 | tap by watts only (forbidden position #6) |
| s4-wiring | 5 | relay not drawn, no UTI1 in the system |
| s5-elevation | 3 | NFPA check on lens center only |
| s6-elevation | 5 | mixed dimension references |
| s6-wiring | 3 | no telecom outlet / patch cord |
| s7-sections | 3 | CAT6 into the can, no outlet |
| s8-wiring | 7 | P2 not routed, text collision |
| s9-wiring | 5 | COM splice in free air, invented lead words |
| s10-wiring | 5 | FXS/FXO drawn as screw terminals |
| s10-backboard | 3 | rack changed to backboard without sign-off |
| **Total** | **63** | |

Plus the S family letter (av.md): it collides with 550 Madison's Camera Type S1 and Elyon's "Speaker S7" at Rock Center. P1–P4 cable codes collide with Camera Types P1–P5.
