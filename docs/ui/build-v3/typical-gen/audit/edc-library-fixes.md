# EDC library typicals: fixes for the 35 audit defects

Fixes for `edc-library-audit.md` (2026-10-02). Crops of the fixed drawings are in `edc-library-fixes/`. Verkada sources are the ones the audit read, plus Verkada's accessories catalog (`docs.verkada.com/docs/accessories-overview.pdf`: XLARM side view p.13, pole mount p.15) and the help page "Configure Second-Generation Video Intercoms".

**Result: all 35 defects are fixed.** Every built-in typical passes the circuit checker, including four new checks that would have caught the worst ones.

## The worst five

1. **The PTZ now hangs from a real arm (S1, S2).** I traced the XLARM and the pole mount from Verkada's dimension drawings. The parts are joined the way Verkada joins them. The pole mount ends at the pole's face. The arm fixes to it (XLARM guide p.4). The pendant cap screws onto the arm's 1.5 in NPT hub (p.5), and the camera hangs from the cap. All of it is drawn at Verkada's sizes. On S2 the arm's plate sits on the stone wall's face, and the patch cord enters the back of the plate through the wall (XLARM guide p.3). Crops: `s1-ptz-on-arm.png`, `s2-ptz-on-arm.png`.
2. **The motion sensor's power moves to the 12V AUX output (A6, A9, B5).** L2 Red now lands on 12V+ (AUX) and Black on 12V− (AUX). The source is Verkada's help page "Wire a Door to a Verkada Access Controller", Powered REX: "You can utilize the 12V port for any unused reader or the AUX to power the REX device". The AUX output gives 100 mA on the AC12 (guide p.4), 250 mA on the AC42 (guide p.7) and 1 A on the AC62 (guide p.8). The DS160 draws 65 mA at most (Bosch guide p.8). So the one landing works on all three controllers, which an unused reader port does not (an AC42 or AC62 has one per door). Crop: `a6-notes.png`.
3. **B5's fire alarm release is now wired (A7's text is now correct).** B5 says how the fire alarm cuts lock power at the controller. On an AC42 or AC62, the fire alarm panel's relay (by others) goes to the controller's FAI, which cuts power to every wet lock (AC42 guide p.19, AC62 guide p.21). The AC12 has no fire alarm input, so its fire alarm relay's NC contact (by others) goes in series with L4 Red. The lock cable carries this as `fireRelease`, so the checker knows. A7's fire alarm line now reads: "Fail-secure lock stays locked from the entry side; free egress is kept. For a fail-safe lock, land L4 Red on NC, and wire the fire alarm relay (by others) to the controller's FAI (AC42, AC62) or in series with L4 Red (AC12)." Crop: `b5-fire-alarm-note.png`.
4. **No release wire leaves A9's intercom.** I removed E1. A call answered in Command or the Verkada app now unlocks the door through the controller, with the intercom's door mode set to "Paired to a Verkada door". The source is the help page "Configure Second-Generation Video Intercoms", Unlock: "If the intercom is paired to a Verkada Access Controller, configure these options in the Access controller settings". The RS-485 reader wiring stays as it was, and Verkada requires it for the TD63's keypad in this mode (same page, Door). The library row's cables are now L and A1. Crops: `a9-notes.png`, `a9-wiring.png`.
5. **N13's F1 now has every conductor.** Red runs from +V to DC+ and Black from −V to DC−. Each has its color word and an open terminal named as printed. The jacket carries an F1 tag oval. Crop: `n13-f1-conductors.png`.

## The other 30

