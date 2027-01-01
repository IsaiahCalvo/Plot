# Re-audit 6: door typicals

Independent auditor. I did not build or fix these typicals and did not write the earlier audits. I checked `doors-fixes-5.md` against the page, not on its word.

## Method
- Plot output was rendered fresh from `e47e8ff` with a scratch copy of `scripts/typical-gen/review.mjs`. Only the output folder (scratch) and the dpi (400) were changed. The run used `SCHNEIDER_DIR` and `REVIEW_ONLY`, in five batches of 4 to 7 regions, for all 26 door regions. Nothing in the repo was changed apart from this report and its crops.
- The Schneider side is PyMuPDF at 400 dpi of the same rects (SE-011 pages 81, 83, 87; Galaxy 127 and 129; Madison 76).
- Each region was compared six ways:
  1. A red/blue overlay, with residual maps at 1.1 pt (every region) and 0.6 pt (the elevations and the busiest wiring).
  2. A perpendicular match of every horizontal and vertical segment (tolerance 0.95 pt).
  3. A line-extent check: the parts of each line that the other drawing does not cover.
  4. An any-angle segment match (endpoints and midpoint).
  5. A circle-center match for bubbles, terminals, dots and conduit markers.
  6. A glyph-origin text diff, and a wiring read of every conductor, splice and terminal.
