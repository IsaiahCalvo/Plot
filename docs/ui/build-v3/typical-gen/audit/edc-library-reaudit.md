# EDC library typicals: re-audit after the fix round

Auditor: independent (did not build or fix these). Date 2026-10-02. Branch `claude/gallant-brahmagupta-12ilw6` at `ecbc426` (`174f187` adds only refreshed S1 and S2 review renders). Crops are in `edc-library-reaudit/`.

**Result: 5 of 10 pass (A7, A8, N12, S1, S2). A6, A9, B5, N13 and Q3 fail, on 4 small defects in all.** 33 of the first audit's 35 defects are fully fixed. Two are only partly fixed: the N13 F1 label box and the Q3 stray line. The A6, A9 and B5 defect is new, brought in by the motion sensor fix. The fixer's "one leftover" (N6) is real, but it is not the only one. Four more library typicals outside the ten have the same broken arm.

| Typical | Result | Defects left |
|---|---|---|
| A6 Verkada strike + REX sensor | FAIL | 1 (AC12 12V landing) |
| A7 Verkada mortise lock with REX | PASS | 0 |
| A8 Verkada strike, no REX | PASS | 0 |
| B5 Verkada maglock + sensor + button | FAIL | 1 (AC12 12V landing) |
| A9 Verkada TD53 intercom door | FAIL | 1 (AC12 12V landing) |
| N12 pole dome, outdoor CAT6 | PASS | 0 |
| N13 pole dome, fiber | FAIL | 2 (F1 label box, text on box edges) |
| Q3 LPR bullet on a pole | FAIL | 1 (visor drawn as a stray line) |
| S1 PTZ on a pole | PASS | 0 |
| S2 PTZ on a wall arm | PASS | 0 |

The AC12 landing is one defect in a shared note, so it is counted once below. Total: **4 distinct defects**, plus the out-of-scope arm problem.

## How I checked

- Re-rendered the ten regions with `SCHNEIDER_DIR=references/schneider REVIEW_ONLY=… node --experimental-strip-types scripts/typical-gen/review.mjs`. The eight Plot-only regions came out byte-identical to the commit. **S1 and S2 did not:** the fixer committed stale review renders that still showed the floating cap and the missing arm. The current code draws them right. Those fresh renders are now committed as `174f187`.
- Rasterized every SVG at 3x with Playwright (`/opt/pw-browsers/chromium`) and read each region in tiles.
- Read Verkada's sources again in the session scratchpad: the AC12 guide pp.4, 5, 7, 19, 25; the AC42 guide pp.5, 7, 18, 19; the AC62 guide pp.6, 8, 21; the help pages "Wire a Door" (Powered REX) and "Configure Second-Generation Video Intercoms"; the CP63-E and CB63-TE datasheets; and the Bosch DS160 guide (Fig. 8, Fig. 9).
- Ran `npx vitest run test/verkada-doors.test.ts test/intercom-door.test.ts test/pole-ptz-lpr.test.ts test/circuit/`: 6 files, 195 tests pass. Read `check-rules.ts` and `check-promises.ts`.

## The defect shared by A6, A9 and B5: the AC12 has no "12V+ (AUX)" terminal

The notes say "L2 … Red 12V+ (AUX), Black 12V− (AUX)" for "AC12, AC42 or AC62".

- **AC42 and AC62: right.** The AUX block prints `12V+` and `12V-` above the AUX inputs (AC42 guide p.18). It gives 250 mA (AC42 p.7) and 2 × 1 A (AC62 p.8).
- **AC12: wrong.** Its AUX block is `NC COM NO REX2 AUX`, a dry relay and inputs, with no 12 V output. The AC12's 12 V DC output (100 mA, guide p.4) is the orange **12V "Out + −"** header at the top of the board (guide p.7). An installer who looks for "12V+ (AUX)" on an AC12 will not find it. Crop: `ac12-p7-12v-out.png`.
- **The AC12's output is dead on 802.3af PoE.** The power table (guide p.5) says "DC Power Out: No" on plain PoE. On an AC12 powered by plain PoE, the motion sensor gets no power, and the door's REX and B5's maglock release by motion stop working. Crop: `ac12-p5-dc-out.png`.
- **Fix:** write "Red to 12V+ and Black to 12V− in the AUX block (AC42, AC62), or to 12V Out + and − (AC12; needs PoE+, PoE++ or DC power)". Also fix the checker's port name for the AC12 (`AUX_OUT` in `door-verkada-parts.ts`). Crop of the note: `a6-aux-note.png`.
- The rest of the motion sensor fix is right. Verkada's Powered REX text says what the fixer quotes. The DS160 draws 65 mA (Bosch p.8), under the AC12's 100 mA. Verkada also allows a shared reader port "as long as the combined usage does not exceed 250mA", which the AD34 can use up, so moving off the port was correct.

