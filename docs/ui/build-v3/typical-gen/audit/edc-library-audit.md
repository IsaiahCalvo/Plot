# EDC library typicals audit: Verkada doors, intercom door, pole, PTZ and LPR

Auditor: independent (did not build these). Date 2026-10-02. Branch `claude/gallant-brahmagupta-12ilw6` at `198c0ad`.

**Result: all ten typicals fail.** The circuit checker passes on all of them, but it cannot see the defects below.

| Typical | Result | Defects |
|---|---|---|
| A6 Verkada strike + REX sensor | FAIL | 3 |
| A7 Verkada mortise lock with REX | FAIL | 2 |
| A8 Verkada strike, no REX | FAIL | 2 |
| B5 Verkada maglock + sensor + button | FAIL | 5 |
| A9 Verkada TD53 intercom door | FAIL | 6 |
| N12 pole dome, outdoor CAT6 | FAIL | 3 |
| N13 pole dome, fiber | FAIL | 4 |
| Q3 LPR bullet on a pole | FAIL | 3 |
| S1 PTZ on a pole (Columbia O2 swap) | FAIL | 4 |
| S2 PTZ on a wall arm (SE-011 P3 swap) | FAIL | 3 |

## The worst five

1. **S2 has no arm, and S1's PTZ is not attached to its arm.** On S2, bubble 3 ("Large Arm Mount") points at the patch cord, and the camera hangs from that cord. On S1 the pendant cap sits about 1 in below the arm's end, with nothing joining them. Verkada's XLARM guide (p.5) says the pendant cap screws into the arm's 1.5 in NPT thread. Crops: `s2-arm-missing.png`, `s1-ptz-floating.png`.
2. **REX sensor power lands on the reader's own + and −.** A6, A9 and B5 print "L2 … Red +, Black −" next to "L1 … Red +, Black −", for "AC12, AC42 or AC62". The AC42 and AC62 have one reader port per door (AC42 guide p.4; AC62 guide p.4), and the AD34 can draw the port's full 250 mA (AD34 datasheet p.2). An installer who follows the note puts the DS160 on the same port and goes over the limit. Verkada's help page says to use an unused reader port **or the 12V AUX out**. Crop: `a6-note-rex-power.png`.
3. **The fire alarm notes on B5 and A7 promise a release that nothing is wired to give.** B5: "In the event of fire alarm, fail-safe lock allows free ingress and egress." But the lock is wet on the Verkada relay, and the drawing has no fire alarm input. The AC12 has none. The AC42 and AC62 have a Fire Alarm Interface (FAI) that cuts wet lock power (AC42 guide p.19), but it is not shown. Crops: `b5-fire-alarm-note.png`, `a7-fire-note.png`.
4. **The A9 door release can be triggered from the street.** E1 runs from the TD53's Relay 1 on the unsecured side to the controller's AUX input, which is set to unlock the door. If someone takes the intercom off the wall and shorts the E1 pair, the door opens. Verkada sells a "security relay" accessory for this reason (TD53 datasheet p.2, separate accessories). The TD53 already unlocks the door over RS-485 or the network, so the hard-wired release is not needed. Crop: `a9-note-aux.png`.
5. **N13's F1 power cable has no conductors.** It is one bold line between the media converter and the power supply. It has no Red/Black, no +V, −V, DC+ or DC− terminals, and no tag oval. Isaiah's rule (typicals-decisions, 2026-10-02) says each cable draws every conductor its code has. Crop: `n13-f1-no-conductors.png`.

## Checker run

`npx vitest run test/verkada-doors.test.ts test/intercom-door.test.ts test/pole-ptz-lpr.test.ts test/circuit/builtin-circuits.test.ts`: 4 files, 153 tests pass. I re-rendered the ten regions with `REVIEW_ONLY=… scripts/typical-gen/review.mjs`. The PNGs came out byte-identical, so the review set is current. The only change was a `manifest.json` escape-format diff, which I reverted. I rendered every SVG again at 3x for this audit.

## Sources checked (fetched to the session scratchpad)

