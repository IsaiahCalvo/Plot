# Re-audit 5: door typicals

Independent auditor. I did not build or fix these typicals and did not write the earlier audits. I checked `doors-fixes-4.md` against the page, not on its word.

## Method
- Plot output rendered fresh from `f05126e` with a scratch copy of `scripts/typical-gen/review.mjs`. Only the output folder (scratch) and the dpi (400) were changed. The run used `SCHNEIDER_DIR` and `REVIEW_ONLY` set to the 26 door regions. Nothing in the repo was changed apart from this report and its crops.
- The Schneider side is PyMuPDF at 400 dpi of the same rects (SE-011 pages 81, 83, 87; Galaxy 127 and 129; Madison 76).
- Each region was compared six ways:
  1. A red/blue overlay, and residual maps at 1.1 pt and 0.5 pt.
  2. A perpendicular match of every horizontal and vertical segment (tolerance 0.95 pt).
  3. **New:** a line-extent check. For each line, the parts that the other drawing does not cover. The earlier rounds' matchers measured only the sideways offset, so a line that starts or stops in the wrong place went unseen.
  4. **New:** an any-angle segment match. It found the mirrored resistors.
  5. **New:** a circle-center match for bubbles, terminals, dots and conduit markers.
  6. A glyph-origin text diff, and a wiring read of every conductor, splice and terminal.