## A6: FAIL (1)

Fixed and checked: the DS160 strip is in Bosch's order, `NO C NC NO C NC` (Fig. 8). The power strip `− + R D T T` matches Fig. 9. White lands on relay 1 NO and Green on C. With DIP 3 ON (fail safe), C to NO is open at rest and closes on motion, so REX1 sees a normally open contact. The shield note is present, and the page numbers it cites are right. Black on (−) and Red on (+) do not cross.

1. AC12 12V landing (above).

## A7: PASS

The fire alarm line now reads correctly. It covers a fail-secure lock and tells the installer how to make a fail-safe one release (FAI on the AC42 or AC62 per AC42 p.19 and AC62 p.21, or in series with L4 Red on the AC12). The door contact is drawn with the door open: Red to Brown is open then, so it is closed while the door is shut, which is what DPI expects. The lock's REX switch is normally open, on L2 White and Green through the hinge, with Red and Black spare. The shield note is present.

## A8: PASS

The "No REX" note on door-forced-open alerts is present and plainly worded. The shield note is present. The wiring has not changed and is correct.

## B5: FAIL (1)

Fixed and checked:
- **Fire alarm release.** The note now says how the release works: the AC42 or AC62 FAI cuts 12V/24V to every wet relay, "all wet locks will be effectively dry" (AC42 p.19, AC62 p.21). On the AC12, the fire alarm relay's NC contact goes in series with L4 Red. With the maglock fail-safe on NC, both drop the lock. The release is a note, not a drawn wire. That is fine, because both landings are at the controller, outside the door typical.
- **Push button height.** The button has its 42" dimension on the exit side.
- **Key text.** It reads "Magnetic Lock, fail-safe (by others)", and "(by others)" stays on one line.
- **Lock power path.** L4 Red (NC, wet +) → E1 Red → relay 2 NC → C → E1 Black → D1 Black → button NC pole → D1 Red → L4 Red → lock +. Either device drops the lock. With power off, the DS160 in fail safe opens C to NC, so a dead sensor also releases the door (Fig. 8). The two splice dots on L4 Red touch and read like one wire, but SE-011's B4 draws them the same way.
- **Splices.** They join like colors. The White and Green jumpers no longer cross each other. Five crossings remain, where the jumpers run over the E1 pair and the L2 White riser. That matches B4. Crop: `b5-splices.png`.

1. AC12 12V landing (above).

## A9: FAIL (1)

Fixed and checked:
- **No release wire leaves the intercom.** E1 is gone. "Paired to a Verkada door" is a real door mode, and the same help page says the RS-485 must be hard-wired to the paired controller. The TD53's RS-485 is data only, so shorting it does not open the door. The checker's "Exposed release" check finds nothing.
- **Devices sit under their cables.** The strike is under L4 and the contact under L3, with short breakouts.
- **Terminals.** The words `RS-485 B+` and `RS-485 A-` use the DS160's style. Green lands on B+ and White on A-, which matches the controller's A (White) and B (Green).
- **Plug and jack.** The A1 plug sits above the box, with the jack square drawn under it, as SE-011's N1 camera draws it. Crop: `a9-plug-and-jack.png`.
- **Wording.** The fixed wording reads well. The intercom center is at 43 1/2", which puts the top of the 9 in body at 48".

1. AC12 12V landing (above).

## N12: PASS

The NEMA 4X box is on the pole with bubble 6, the cable runs to it inside the pole, and the surge protector carries bubble 5. The break uses O2's two zigzags with a knockout. "To Pole Ground" / "(by others)" no longer splits. Crop: `n12-pole-box-break.png`.

Polish note, not counted: the pole mount's strap bolts run about 1/8 in past the pole's face, and the dashed cable runs through the break symbol. Columbia O2 does the same.

## N13: FAIL (2)