AC12 install guide V1.2 (30 pp), AC42 (24 pp) and AC62 (27 pp) guides, AD34 and TD53 datasheets, CD63-E, CB63-TE and CP63-E datasheets, ACC-MNT-POLE-1 and ACC-MNT-XLARM-1 guides, CP52-E guide, LPR guide, Bosch DS160/161 guide F01U252567-01, and the help pages "Wire a Door to a Verkada Access Controller", "Wire a Video Intercom" and "Configure Intercoms as Wireless Readers". The TD53 quick start guide still returns 403.

**Citations: every page the builders cite says what they claim.** That covers AC12 pp.3, 4, 7, 19, 20, 21, 23, 24, 25; AC42 pp.14 to 18; AC62 pp.16, 18, 19; AD34 p.2; TD53 pp.2, 4; CP63-E pp.2, 3, 6; CB63-TE pp.1 to 3; pole mount pp.2 to 5; XLARM pp.3 to 5; and LPR guide pp.2, 5, 9, 11, 12. One conflict is Verkada's own: the pole mount guide p.3 lists the XLARM as hole pattern 5, but the XLARM guide p.4 says pattern 1.

## A6: Verkada reader, electric strike, contact, REX motion sensor (FAIL, 3)

Correct as drawn: AD34 leads (Red +12V, Black GND, White RS485-A, Green RS485-B, AD34 p.2); L1 to `+ - A B` (AC12 p.20); L4 Red on NO, Black on COM, wet and fail secure (AC12 p.19); L3 to DPI and GND, closed while the door is shut (AC12 p.21); REX on relay 1 C and NO, read by REX1 as normally open; DIP 1, 3, 7 (Bosch §4.1 to 4.5). In fail-safe mode Bosch's NO is open at rest and closes on motion (Fig. 8), so the REX input sees a normally open contact. Cable codes L1, L2 (4 conductors), L3 and L4 (2 conductors) follow Isaiah's rules.

1. **REX power landing is ambiguous and overloads the port** (worst five, item 2). Where: Door Operation, "Verkada Controller Terminations". The note says "L2 … Red +, Black −". It should say "L2 Red to 12V AUX +, Black to 12V AUX − (or + and − of an unused reader port)". The AD34 can draw the full 250 mA of its own port. The AC42 and AC62 have no spare reader port at the door. On an AC12 powered by PoE++ in single-reader mode, Reader 2 has no power (AC12 p.5). Crop: `a6-note-rex-power.png`.
2. **DS160 relay terminals are in the wrong order.** Where: the motion detector box, right-hand strip. Bosch prints `NO C NC NO C NC` (Fig. 8). Plot prints `NC, C, NO, NC, C, NO`. White lands on Plot's third terminal, which is NC on the real strip. Plot copied this order from SE-011's art, but an EDC typical should follow the product. Crops: `a6-ds160-terminal-order.png` and `bosch-ds160-fig8.png`. The same order appears on A9 and B5.
3. **No shield or drain on the reader cable.** The AC12 guide (p.25) says "You must use shield wiring … particularly for the card reader", with the drain on the controller's drain screw. AC42 p.15 says the same. The AD34 has a Silver drain lead. The builder left it off as "not a circuit conductor", but the installer needs it. Add one line to the note: "L1 shielded; AD34 Silver drain to the shield, shield to the controller drain screw only."

## A7: Verkada reader, mortise lock with built-in REX, hinge (FAIL, 2)