- Tolerance is the same as earlier rounds: line work over 1.0 pt, text over 1.3 pt.
- Not counted:
  - Open-circle terminals, the one-line Entry/Exit captions, and the fonts.
  - Revision deltas (D2's two triangle "2"s), the hidden `JB` text, and the sheet border lines.
  - The long ArialMT note line that ends early (B3 egress, 1.33).
  - Line ends and levers hidden under a white-filled bubble or maglock (A1, B3 and B4 levers).
  - Open rulings: B4 Green/White (also on D5's button), the A1-OSDP door size, and G1 L4's wording.
  - The G1 L4 home run, which is approved.
- Crop pairs are in `audit/doors-reaudit-6/`: Schneider on the left, Plot in the middle, and the overlay on the right (red = Schneider only, blue = Plot only).

## Fix round 5: checked on the page
All 6 defects from `doors-reaudit-5.md` are fixed.
- **Mirrored resistors** (`b3-resistor.png`, `d2-resistor.png`). The any-angle match finds no zigzag vertex off by more than 1.0 pt in either 6644-1 assembly on B3, or on D2. Both teeth now start on Galaxy's side.
- **G1 42" extension line** (`g1-42in-extension.png`). The line starts on bubble 2's edge. No gap shows.
- **D2 exit conduit bend** (`d2-conduit-bend.png`). The bend is a quarter arc, and it overlays Galaxy's. The run is 872.77, then the arc, then y 158.32 (Galaxy 873.0 and 158.62; 0.3 pt).
- **A1 exit bubble 1** (`a1-exit-bubble-1.png`). The center is (220.50, 90.23) against SE-011's (220.49, 90.22). The conduit is at 220.5. A1 42x96 matches too.
- **G1 pull bar** (`g1-exit-pull-bar.png`). The bar is one closed outline with its cap, and it runs up under bubble 3. The glass line at 94.5 breaks around the bar from 228.37 to 229.64, as SE-011 does. The entry view's rail and trim also overlay.
- **B3 "1/2" Conduit" leader** (`b3-conduit-leader.png`). The stub runs from 640.12 to 648.0, the same as Galaxy's.

### The G5 side effect
`doors-fixes-5.md` says G5's glass top rail moved as a side effect. I checked it with a prim diff of `53bfb49` (before round 5) against `e47e8ff` for G5, D5, T1, B4 and A1-OSDP.
- G5: only its four glass-rail segments changed. They dropped from y 74.69 to 75.71 pt, which is **1.03 pt, not 0.9**. The 0.9 pt is G1's figure. G5 is drawn at a different scale (0.857 pt per inch), so the same move from 4.8 in to 6 in under the leaf top comes to 1.03 pt there. The note's words ("the same 6 in mark") are right, and only its number is off.
- On the page (`g5-glass-rail-plot.png`) the rail is clear of bubble 1, the meeting stile and the lites. G5 has no Schneider page, so there is nothing to match it against. Not a defect.
- D5, T1 and B4: no prim changed.
- A1-OSDP: only the contact bubble, its conduit and the marker leader changed, as the note says.

## A1 (SE-011 page 81)
All 11 A1 regions **PASS**: a1-elevations, a1-elevations-42x96, a1-key-list, a1-home-runs-label-boxes, a1-card-reader, a1w-card-reader, a1-door-contact, a1-lock-rex, a1-hinge, a1-whole and a1-osdp-whole.
- a1w-card-reader is a device swap. HID's colors are right: Red to +VDC, Black to ground, White to Data 1, Green to Data 0, Orange to the green LED, and Brown to the red LED.
- Watch items. Each is under tolerance:
  - The entry conduit from the box to bubble 2 is at x 106.59, and SE-011's is at 105.75 (+0.84 pt). The 42" dimension line has the same offset (+0.84).
  - The hinge legs under the splice dots: SE-011 draws them slightly off true vertical, so the extent check flags them. They overlay on the page.

Electrical check: correct.
- Lock power on L4 runs through the box and the hinge to the lock.
- REX: L2 White and Green go through the hinge to the lock's White and Black, which is the NO pair. Red/Black are spare.
- The contact is on L3, and the reader on L1.
- A1-OSDP: White to A, Green to B, Red to +12 VDC, Black to GND. The rest is as A1.

## B4 (SE-011 page 83)
b4-elevations and b4-push-maglock: **PASS**.

### b4-motion and b4-whole: 1 defect each (the same one)
1. **The DS160 strip draws a wire stub to every terminal** (`b4-ds160-stubs.png`).
   - Where: the Request-to-Exit Motion Detector, the two printed terminal blocks, between the device box top (y 684) and the strips.
   - SE-011: a line crosses that gap only where a conductor lands: Power − and +, and the four relay terminals that are used. The unused terminals (R, D, the tamper and the spare relay terminals) have nothing above them.
   - Plot: a short vertical line runs from the box top down to each of the 12 terminals, used or not. So the unused terminals look wired.
   - Cause: `drawDevice()` in `wiring-devices.ts` adds a `pinStub` for every terminal of a `terminalBlocks` part.
   - Fix: on a printed terminal strip, draw the stub only on terminals that a conductor lands on.
   - Note: earlier rounds did not raise this. They may have taken it as part of the open-circle terminal ruling. That ruling covers the circle, not a line to an unused terminal, so I count it. If Isaiah reads the ruling as covering it, drop it.

- Watch items. Each is at or under the limit, and none has changed since round 5:
  - The L2 device tag is +1.31 pt, and the title ends at −1.31 pt.
  - The rotated "Cable Label" text is about 0.5 pt off.
  - The cage mesh lines are within about 0.7 pt.

Electrical check: correct.
- L4 Red is broken between its two dots.
- Supply → upper dot → E1 Red → motion relay NC → E1 Black → button NC (D1) → lower dot → maglock. So both the motion sensor and the button break maglock power.
- The button's NO pole goes to L2 (the Green/White swap is an open ruling).
- How I checked it: every B4 segment and every wire word overlays SE-011 within tolerance, so the topology is SE-011's. I then read the chain on the page.

## G1 (SE-011 page 87)
g1-elevations: **PASS**. Both round-5 defects are fixed (see above).

### g1-wiring and g1-whole: 1 defect each
1. **The same DS160 stubs** (`g1-ds160-stubs.png`).
   - Where: the REX motion detector's two strips, between the box top (y 684) and the strips.
   - SE-011: a line crosses the gap only at the four landed conductors (Black and Red on the power terminals, and Green and White on relay 1).
   - Plot: a stub runs to all 12 terminals.
   - Fix: the same one fix as B4.

- Watch items. Each is under tolerance:
  - The door contact and strike boxes are 0.54 pt left of SE-011's.
  - The exit-view head bubbles 4, 1 and 3 are within about 0.5 pt.

Electrical check: correct.
- The strike is on L4, from the approved home run.
- Motion: L2 Black/Red go to 12-30 V −/+, and Green/White go to relay 1 COMMON/NO, which sends REX.
- The contact is on L3, and the reader on L1.

## B3 (Galaxy page 127)
b3-elevations and b3-whole: **PASS**.
- The leader and both resistor assemblies are fixed.
- The meeting stile looks darker in Galaxy only because Galaxy strokes that edge twice (two rects share it). The line weight is the same.
- Watch: the splice dots inside each 6644-1 assembly are still smaller than Galaxy's (r 0.56 plus a thin stroke, against about 0.9). The difference is visible at 400 dpi but under tolerance.

Electrical check: correct.
- The two contacts are in series through the resistor assembly: Black 1 to contact 1 Red, contact 1 Brown to contact 2 Red, and Black 2 to contact 2 Brown.
- Each 1K is in the place Galaxy draws it.
- L2 goes to both REX switches. L4 goes through the hinge to the trim.
- The reader is wired Wiegand, per Galaxy.

## D2 (Galaxy page 129)
d2-whole and d2-wiring: **PASS**.
- The bend and the resistors are fixed.
- Watch: the exit-view conduit markers at the head are at y 80.10, against 81.0 (0.93 pt). This is just under tolerance and has not changed since round 5.

Electrical check: correct.
- There is no box, as Galaxy draws it.
- D1 Red/Black go to the operator's Open Input.
- The button (by others) is on L2.
- The contact goes through the 6644-1 assembly on L3. Its White is spare. The roll-up door has no lock to break.

## T1 (550 Madison page 76; EDC preset)
t1-turnstile-io and t1-whole: **PASS**.
- T1 is an EDC preset in Plot's junction-box layout, so it is not one-to-one with Madison's Gunnebo card by design. I compared words, cables and wiring instead.
- IN-VALID Black goes to Ground, IN-VALID Red to Enter, OUT-VALID Red to Exit, FACP Red to FACP, and D1 Black to General Alarm.
- The other returns (OUT-VALID Black, FACP Black and D1 Red) are spliced onto IN-VALID Black. That is the same as Madison's fan to Ground.

## D5, G5 (EDC presets)
- **d5-whole: PASS.**
  - L4 Red is broken between its two dots. Supply Red → D1 Red → the button's NC pole → D1 Black → the strike. So the button breaks the strike's power.
  - The NO pole (White/White) goes through D1 White/Green to L2, which sends REX.
  - The reader is OSDP (A, B, +12 VDC, GND), and the contact is on L3.
- **g5-whole: PASS.**
  - The operator's Open Input/Common is on D1.
  - The glass-break detector (V+, V−, NC, C) is on L2.
  - The contact is on L3, and the reader on L1.
  - Every cable passes through the junction box. There is no lock and no button.
  - The moved glass rail is covered above.

## Counts

| Region | Result |
|---|---|
| a1-elevations, a1-elevations-42x96, a1-key-list, a1-home-runs-label-boxes | PASS |
| a1-card-reader, a1w-card-reader, a1-door-contact, a1-lock-rex, a1-hinge, a1-whole | PASS |
| a1-osdp-whole | PASS |
| b4-elevations, b4-push-maglock | PASS |
| b4-motion, b4-whole | 1 each (DS160 stubs) |
| g1-elevations | PASS |
| g1-wiring, g1-whole | 1 each (DS160 stubs) |
| b3-elevations, b3-whole, d2-whole, d2-wiring | PASS |
| t1-turnstile-io, t1-whole, d5-whole, g5-whole | PASS |

**22 of 26 regions pass.** There is **1 distinct defect**, in 4 regions: the REX motion detector's terminal strips draw a wire stub to every terminal, including the unused ones (B4 and G1). Earlier rounds did not count it, and none of round 5's fixes caused it. Every wire is electrically correct.

## Worst three
1. **The DS160 stubs to unused terminals** (B4 and G1). They are plainly visible, and they make R, D, tamper and the spare relay terminals look wired. It is one fix in `drawDevice()`. If Isaiah reads the terminal ruling as covering it, there are no defects left.
2. **D2's exit conduit markers**, 0.93 pt high. This is a watch item under tolerance, and it is the closest to the limit.
3. **A1's entry conduit and 42" dimension line**, 0.84 pt right of SE-011's. It is under tolerance, and B4's L2 tag (1.31 against a 1.3 text limit) is about as close.