Fixed and checked: F1 has Red on +V to DC+ and Black on −V to DC−, with an F1 tag oval. "M/C" is gone. "SFP" and "PoE Out" sit at the plugs. "120VAC (by others)" no longer splits. N12's three fixes apply here too.

1. **F1 has no label box.** The first audit asked for "an F1 tag oval and a label box". Every other home run here (N1, A7) has its label box. F1 has only the oval. Add a label box, or record that a local cable inside the pole box needs none. Crop: `n13-f1-no-label-box.png`.
2. **The color words touch the box edges.** "Black" starts on the media converter's right edge and ends on the power supply's left edge. "Red" nearly touches both edges. Move each word clear of the box, about one text height, as the door typicals do.

## Q3: FAIL (1)

Fixed and checked: 9'-0" from grade to the camera center, inside Verkada's 8 to 10 ft. The pole mount is Verkada's 7.7 in side view, and bubble 2 sits clear of it. The pole box, break and ground label are fixed as on N12.

1. **The visor is a loose line.** The CB63-TE has a built-in visor (datasheet p.1), but it is drawn as one thin line floating about 1/8 in above the body, the length of the body. It still reads as the stray line the first audit flagged. Draw it as a closed shape fixed to the body's top, the way the vendor's side view shows it. Crop: `q3-sun-shield-line.png`.

## S1: PASS

The cap screws onto the XLARM's hub, and the camera hangs from the cap. Sizes agree: about 41 px per inch on the 7.7 in pole mount and on the 10.08 in camera. O2's leftover grey lines are gone. The key spacing matches O2's. The surge protector bubble is dropped (Isaiah still has to sign off). The 802.3bt note is right: the CP63-E needs 802.3bt Type 3 (datasheet p.2), and ACC-POE-90W-NA is listed on p.6. Crop: `s1-ptz-on-arm.png`.

## S2: PASS

The XLARM's plate sits on the stone wall's outer face. The patch cord goes through the wall into the plate. The cap is on the arm's hub, at the same scale as the camera. Note 3 carries the 802.3bt words. Crop: `s2-ptz-on-arm.png`.

## The circuit checker's new checks

All four checks run on every built-in typical, and each has a test that rebuilds the first build's mistake. Two limits matter:

- **"Not wired" for a fire alarm passes on a flag, not a wire.** `fireRelease` is a text field on the lock cable. Any cable that has it passes, whether or not a relay is drawn. That suits B5, whose release is at the controller, but the checker cannot prove it.
- **"Overload" is only as good as the port data.** The AC12's 12V output is modeled as "12V AUX output", 100 mA. The milliamp figure is right, but the port name is wrong (see above). Also, the check does not know that this output is off on 802.3af PoE.

## N6, and the leftover the fixer missed

The fixer's leftover is confirmed. **N6** (Verkada outdoor dome on a pole, an O2 swap) still has the pendant cap floating below and left of the arm's end. O2's grey diagonal under the arm is also still there. Crop: `n6-cap-floats.png`.

That is not the only one. Every other `swapDevices` copy of O2 or Rock Center P3 in `camera-library.ts` has the same S1 and S2 fault, because only S1 and S2 got `sceneStack`:

- **R3** (i-PRO multi-sensor on a pole, from O2): the cap floats and the grey diagonal is there. Key item 2 still reads "Axis, Pendant Kit, TP3103-E" under an i-PRO camera. Crop: `r3-cap-floats.png`.
- **N4** (Verkada dome on a wall arm, from P3): no arm. Bubble 3 points at the patch cord, and the camera hangs from the cord. The plate sits in the wall. Crop: `n4-no-arm.png`.
- **R2** (Verkada dual-sensor on a wall arm, from P3): the same as N4. Crop: `n5-r2-no-arm.png` (right).
- **N5** (Verkada dome on a corner mount, from P3): the corner mount is a box that floats off the wall. The arm and camera hang below it, joined to nothing, and the patch cord ends in mid-air. Crop: `n5-r2-no-arm.png` (left).

Fix: give each of these a `sceneStack`, as S1 and S2 have, and re-audit them. These five were not in the ten, so they do not count toward the result above.

## Count

| Typical | Defects |
|---|---|
| A6, A9, B5 | 1 shared (AC12 12V landing) |
| A7, A8 | 0 |
| N12 | 0 |
| N13 | 2 |
| Q3 | 1 |
| S1, S2 | 0 |
| **Total** | **4** (plus N4, N5, N6, R2, R3 outside the ten) |