Correct as drawn: L4 on NO and COM through the hinge; the REX switch NO and C on L2 White and Green through the hinge; L2 Red and Black cut short in the box (Isaiah's rule); the form C contact's NO closes when the door shuts, as DPI expects.

1. **The fire alarm sentence is wrong and badly worded.** Where: Door Operation. It reads: "A fail-safe lock moves L4 Red from NO to NC and allows free ingress and egress." A lock does not move a wire. Also, nothing removes lock power on a fire alarm unless the AC42 or AC62 FAI is wired, and the AC12 has no FAI. Suggested: "Fail-secure lock: free egress, no ingress. For a fail-safe lock, land L4 Red on NC and wire the fire alarm relay to the controller's FAI (AC42, AC62), or break lock power with it (AC12)." Crop: `a7-fire-note.png`.
2. **Shield and drain are missing** (same as A6, item 3).

## A8: Verkada reader, electric strike, contact, no REX (FAIL, 2)

Wiring and codes are correct.

1. **There is no note about door-forced-open events.** With no REX, every free exit makes the DPI open with no REX before it, and Verkada logs that as forced open. Add: "No REX: turn off door-forced-open alerts for this door in Command, or every exit shows as forced." EDC's K-12 "no REX" doors will flood the alert list without it.
2. **Shield and drain are missing** (same as A6, item 3).

## B5: Verkada maglock, REX sensor and push button (FAIL, 5)

Correct as drawn: L4 Red (panel NC) → E1 Red → sensor relay 2 NC → C → E1 Black → D1 → button NC pole → lock +, so either device drops the lock. That is Verkada's "wire the REX directly to the maglock" (AC12 p.23). The button's NO pole is on L2 Green and White, not on the sensor power. Relay rating is fine: Bosch rates each contact 1 A at 30 V, and the AC12 wet relay gives 700 mA at 12 V. The checker passes in all 32 switch states.

1. **The fire alarm release is not wired** (worst five, item 3). Wire the fire alarm to the AC42 or AC62 FAI, or add a fire alarm relay contact in series with L4 Red on an AC12, and say so in the note. A maglock door on sensor release must unlock on fire alarm (IBC 1010.2.14, NFPA 101 7.2.1.6.2). Builder question 7 raises this, but the drawing states the release as if it were done.
2. **The push button has no height.** Where: exit elevation, bubble 5. SE-011 B4 dimensions its button at 42". B5 has no dimension on the exit side. The manual release on a sensor-release door goes 40 to 48 in above the floor (IBC 1010.2.14). Add a 42" dimension. Crop: `b5-exit-elevation.png`.
3. **Splice colors cross for no reason.** Where: junction box, lower splice rows. L2 Green is spliced to D1 White, and L2 White to D1 Green, so the two jumpers cross each other and the E1 drops. Splicing like color to like color (Green to Green, White to White) removes two of the five crossings. Crop: `b5-splice-crossings.png`.
4. **The key text breaks badly.** Where: key, item 3. It wraps as "Electromagnetic Lock, fail-safe (by" / "others)". The device label says "Magnetic Lock" while the key says "Electromagnetic Lock". Use one name and keep "(by others)" on one line.
5. **DS160 terminal order and shield** (same as A6, items 2 and 3).

## A9: Verkada TD53 main-entrance intercom door (FAIL, 6)

Correct as drawn: TD53 terminal words (`NC COM NO`, `IN1 to IN3`, `GND`, `RS-485 B+`, `RS-485 A-`, datasheet p.4); PoE 802.3af, or at for the extended temperature range (p.2); a 9.0 in tall body with the top at 48 in, so its center is at 43 1/2"; a wired RS-485 reader to the controller is supported ("Configure Intercoms as Wireless Readers", FAQ); AUX input normally open by default (AC12 p.24, AC42 p.18); A1 for CAT6; E1 for a dry pair.

1. **The door release can be triggered from outside** (worst five, item 4). Remove E1 and use the TD53's own unlock over RS-485 or the network. If a wired release is required, put Verkada's security relay on the secure side. Crop: `a9-note-aux.png`.
2. **The RJ45 plug floats above the intercom box.** Where: wiring, video intercom. The A1 plug stops about 1/8 in above the box top, and there is no jack drawn on the box, so it is not plugged in. Crop: `a9-intercom-box.png`.
3. **Terminal text collides with the circles.** Where: the intercom box. "COM", "NO", "RS-485 B+" and "RS-485 A-" are set larger than every other device's terminal words and run into their circles. Use the DS160's size and position. The relay pins should read "Relay 1 COM" and "Relay 1 NO", since the TD53 has two relays. Crop: `a9-intercom-box.png`.
4. **Devices are not under their cables.** Where: wiring, right half. The strike sits about 1.5 in right of L4, and the door contact about 2 in right of L3. Their breakouts are long, shallow diagonals that run within a hair of each other, and the REX Green and White land under the L4 tag. Move the strike and contact columns under L4 and L3, as on A6 and SE-011. Crop: `a9-long-fanouts.png`.
5. **"AUX IN 1" is wrong for the AC12, and the AUX input is not on the door port.** Where: the note "Verkada Controller Terminations (AC12, AC42 or AC62 door port): … E1 Red AUX IN 1". The AC12's terminal is "AUX", in the AUX block (AC12 p.7). Write "E1 Red to AUX input 1 (AC12: AUX), Black to its GND", outside the door-port list.
6. **Wording.** "a door release from the receiver during a call" uses Verkada's internal word. Write "when someone answering the call in Command or the Verkada app unlocks the door". "48 in AFF max" mixes units with the drawing's inch marks and uses jargon; write "Top of the intercom no higher than 48" above the floor".

## N12: Verkada outdoor dome on a pole, outdoor CAT6 (FAIL, 3)

Correct as drawn: home run A7 (Isaiah's rule, cable-codes row A7); CD63-E 802.3at with IR (datasheet p.2), within the Ditek DTK-MRJPOE's 802.3af/at rating; ACC-MNT-ARM-1 and the pendant cap are listed CD63-E accessories; ground wire 14 AWG, 25 ohms, as Columbia O2.

1. **The pole box, surge protector and ground are missing from the elevation, and key items 5 and 6 tag nothing.** Neither the pole view nor the wiring carries bubble 5 or 6. Draw the NEMA 4X box on the pole, with bubble 6, and put bubble 5 on the surge protector in the wiring. Crop: `n12-pole-no-box.png`.
2. **The pole break symbol is broken.** Where: pole, behind the pole mount. Only a small step is drawn, the right-hand pole line has a gap, and the break falls behind the mount straps. Columbia O2 draws two parallel zigzags below the mount. Copy O2's break and position. The same fault is on N13 and Q3.
3. **The ground label wraps badly.** It reads "To Pole Ground (by" / "others)". Keep "(by others)" together, as Columbia keeps "To Ground". The same fault is on N13 and Q3.

## N13: Verkada outdoor dome on a pole, fiber (FAIL, 4)

1. **F1 has no conductors** (worst five, item 5). Draw Red on +V to DC+ and Black on −V to DC−, with the terminal names, an F1 tag oval and a label box. Crop: `n13-f1-no-conductors.png`.
2. **"M/C" in the media converter box** repeats the box's own label as an abbreviation. Drop "M/C". Label the ports "SFP" and "PoE Out" at the plugs, not in the middle of the box.
3. **The mains label wraps** as "120VAC (by" / "others)". Keep "(by others)" together.
4. **Items 1 to 3 of N12 apply here too**: the pole box is not drawn on the elevation, the break is broken, and the ground label wraps.

## Q3: Verkada CB63-TE license plate camera on a pole (FAIL, 3)

Correct as drawn: CB63-TE at 802.3at (p.2) on the Ditek; hole pattern 2 for the CB series (pole mount p.3). The LPR notes match the LPR guide (p.9: 115 ft, upright, 30°, 45° in lots, 15° on highways, not east or west; p.2 and p.5: analytics off, context camera) and the help page (8 to 10 ft).

1. **No mounting height.** The builder's doc says the camera is at 9'-0", but the elevation has no dimension, and the pole is not to scale. Add a 9'-0" dimension from grade to the camera center, as door typicals show 42". Crop: `q3-no-height.png`.
2. **Bubble 2 sits on the mount's strap lines with no white knockout behind it.** The mount is drawn about 2.5 in tall next to a 12 in camera, but the real mount is several inches taller. There is also a stray line under the camera. Clean the art and the bubble.
3. **N12 items 1 to 3 apply here too.** Bubbles 3 and 4 tag nothing, the break is broken, and the ground label wraps. The CB63-TE datasheet also recommends the ACC-CAM-CB-VSR-1 accessory for the TE model (p.6). Ask Isaiah whether it belongs in the key.

## S1: Verkada PTZ on a pole, Columbia O2 with the devices swapped (FAIL, 4)

The layout, words, box, surge protector and ground match O2 page 68. The only allowed difference is the device swap.

1. **The PTZ is not attached to the arm** (worst five, item 1). Pendant cap and camera sit below and left of the arm's threaded end with a gap. Screw the cap onto the arm's end, as XLARM p.5 says. Crop: `s1-ptz-floating.png`.
2. **The art has leftover lines.** Where: elevation, around bubbles 2 and 3. There is a light grey diagonal under the arm, a grey canopy outline either side of the cap, and small rectangles behind bubbles 1 and 2. Remove them. Crop: `s1-ptz-floating.png`.
3. **Bubble 2 on the surge protector now points at the pendant cap.** Where: wiring, surge protector. O2 had the same numbering slip. On S1, key item 2 is "Pendant Cap", so the bubble names the wrong part. Give the surge protector its own key item (Ditek, as N12), or drop the bubble. This needs Isaiah's sign-off, because it departs from O2. Crop: `s1-surge-bubble-2.png`.
4. **No PoE note.** The CP63-E needs 802.3bt Type 3, 48 W with IR and 51 W extended (datasheet p.2). A normal PoE+ port will not run it. The Ditek DTK-MRJPOE on the sibling typicals is rated af/at only, so the surge protector here must be a bt-rated part. Add a line: "Camera needs 802.3bt (60 W port or Verkada ACC-POE-90W-NA injector); surge protector rated for 802.3bt." Builder question 6 asks this, but the drawing is silent.

## S2: Verkada PTZ on a wall arm, SE-011 P3 with the devices swapped (FAIL, 3)

The wiring column matches P3 exactly.

1. **The large arm is missing** (worst five, item 1). Bubble 3 points at the patch cord, and the camera hangs from it. In P3, the wall mount kit is a solid arm on the stone wall's outer face. Draw the XLARM there, with the cap on its end. Crop: `s2-arm-missing.png`.
2. **The wall plate overlaps the wall, and the cap is out of scale.** The plate is drawn into the wall's left face, not on it. The pendant cap is about twice the camera's width, but Verkada gives Ø 10.08 in for the camera and 2.75 in of height for the cap. Crop: `s2-arm-missing.png`.
3. **No PoE note** (same as S1, item 4).

## Not defects, recorded for Isaiah

- Verkada recommends an external supply for maglocks (help page, "Wire a door"). B5 runs the maglock wet on the controller, which follows Isaiah's 2026-10-01 rule. It is fine up to 700 mA at 12 V on the AC12 and 1 A on the AC62.
- Verkada's own wet maglock drawing (AC12 p.23) puts Red on COM and Black on NO, which contradicts its p.19 text. Plot follows p.19, which is right.
- A6 and A9 keep REX as a signal only, against Verkada's "wire the REX in parallel with the door strike" (AC12 p.22). With mechanical free egress that is safe, and builder question 8 already asks it.
- The surge protectors in N12, N13, Q3 and S1 have OUT toward the building and IN toward the camera, as Columbia O2. Ditek treats IN as the exposed side, so this protects the building network from a hit on the pole. Ask Isaiah whether EDC also wants protection at the building end (builder question 7).
- The TD53's RS-485 has no reference conductor. L1 Red and Black are spare, so Black could carry it. Verkada is silent on this; I leave it to Isaiah.

## Count

| Typical | Defects |
|---|---|
| A6 | 3 |
| A7 | 2 |
| A8 | 2 |
| B5 | 5 |
| A9 | 6 |
| N12 | 3 |
| N13 | 4 |
| Q3 | 3 |
| S1 | 4 |
| S2 | 3 |
| **Total** | **35** |