- Tolerance is the same as earlier rounds: line work over 1.0 pt, text over 1.3 pt.
- Not counted:
  - Open-circle terminals, the one-line Entry/Exit captions, and the fonts.
  - Revision deltas (D2's two triangle "2"s), the hidden `JB` text, and the sheet border lines.
  - The long ArialMT note line that ends early (B3 egress, 1.33).
  - Line ends hidden under a white-filled bubble.
  - Open rulings: B4 Green/White (also seen on D5's button), the A1-OSDP door size, and G1 L4's wording.
  - The G1 L4 home run, which is approved.
- Crop pairs are in `audit/doors-reaudit-5/`: Schneider on the left, Plot in the middle, and the overlay on the right (red = Schneider only, blue = Plot only).

## Fix round 4: checked on the page
All 4 defects from `doors-reaudit-4.md` are fixed.
- **A1 hinge breakout** (`a1-hinge-breakout.png`).
  - The L4 line is at 249.18 (SE 249.19), and the peak at 248.84 (248.85).
  - The legs are at 245.47 and 252.22, the same as SE-011's.
  - The slants end on the pins at 252.21 and 258.96.
  - A1W and A1 42x96 are identical. A1-OSDP has the same shape, moved with its reader column.
- **G1 head boxes** (`g1-head-boxes.png`): no segment is off by more than 0.95 pt, and bubble 5 matches.
- **G1 REX-D label box** (`g1-rex-label-box.png`): it now runs from 315.0 to 356.63 (SE 314.99 to 356.62).
- **D2 exit jamb** (`d2-exit-jamb.png`): every frame and slat line is within 0.95 pt.
- **G1 L4 home run, against the ruling** (`g1-l4-home-run.png`):
  - The LU-D-xx-yy box and "To Lock Power / Supply" are drawn.
  - L4 tags are at the box top and at the breakout.
  - Red/Black go to the strike's two terminals, with the dots.
  - It is in the free column over SE-011's open loop. Approved.

## A1 (SE-011 page 81)
These regions all **PASS**: a1-key-list, a1-home-runs-label-boxes, a1-card-reader, a1w-card-reader (device swap; HID Red/Black/White/Green/Orange/Brown correct), a1-door-contact, a1-lock-rex and a1-hinge.

### a1-elevations, a1-elevations-42x96, a1-whole: 1 defect each (the same one)
1. **Exit-view bubble 1 at the head is 1.3 pt off** (`a1-exit-bubble-1.png`).
   - Where: the exit view, the reader bubble on the frame head, under the conduit marker.
   - SE-011: the center is at (220.49, 90.22).
   - Plot: the center is at (221.34, 89.25), that is **+0.85 in x and −0.97 in y (1.29 pt)**. Both rings show in the overlay.
   - The conduit down to it is also +0.84 pt right (221.34 against 220.50). That is under tolerance, but it is the same group.
   - Fix: put A1's exit head bubble and its conduit on SE-011's 220.5. Drop the bubble center to y 90.22, so it sits on the head line as in the entry view.
   - A1-OSDP, A1W and A1 42x96 share this elevation, so the fix carries to them.

Electrical check: correct.
- Lock power on L4 runs through the box and the hinge to the lock.
- REX goes through the lock's NO contact on L2 White/Green, with Red/Black spare.
- The contact is on L3, and the reader on L1.

## B4 (SE-011 page 83)
b4-elevations, b4-motion, b4-push-maglock and b4-whole: all **PASS**.
- Watch items, at the limits:
  - The L2 device tag is +1.31 pt and the title ends −1.31 pt. Both are at the 1.3 text limit, to within glyph-origin precision. Neither changed since round 4.
  - The wiring column is 0.54 pt left of SE-011, and L3 is −0.84 pt.
- Electrical check: correct.
  - L4 Red is broken between its dots (481.22 to 485.90).
  - Supply → upper dot → E1 Red → motion relay NC → E1 Black → button NC (D1 Black/Red) → lower dot → maglock. So both the motion sensor and the button break maglock power.
  - The NO pole goes to L2 (the Green/White swap is an open ruling).

## G1 (SE-011 page 87)
g1-wiring: **PASS**. The REX-D box is fixed, and the L4 home run is approved.

### g1-elevations: 2 defects
1. **The 42" extension line leaves a gap at bubble 2** (`g1-42in-extension.png`).
   - Where: the entry view, the 42" extension line from bubble 2 (the reader) to the door.
   - SE-011: the line runs from x 164.50, which is on bubble 2's edge (164.25), to 182.75.
   - Plot: it runs from **166.73** to 182.73, so a 2.2 pt gap of white shows between the bubble and the line. A1, B4, B3 and D2 start this line at the bubble.
   - Fix: start G1's entry 42" extension line at the bubble edge (164.5).
2. **Exit-view pull bar: the end cap is missing** (`g1-exit-pull-bar.png`).
   - Where: the exit view, the left (free) end of the pull bar at y 130.5 to 131.62.
   - SE-011: the bar's two lines are closed at x 204.61 by a 1.12 pt cap.
   - Plot: the two lines stop at 204.85 and are left open.
   - Also: SE-011 breaks the glass line (y 94.5) around the bar and runs the bar up under bubble 3. Plot runs its glass line (y 93.6, which is 0.9 high) straight across the bar and starts the bar there, so the bar has a closed top.
   - Fix: draw the bar as SE-011's closed outline, with a cap at 204.61. Break the glass line between 228.37 and 229.64, and take the bar up to 91.97.

### g1-whole: 2 defects (the two above)

Electrical check: correct.
- The strike is on L4, from the approved home run.
- Motion: L2 Black/Red go to 12-30 V −/+, and Green/White go to relay COMMON/NO, which sends REX.
- The contact is on L3, and the reader on L1.

## B3 (Galaxy page 127)

### b3-elevations: 1 defect
1. **"1/2" Conduit" leader is 1.1 pt short** (`b3-conduit-leader.png`).
   - Where: the exit view, the horizontal of the leader at y 63.0, by the words "1/2” Conduit".
   - Galaxy: the horizontal runs from 640.12 to 648.00.
   - Plot: it ends at **646.87, that is −1.13 pt**, so the gap before the words is wider. The words themselves are within tolerance.
   - Fix: end the leader at 648.0.

### b3-whole: 2 defects
1. The conduit leader above.
2. **Resistor zigzags are mirrored, in both 6644-1 assemblies** (`b3-resistor-mirror.png`).
   - Where: the resistor assemblies at (517, 443) and (668, 603). Each has a vertical and a horizontal 1K.
   - Galaxy: the vertical zigzag's first peak goes **right** (+1.58, to x 669.83). The horizontal one, drawn from the right end, goes **down** first (to y 615.90).
   - Plot: the vertical's first peak goes **left** (to 666.67), and the horizontal's first peak is down at the left end. Both are the mirror image of Galaxy's.
   - So every vertex is 3.16 pt from Galaxy's, and the overlay shows two crossing zigzags.
   - Fix: flip the resistor zigzag's phase so the first vertex is on Galaxy's side. This is one symbol, shared with D2.
   - Watch: the splice dots inside the assembly are lighter than Galaxy's (0.25 pt stroke against 0.72, so a visual radius of 0.69 against 0.92). This is under tolerance.

Electrical check: correct.
- The two contacts are in series through the resistor assembly: Black 1 to contact 1 Red, contact 1 Brown to contact 2 Red, and Black 2 to contact 2 Brown.
- L2 goes to both REX switches. L4 goes through the hinge to the trim.
- The reader is wired Wiegand per Galaxy.

## D2 (Galaxy page 129)

### d2-whole: 2 defects
1. **The resistor zigzags are mirrored** (`d2-resistor-mirror.png`). This is the same symbol as on B3.
   - Galaxy's vertical starts with (782.33, 603.65), to the right. Plot's starts with (779.17, 603.65), to the left.
   - The horizontal is mirrored too.
2. **The exit-view conduit bend is square, not rounded** (`d2-conduit-bend.png`).
   - Where: the exit view, the 0.5 pt conduit from bubble 2 down to the gate contact (bubble 1).
   - Galaxy: the conduit runs down x 873.0 to y 155.25, then turns in a quarter arc (radius 3.37, center 869.62, 155.25) into the horizontal at y 158.62, to bubble 1.
   - Plot: it runs down 872.77 to **158.32 and turns a sharp corner**. The corner is 1.4 pt outside Galaxy's arc.
   - Fix: draw the bend as Galaxy's 3.37 pt arc.

### d2-wiring: 1 defect
- The mirrored resistors (defect 1 above).

- Watch: the exit-view conduit markers at the head are at y 80.10 against 81.0 (0.9 pt). This is under tolerance.
- Electrical check: correct.
  - There is no box, as Galaxy draws it.
  - D1 goes to the operator's Open input.
  - The button (by others) is on L2.
  - The contact is through the 6644-1 assembly on L3. The roll-up door has no lock to break.

## T1 (550 Madison page 76; EDC preset)
t1-turnstile-io and t1-whole: **PASS**.
- T1 is an EDC preset in Plot's junction-box layout, so the pixel overlay with Madison's Gunnebo card is not one-to-one by design. I compared words, cables and wiring instead.
- IN-VALID Red goes to Enter, OUT-VALID Red to Exit, FACP Red to FACP, and D1 Black to General Alarm.
- The returns (IN-VALID, OUT-VALID and FACP Black, and D1 Red) are spliced onto IN-VALID Black, which lands on Ground. This is the same as Madison's fan to Ground.

## D5, G5, A1-OSDP (EDC presets)
- **d5-whole: PASS.**
  - L4 Red is broken between its dots, so the strike's power goes through the button's NC pole.
  - The NO pole (White/Green) is spliced onto L2, which sends REX.
- **g5-whole: PASS.**
  - The operator's Open Input/Common is on D1.
  - The glass-break detector (V+, V−, NC, C) is on L2.
  - There is no lock and no button.
- **a1-osdp-whole: 1 defect.** It inherits A1's exit bubble 1 offset.
  - Its wiring is correct: White to A, Green to B, Red to +12 VDC, Black to GND, and the rest as A1.

## Counts

| Region | Result |
|---|---|
| a1-key-list, a1-home-runs-label-boxes, a1-card-reader, a1w-card-reader | PASS |
| a1-door-contact, a1-lock-rex, a1-hinge | PASS |
| a1-elevations, a1-elevations-42x96, a1-whole, a1-osdp-whole | 1 each |
| b4-elevations, b4-motion, b4-push-maglock, b4-whole | PASS |
| g1-wiring | PASS |
| g1-elevations, g1-whole | 2 each |
| b3-elevations | 1 |
| b3-whole | 2 |
| d2-whole | 2 |
| d2-wiring | 1 |
| t1-turnstile-io, t1-whole, d5-whole, g5-whole | PASS |

**16 of 26 regions pass.** There are 6 distinct defects:
- A1 exit bubble 1.
- G1's 42" extension gap.
- G1's pull bar cap.
- B3's conduit leader.
- The mirrored resistor symbol (on B3 and D2).
- D2's square conduit bend.

The earlier rounds' tools could not see any of these. None comes from fix round 4. Every wire is electrically correct.

## Worst three
1. **Mirrored resistor zigzags** (B3, both assemblies, and D2). Each vertex is 3.2 pt off, and it is plainly visible in the overlay. It is one symbol fix.
2. **G1 entry 42" extension line,** which starts 2.2 pt off bubble 2 and leaves a visible gap.
3. **D2 exit conduit,** which has a square corner where Galaxy draws a 3.37 pt arc (1.4 pt off). A1's exit bubble 1 (1.3 pt) is close behind.