| Typical | Defect | Fix |
|---|---|---|
| A6 | DS160 terminal order | EDC typicals use Bosch's own strip, `NO C NC NO C NC` (Fig. 8), through the new part `verkadaDs160()`. The Schneider copies B4 and G1 keep SE-011's order. Crop: `a6-ds160-bosch-order.png` |
| A6 | No shield or drain | Note: "Reader Cable Shield: Use shielded cable for L1. Join the reader's Silver drain lead to the shield, and land the shield on the controller's drain screw only (AC12 guide p.25, AC42 guide p.15)." |
| A7 | Fire alarm sentence | See the worst five, item 3 |
| A7 | Shield | Same note as A6 |
| A8 | No forced-open note | "No REX: Turn off door-forced-open alerts for this door in Command. Without a REX, every free exit opens the door contact with no REX first, and Verkada logs it as forced open." |
| A8 | Shield | Same note as A6 |
| B5 | Push button height | The button now has a 42" dimension on the exit side. The key list moves right so the dimension clears it. Crop: `b5-elevation-42in.png` |
| B5 | Splice colors cross | The splices now join like colors: L2 Green to D1 Green on the upper row, and L2 White to D1 White below it. The two jumpers no longer cross each other. Crop: `b5-splices-like-colors.png` |
| B5 | Key text breaks | The lock is "Magnetic Lock, fail-safe" in the key, the wiring box, the notes and the library row. "(by others)" never splits now (`wrap()` keeps it together everywhere) |
| B5 | DS160 order, shield | As A6 |
| A9 | Release from outside | See the worst five, item 4 |
| A9 | RJ45 plug floats | The intercom box now draws the jack under the plug, as SE-011 draws a camera's |
| A9 | Terminal text collides | The TD53 block uses the DS160's block style (`terminalBlocks`). Relay 1 is no longer wired, so its words are gone |
| A9 | Devices not under cables | Generator bug: in `planWiring`, every cable with no plug was pulled toward the intercom's plug. Now only a cord follows its plug. Strike and contact now sit under L4 and L3 |
| A9 | "AUX IN 1" wording | E1 is gone; the terminations line names only real landings |
| A9 | Wording | "someone answering the call in Command or the Verkada app and unlocking the door"; "Top of the intercom no higher than 48" above the floor" |
| N12 | Pole box missing, bubbles 5 and 6 tag nothing | A keyed pole box is drawn on the pole's back face with its bubble, and the cable runs down inside the pole to it. Every keyed part in the wiring carries its bubble (surge protector, converter, supply). Crop: `n12-pole.png` |
| N12 | Pole break | Columbia O2's break: a white knockout and two parallel zigzags, placed under the box |
| N12 | Ground label wraps | "To Pole Ground" / "(by others)" |
| N13 | F1 conductors | See the worst five, item 5 |
| N13 | "M/C" in the box | Gone for a spelled-out converter. "SFP" sits at the top plug and "PoE Out" at the bottom plug. Schneider's own "M/C" boxes are unchanged |
| N13 | Mains label wraps | "120VAC" / "(by others)" |
| N13 | N12's three | Fixed with N12 |
| Q3 | No mounting height | 9'-0" dimension from grade to the camera center (`heightDim` on the view). Crop: `q3-pole-height.png` |
| Q3 | Bubble on strap lines, stray line, mount art | The pole mount is Verkada's own side view (7.7 in tall, 3.1 in deep). Its bubble goes under the mount when the mount is too narrow for it. The "stray line" was the bullet's sun shield drawn underneath; the bullet is now mirrored, so the shield is on top |
| Q3 | N12's three | Fixed with N12. The ACC-CAM-CB-VSR-1 question is below |
| S1 | PTZ not on the arm | See the worst five, item 1 |
| S1 | Leftover lines | O2's arm underside (scene items 135, 139) and pendant canopy (427 to 445) are dropped with the parts they drew. The bubbles move onto their new parts |
| S1 | Surge bubble "2" names the cap | Dropped, since O2's own numbering slip named the pendant kit. **Isaiah to confirm** this departure from O2 |
| S1 | No PoE note | "The camera needs 802.3bt power: a 60 W PoE switch port or Verkada's ACC-POE-90W-NA injector. Any surge protector on its cable must be rated for 802.3bt." (CP63-E datasheet p.2, p.6) |
| S2 | Arm missing | See the worst five, item 1. P3's white raster masks (54, 55, 59) are dropped, since they hid the new art |
| S2 | Plate in the wall, cap out of scale | The plate ends at the wall face (x 1.8125 in). Cap and camera use one scale with the arm |
| S2 | No PoE note | Note 3, the same words as S1 |

## New checks in the circuit checker

Code: `src/document/circuit/check-rules.ts` and `check-promises.ts`. Tests: `test/circuit/circuit-rules.test.ts`. Each test builds the mistake as the audit found it, and every built-in typical passes all four checks.

- **No wires**: a discrete-wire cable (C, D, E, F, G, L and U codes) with no conductors. "No wires: F1 runs from the power supply with no conductors. Add each conductor the cable has, so you can land it." The generator also reports `undrawn`: any conductor a cable has but the drawing leaves off (N13's bold F1 line).
- **Overload**: devices on one supply port draw more than it gives. Ports carry `homeRatings` and parts carry `drawMa` (AD34 250 mA, DS160 65 mA). "Overload: the access control panel's reader port feeds the card reader (250 mA) and the motion sensor (65 mA), 315 mA in all. It gives 250 mA at most. Power one of them from another output."
- **Not wired**: the door operation promises a function that nothing does. It covers a fire alarm release with no relay, a lock power supply or `fireRelease`; a REX signal with no REX contact wired to the panel; and "break power to the lock" with no REX contact in the lock's power. "Not wired: the door operation says the maglock releases on a fire alarm, but nothing cuts its power when the alarm goes off. Wire a fire alarm relay into its power, or change the words."
- **Exposed release**: a relay on a part on the unsecured side, wired to the panel or a lock. "Exposed release: the intercom's relay 1 is on the unsecured side and wired to open the door. Anyone who takes the intercom off the wall can short its wires and get in. Move the release relay to the secure side."

## Left over

- N6 (the one-to-one Verkada copy of Columbia O2, outside this audit) still fills O2's separate boxes, so its pendant cap does not touch its arm either. Giving it `sceneStack` the way S1 has it is the fix; it was not in the audit's ten.
- The app walks (`scripts/verkada-doors-walk.mjs`, `scripts/intercom-door-walk.mjs`) were updated for the removed E1, but not run in this session.

## Questions for Isaiah

1. I recommend dropping S1's surge-protector bubble rather than adding a fifth key item, because O2's "2" was its own numbering slip.
2. I recommend leaving ACC-CAM-CB-VSR-1 off Q3's key until you say EDC buys it, since the datasheet only recommends it.
3. I recommend pairing A9's intercom to the door in Command and pulling no relay wire; if a spec demands a wired release, Verkada's ACC-IOX-RELAY security relay goes on the secure side.
