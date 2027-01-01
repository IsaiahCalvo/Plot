# Re-audit 4: door typicals

Independent auditor. I did not build or fix these typicals and did not write the earlier audits. I checked `doors-fixes-3.md` against the page, not on its word.

## Method
- Plot output rendered fresh from the code at `42bb6c8`, with a scratch copy of `scripts/typical-gen/review.mjs` that changed only the output folder (scratch) and the dpi (400). The Schneider side is a PyMuPDF render of the same rects at 400 dpi (SE-011 pages 81, 83, 87; Galaxy 127, 129; Madison 76). Nothing in the repo was changed apart from this report and its crops.
- Each region was compared five ways:
  1. Side by side, and as a red/blue overlay.
  2. A residual map at 0.9 pt and at 1.1 pt (ink in one drawing that is farther than that from any ink in the other).
  3. **New this round:** a segment match. Every straight horizontal or vertical segment in the PDF's vector data (`get_drawings`) was matched to Plot's nearest parallel SVG segment, and anything more than 0.95 pt away was listed.
  4. A glyph-origin text diff: the PDF `rawdict` first-glyph origin and last-glyph edge, against the SVG's `getStartPositionOfChar` and `getEndPositionOfChar`.
  5. A wiring read of every conductor, splice and terminal.
- Tolerance is the same as the earlier audits: line work over 1.0 pt, text over 1.3 pt.
- Not counted:
  - Open-circle terminals, the one-line Entry/Exit captions, and the fonts.
  - Revision deltas (D2's triangle "2"), and the hidden `JB` text.
  - The sheet's right and bottom border lines.
  - The long ArialMT note lines that end early (from Schneider's PDF export).
  - The open rulings: B4 Green/White, A1-OSDP door size, and G1's L4 wording.
  - The G1 L4 home run itself, which is approved.
- Crop pairs are in `audit/doors-reaudit-4/`: Schneider on the left, Plot in the middle, overlay on the right (red = Schneider only, blue = Plot only).
- The segment match is finer than the 1.1 pt residual the earlier rounds used. That is why it finds three old offsets of 1.10 to 1.12 pt that were missed before. None of them comes from the fix round: the A1 and D2 output is unchanged since `befb231`, and so is G1's head box.

## Fix round 3: checked on the page
All 8 defects from `doors-reaudit-3.md` are fixed.
- **B3 contact White stubs:** both now stop at y 657.0, against Galaxy's 657.07. No T, no false junction.
- **B3 top L4 tag:** within tolerance. The L4 column is at Galaxy's x.
- **B4 entry mesh:** bars at 582.41, 588.35, 594.38, 600.41 and 606.35, against SE-011's 582.41, 588.35, 594.47, 600.41 and 606.35. The exit view is within 0.2 pt (`b4-entry-mesh-check.png`).
- **B4 L2 home words:** within tolerance.
- **G1 pull bar:** 147.35 to 148.48, against 147.37 to 148.49, with a white fill.
- **G1 L2 tags:** within tolerance.
- **D5 box exits:** every run leaves the box's right edge, and no run crosses another. Only the conduit callout leaders cross runs, as they do on SE-011.
- **G5 box exits:** the glass-break run is above, and the runs no longer cross.

**G1 L4 home run, against the ruling:**
- Label box, `LU-D-xx-yy`, "To Lock Power / Supply", and the L4 tags at the box top and at the breakout are all as the ruling says.
- Red/Black fan to the strike's two terminals, with dots.
- The strike now has a power source. Approved.

## A1 (SE-011 page 81)
These regions all PASS: a1-elevations, a1-elevations-42x96, a1-key-list, a1-home-runs-label-boxes, a1-card-reader, a1w-card-reader (device swap; HID wiring correct), a1-door-contact and a1-lock-rex.

### a1-hinge: 1 defect. a1-whole: 1 defect (the same one)
1. **L4 breakout to the hinge is 1.1 pt right** (`a1-hinge-breakout.png`).
   - Where: the junction box, between the L4 fan (y 445.5) and the start of the slant to the hinge (y 540).
   - SE-011: the fan's peak is at x 248.85, and the Red and Black legs run down at 245.48 and 252.22.
   - Plot: the peak is on the cable at 249.96, and the legs run at 246.58 and 253.34. That is **+1.10 and +1.12 pt**.
   - The slants end on SE-011's hinge pins (252.21 and 258.96), so Plot's slant is shallower than SE-011's.
   - Plot's L4 cable is also 0.77 pt right (249.96 against 249.19). That is under tolerance, but it is the cause.
   - Fix: put L4's column at 249.19 and the fan peak 0.34 pt left of it (248.85), so the legs land at 245.48 and 252.22.

Electrical check: correct.
- Lock power on L4 goes through the box and the hinge.
- REX goes through the lock's NO contact on L2 White/Green, with Red/Black spare.
- The contact is on L3, and the reader is on L1.

## B4 (SE-011 page 83)
b4-elevations, b4-motion, b4-push-maglock and b4-whole: all **PASS**.
- Watch items, at or under tolerance: the L2 device tag is +1.30 pt, exactly at the 1.3 text limit, and the entry 42" is −1.27 pt. The whole wiring column sits 0.54 pt left of SE-011.
- Electrical check: correct. L4 Red is broken between its two dots, so the button's NC pole breaks maglock power. E1 is fed from the upper dot, and the NO pole is spliced onto L2 (open ruling).

## G1 (SE-011 page 87)

### g1-elevations: 1 defect
1. **Head junction boxes 1.1 pt right, in both views** (`g1-head-boxes.png`, `g1-head-box-entry.png`).
   - SE-011: the dashed entry box spans x 130.5 to 139.5, and the exit box 211.5 to 220.5.
   - Plot: 131.6 to 140.6 and 212.6 to 221.6, that is **+1.10 pt**.
   - Bubble 5 (+1.07), the conduit stubs from the boxes, and the home-run start (256.48 against 255.37) move with them.
   - The door, the frame and the 42" are on SE-011's lines. Only the box group is off.
   - A1 and B4 place the same boxes correctly.
   - Fix: move G1's head-box group 1.1 pt left.

### g1-wiring: 1 defect
1. **REX-D label box 1.12 pt short at the bottom** (`g1-rex-label-box.png`).
   - SE-011: the L2 label box runs from y 314.99 to 356.62. It is 41.6 pt tall, longer than the LU and DC boxes because "REX-D-xx-yy" is longer.
   - Plot: the box runs from 315.0 to 355.5. It uses the fixed 40.5 pt height of the other boxes.
   - Plot's `REX-D-xx-yy` also starts 1.18 pt higher. That is under the text tolerance, but it has the same cause.
   - Plot's box is also 0.44 pt right, with the motion-sensor strip.
   - B4's REX-D box is 40.8 pt on its page and matches.
   - Fix: on G1, give the REX label box SE-011's 41.6 pt height and drop the words with it.
   - Watch: the motion detector's breakout words (Black, Red, Green, White) are 1.15 to 1.23 pt high, which is under 1.3.

### g1-whole: 2 defects (the two above)

Electrical check: correct.
- The strike is on L4, from the approved home run.
- The REX motion relay is on L2 (Green and White on relay 1).
- The contact is on L3, and the reader on L1.

## B3 (Galaxy page 127)
b3-elevations and b3-whole: both **PASS**. All segments are within 0.95 pt, and all words are within 1.3 pt ("3/4" Conduit" is +0.95 to +1.18).

Electrical check: correct.
- L3 goes through its assembly, and the two contacts are in series: Black 1 to contact 1, contact 1's Brown to contact 2's Red, and Black 2 to contact 2's Brown.
- L2 is split to both REX switches.
- L4 goes through PT to the trim.

## D2 (Galaxy page 129)

### d2-whole: 1 defect
1. **Exit-view door frame, left jamb** (`d2-exit-jamb.png`).
   - Galaxy: the frame's outer line is at x 801.00 and its inner line at 803.25, so the face is 2.25 pt wide. The slats start at 803.25.
   - Plot: the outer line is at 800.25 (−0.75) and the inner at 802.13, which is **−1.12 pt**. The slats start at 802.13 too.
   - So Plot's left face is 1.88 pt wide. The head (88.12 against 87.75) and the right jamb match.
   - Conduit 5 is at 791.21 against 792.00 (−0.79), under tolerance.
   - Fix: draw the exit-view frame at Galaxy's 801.00 and 803.25.

### d2-wiring: **PASS**
- There is no box, as Galaxy draws it.
- The operator's Open/Input is on D1, the button is by others, and the contact is on the 6644-1 assembly on L3.

## T1 (550 Madison page 76; EDC preset)
t1-turnstile-io and t1-whole: both **PASS**.
- IN-VALID and OUT-VALID Red go to Enter and Exit, FACP Red goes to FACP, and D1 Black goes to General Alarm.
- The returns (IN-VALID, OUT-VALID and FACP Black, and D1 Red) are spliced, and IN-VALID's Black lands on Ground.
- The splice bus crosses two Red wires with no dot, which is the usual way to show no connection.

## D5, G5, A1-OSDP (EDC presets)
- **d5-whole: PASS.** L4 Red is broken between the dots, so the strike's power goes through the button's NC pole. The NO pole (White/Green) is spliced onto L2 Green/White, which sends REX. The box exits are clean.
- **g5-whole: PASS.**
  - The operator's Open Input/Common is on D1.
  - The glass-break detector (V+, V−, NC, C) is on its own L2.
  - No runs cross.
- **a1-osdp-whole: PASS.**
  - White goes to A, Green to B, Red to +12 VDC, and Black to GND. The rest is A1.
  - It is built from A1's L4 fan code, so A1's hinge breakout fix will carry over to it. It has no page to measure against.

## Counts

| Region | Result |
|---|---|
| a1-elevations, a1-elevations-42x96, a1-key-list | PASS |
| a1-home-runs-label-boxes, a1-card-reader, a1w-card-reader | PASS |
| a1-door-contact, a1-lock-rex | PASS |
| a1-hinge, a1-whole | 1 each |
| b4-elevations, b4-motion, b4-push-maglock, b4-whole | PASS |
| g1-elevations, g1-wiring | 1 each |
| g1-whole | 2 |
| b3-elevations, b3-whole | PASS |
| d2-whole | 1 |
| d2-wiring | PASS |
| t1-turnstile-io, t1-whole, d5-whole, g5-whole, a1-osdp-whole | PASS |

**20 of 26 regions pass.** There are 4 distinct defects: A1 1, G1 2, D2 1. All are placement offsets of 1.10 to 1.12 pt. None changes what the wiring means, and every wire is electrically correct.

## Worst three
1. **A1 L4 hinge breakout, 1.1 pt right.** The Red and Black legs and the fan peak are off, so the slant to the hinge is visibly shallower. A1-OSDP shares this code.
2. **G1 head junction boxes, 1.1 pt right in both views,** along with bubble 5 and the conduit starts.
3. **G1 REX-D label box, 1.12 pt short.** It has a fixed height where SE-011's box fits its longer words.
(D2's exit-view jamb, at −1.12 pt, is about equal to these.)
