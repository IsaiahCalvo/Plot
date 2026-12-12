# Audit: doors (part 2 of 2: B4, G1, B3, D2, T1, D5, G5)

Method and conventions are the same as in `doors.md`. Crops are in `audit/doors/`.

## B4 (SE-011 page 83): Isaiah's flag is not fixed

### What Schneider's junction box does (checked at 1200 dpi, `b4-junction-box.png`)
L4 Red from the lock supply ends at a splice dot and goes on to E1 Red, which runs to the motion sensor's relay 2. E1 Black is spliced to D1 Black, the push button's NC common. D1 Red (the NC return) is spliced to a second, separate L4 Red, which goes down to the lock. The L4 Red line is broken between those two dots. L2 Red and L2 Black from the panel are spliced to D1 White and D1 Green (the button's NO pair), and L2 continues down to relay 1.

So lock power runs in series through the sensor's relay 2 and the button's NC pole. REX reaches the panel through relay 1 and the button's NO pole in parallel. Every joint is in the junction box, where it can be tested. This is the DPDT rule.

Plot has no D1 and no E1. L4 runs to the devices and is linked there (relay 2, then button NC, then lock). The button's NO pair (White/White) is left as spare leads, so the button sends no REX. The manifest says "every route crosses". It does not: Schneider's own drawing routes it with no crossing at the splices.

### b4-whole: 23 distinct defects (these 9, plus the region items below that are not repeats)
1. **Title font.** Schneider sets the whole title in Calibri Bold. Plot uses Arial Bold.
2. **Junction box missing its splices** (see above). Fix: copy SE-011's splice rows exactly.
3. **D1 and E1 cables missing.** The labels, ovals and drops are gone at both the box top (y 588) and the devices.
4. **Push button sends no REX.** The NO pole is not tied to L2, which breaks the DPDT rule.
5. **Door Operation rewritten** (`b4-operation.png`). Schneider: "Egress: Request-to-exit motion sensor and/or request-to-exit push button provide(s) request-to-exit signal to security system and unlock(s) the electromagnetic lock and allow(s) egress." Plot: "...push button release the electromagnetic lock directly and allow egress. The motion sensor provides..." The heading also sits at y 169.1. Schneider's is at 175.5.
6. **Cable Label legend** (`b4-legend.png`). Schneider puts it to the right of the DC column (x 325.5) in Calibri Italic: "Cable Label: / yy-access control board / zz-port number". Plot puts it at the far left in Arial Italic with A1's words.
7. **Columns.** Schneider: L1 61.7, L2 170.5, L4 278.5, L3 302.5. Plot: 47.3, 115.9, 217.9, 299.5.
8. **Card reader swapped**, the same as a1-card-reader 1 to 6.
9. **DIP switch graphic missing.** Schneider has a 1 to 10 ON/OFF strip under the motion detector, with switches set.

### b4-elevations: 8 defects (`b4-elevations.png`, `b4-key-list.png`)
1. **Mesh.** Schneider draws 6 columns x 11 rows of heavy cells. Plot draws 10 x 16 thin cells.
2. **Entry-face hardware.** Schneider draws a rectangular trim plate with a cylinder at 42". Plot draws a lever at 38".
3. **Key list.** Schneider has six items: 1 Door Contact (integrated with lock by others), 2 Card Reader, 3 Electromagnetic Lock (by others), 4 Request-to-exit Motion Sensor, 5 Request-to-exit Push Button, 6 Junction Box. Plot has five, with different numbers and words, for example "Electromagnetic Lock with Door Position Switch (by others)".
4. **Exit view.** Schneider hangs 4 below the ceiling at the head, puts 1 at the head on the latch side, and puts 3 (lock, with its hardware rectangle) next to 5 (button) at 42". Plot puts 2 at the head left, 4 at the head right, and 3 alone outside the frame.
5. **Missing 42" dimension** on the right of the exit view.
6. **Missing "Floor" label** (italic) at the entry view's floor.
7. **Conduits.** Schneider's JB 6 has three drops: to 4, to 1, and to 5 right of the frame. Plot's routing and leaders differ.
8. The A1 items carry over: the `3/4” Conduit` curly quote, the 2" frame, the 36 x 84 door, and the dimension text not breaking its line.

### b4-motion: 4 defects (`b4-devices.png`)
1. **L2 Green and White.** Schneider slants them across into relay 1 C and NO. Plot fans them out above the box and drops them straight. The manifest calls this "justified"; that is not a sign-off.
2. **Relay 2 feed.** Schneider feeds relay 2 from E1 (Red/Black). Plot feeds it from the L4 links.
3. **Terminal symbol.** Schneider uses slashed circles. Plot uses open circles.
4. **DIP switch missing** (the same as whole 9).

### b4-push-maglock: 5 defects (`b4-devices.png`)
1. **Button art.** Schneider draws two pushbutton contacts labelled "NO" and "NC", with the leads landing directly. Plot draws terminal circles, a capacitor-style NO, a slashed NC, and no NO or NC words.
2. **Button wiring.** Schneider runs a D1 cable (White, Green, Black, Red) spliced to White/White (NO) and Red/Red (NC). Plot has no D1 and leaves the NO leads spare.
3. **Maglock door-switch leads.** Schneider has White, Black and Red, with L3 Red to White, Black to Black, and Red spare. Plot has Blue, Yellow and Brown (Securitron). That is a device swap inside a Schneider reproduction.
4. **Added text.** Plot adds "When the door is open" and "(by others)" to the maglock. Schneider has neither.
5. **L4 drawn as a bus.** Plot runs L4 as a long horizontal over the button and fans it to three devices. Schneider takes L4 Red/Black straight down to the lock.

## G1 (SE-011 page 87)

### g1-elevations: 8 defects (`g1-elevations.png`)
1. **Storefront geometry.** Schneider draws a narrow frame and a leaf with top and bottom rails, and no inner leaf outline. Plot draws a double frame with an inner leaf rectangle.
2. **Glass hatch is mirrored.** Schneider's pairs are at the upper left and lower right. Plot's are at the upper right and lower left.
3. **Hardware.** Schneider has a full-height vertical pull handle on the entry face and an L-shaped bar on the exit face. Plot has a lever on the entry face and nothing on the exit face.
4. **Reader side.** Schneider puts reader 2 and its 42" dimension on the right (latch side) of the entry door. Plot puts them on the left.
5. **Exit bubbles.** Schneider groups 4, 1 and 3 on the head centre with one conduit to JB 5. Plot has 4 at the head left, 1 at the head right, and 3 at 42" outside the frame, with three conduits.
6. **Panel line.** Schneider's "To Access Control Panel" leaves the right side of JB 5 at y 36.5. Plot's leaves the top, at y 27.8.
7. **Conduit callouts.** Schneider has both at y 55.5 (x 114.2 and 177.2). Plot's are at 58.0 and 44.5, with three leaders.
8. **Key list.** Schneider says "4 Motion Sensor" and starts at y 64.6. Plot says "Request-to-exit Motion Sensor" and starts at 72.9.

### g1-wiring: 8 defects (`g1-devices.png`, `g1-legend.png`)
1. **L4 added.** Plot adds L4, "To Lock Power Supply" and LU-D-xx-yy. Schneider has no L4: the strike's Red/Black rise to an open peak.
2. **Strike box.** Schneider captions it "Electric Lock" with no label inside. Plot says "Electric Strike (by others)" and adds "Strike" inside.
3. **Cable Label legend clipped.** "Cable Label:" sits at x -1.3, off the column. Schneider's legend is at x 37.6, next to the CR tag.
4. **Columns.** Schneider: L1 69.5, L2 128.2, L3 264.1. Plot: 40.5, 109.2, 196.9 (L4), 252.3.
5. **DIP switch strip missing.**
6. **L2 Green and White** run straight in Plot. Schneider jogs them on slanted double lines into relay 1.
7. **Card reader swapped**, the same as A1.
8. **Terminal symbol.** Schneider uses slashed circles. Plot uses open circles.

### g1-whole: 19 defects
The 16 region items above, plus these three:
1. The title font, as in A1.
2. Door Operation rewritten. Schneider copies A1's text word for word. Plot's ("releases the electric strike", "motion sensor provides...") is better but unapproved.
3. Door Operation is Arial Bold in Schneider and Calibri Bold in Plot.

## B3 (Galaxy page 127)

### b3-elevations: 5 defects (`b3-top.png`)
1. **Conduit callouts.** Galaxy has `1” Conduit`, `1/2” Conduit` and `3/4” Conduit`. Plot has only 3/4".
2. **Key list.** Galaxy has six items (1 Door Contact, 2 Card Reader, 3 Electrified Trim with REX Switch (by others), 4 Exit Device with REX Switch (by others), 5 Electrified Power Transfer Hinge (by others), 6 Junction Box). Plot has eight, with the junction box as 8.
3. **Reader side.** Galaxy puts reader 2 and its 42" dimension on the right of the pair. Plot puts them on the left.
4. **Exit bubbles.** Galaxy has 5, 3, 4, 5 at 42" and two 1s at the head. Plot has 6, 4, 5, 7 and 1, 2.
5. **Astragal added.** Galaxy draws the meeting stiles as one line. Only a builder note asks for the astragal, so it needs Isaiah's sign-off.

### b3-whole: 15 defects (5 above, plus these)
1. **Wiring overflows the column** (`b3-junction-box.png`, `b3-devices.png`). Plot's wiring sits about 50 pt left of Galaxy's. The card reader, L1, "Junction Box", the legend and "To Access Control Panel" fall at x < 0 and are cut off in the detail's column.
2. **Title font.** Galaxy mixes Calibri Bold and Arial Bold. Plot is all Arial Bold.
3. **Door Operation rewritten.**
4. **Cable codes and legend.** Galaxy uses CR/LU/REX/DC-310-Ryyzz with the legend "yy-access control board, zz-port number". Plot uses -D-xx-yy with A1's legend.
5. **REX resistor assembly dropped, L2 duplicated.** Galaxy brings both leaves' REX into one L2 through a GRI 6644-1 resistor assembly (dashed box, two 1K) in the junction box. Plot has two cables both tagged L2 and no assembly.
6. **Inactive-leaf hinge.** Galaxy draws a second 8-wire hinge. Plot draws a 2-wire "Electric Power Transfer".
7. **Contacts.** Galaxy gives each door contact its own GRI 6644-1 resistor assembly on Blue leads. Plot links the two contacts in series at the devices, with no resistors.
8. **Lock swapped.** Galaxy has "Electrified Trim w/ Built-in REX Switch" (Lock, REX). Plot has "Exit Device w/ QEL and REX Switch (by others)".
9. **Reader swapped.** Galaxy's 8-pin Wiegand reader (Beeper P1-1 Yellow ... Data 0 P2-3 Green, with splices) is replaced by OSDP.
10. **L4 label.** Galaxy says "To Lock Power Supply". Plot says "To Exit Device Power Supply".

## D2 (Galaxy page 129)

### d2-whole: 9 defects (`d2-top.png`, `d2-junction-box.png`)
1. **Vertical layout broken.** The title sits at y 1.8 (Galaxy 12.5) and is clipped at the top. Device captions sit at 745 (Galaxy 723.5). "Roll-Up Door Operator (by others)" runs on to 766.7, past the column.
2. **Ceiling added.** Plot adds a ceiling line and the label "Ceiling". Galaxy's D2 has neither.
3. **Junction box added.** Galaxy draws the cables with no box. The rule says wires go through the box *as Schneider draws it*, so here there is no box. The manifest's "every other door has one" is not a sign-off.
4. **Conduit callouts.** Galaxy has `1” Conduit`, `1/2” Conduit`, `3/4” Conduit`, and an "Armored Cable" leader to the floor contact. Plot has only 3/4" Conduit and no Armored Cable callout.
5. **Key list words.** Galaxy says "Gate Contact", "Junction Box" and "Push Button (by others)". Plot says "Overhead Door Contact (floor mount, armored cable)", "Junction Box (by others)" and "Push Button".
6. **Exit bubbles.** Galaxy puts 3 at the head on the right, 2 low on the right jamb and 1 at the floor. Plot puts 3 under the junction box at the centre and 1 outside on the right.
7. **Door Operation rewritten.** Galaxy's ingress reads "Valid card read signal roll up door operator and allows ingress." and its egress "Gate is operated via gate controls." Plot rewrote both.
8. **Cable codes.** Galaxy uses -310-Ryyzz with its "access control board / port number" legend. Plot uses -D-xx-yy with "Floor / Device".
9. **Card reader swapped.** Galaxy's 8-pin Wiegand block is replaced by OSDP (also counted in d2-wiring).

Galaxy's revision deltas (triangle 2) were not copied. They are job revision marks; Isaiah should say whether they belong in a library typical.

### d2-wiring: 6 defects (`d2-contact.png`, `d2-button-operator.png`)
1. **Resistor assembly.** Galaxy splices L3 Red/Black to Blue/Blue of a GRI 6644-1 resistor assembly (dashed box labelled "Resistor Assembly", two "1K"). Its Black/Black output is spliced to the contact's Red/Black. Plot draws two loose 1kΩ resistors at the contact, with no box, no label, no Blue leads and no second splice row.
2. **Contact caption.** Galaxy says "Door Contact". Plot says "Overhead Door Contact".
3. **Button caption.** Galaxy says "Push Button (by other)". Plot says "Push Button".
4. **Operator terminals.** Galaxy labels the operator box "Open" / "Input" and leaves its two terminals unlabelled. Plot prints rotated "Open Input" and "Common" on the terminals.
5. **Card reader swapped**, as in d2-whole 9.
6. **Device boxes** are taller and lower than Galaxy's (they follow d2-whole 1).

## T1

### t1-turnstile-io (550 Madison page 76): 4 defects (`t1-turnstile-io.png`)
1. **Terminal words.** Madison's Gunnebo Access Card has Ground, Enter, Exit, Invalid, FACP, Enter Disable, Exit Disable and General Alarm. Plot's controller has Enter, Exit, Ground, Entry Passage NO/C and Exit Passage NO/C. The manifest says Plot uses "FACP, General Alarm, 24VDC, Common". None of those appear in the SVG.
2. **No FACP or General Alarm.** Madison lands FACP on a 2C#18AWG cable from the TS FA interface panel and General Alarm on D1 (TS-PED1-IN-Alarm). Plot has neither input, yet its Door Operation text says "opens the FACP input".
3. **Cable tags.** Madison uses TS-PEDX-IN-VALID, TS-PEDX-OUT-VALID, FACP 2C#18AWG and TS-PED1-IN-Alarm, with the "Typical for only Lane 1" note. Plot uses TS-D-xx-yy and TSP-D-xx-yy.
4. **Terminal symbol.** Madison uses slashed screw circles. Plot uses open circles.

### t1-whole: 6 defects (no Schneider column; checked against A1's style; `t1-wiring.png`)
1 to 4 are the IO items above.
5. **Duplicate cable IDs.** Both readers are tagged L1, and both turnstile cables are tagged D1.
6. **Title** in Arial Bold, inheriting A1's title defect.

## D5 and G5 (no Schneider counterpart; internal consistency with A1)

### d5-whole: 2 defects (`d5-wiring.png`)
1. **DPDT rule not met.** The push button lands only on L2 (REX), with White/Black and Red spare. No pole breaks strike power. If the button is DPDT, which is EDC's standard, wire the NC pole into the L4 strike loop *in the junction box*, as SE-011 B4 does. Otherwise label it a single-pole REX and have Isaiah confirm.
2. **Title** in Arial Bold, inheriting A1's title defect.

### g5-whole: 2 defects (`g5-wiring.png`)
1. **Duplicate cable ID.** The operator cable (OUT-D) and the glass-break cable (GB-D) are both tagged D1.
2. **Title** in Arial Bold, inheriting A1's title defect.

## Counts

| Region | Defects |
|---|---|
| a1-elevations | 7 |
| a1-elevations-42x96 | 6 |
| a1-key-list | PASS |
| a1-home-runs-label-boxes | 2 |
| a1-card-reader | 6 |
| a1w-card-reader | 1 |
| a1-door-contact | 2 |
| a1-lock-rex | 1 |
| a1-hinge | 3 |
| a1-whole | 18 |
| n1-recessed | 2 |
| n1-surface | 1 |
| n1-wiring | 3 |
| n1-whole | 6 |
| b4-elevations | 8 |
| b4-motion | 4 |
| b4-push-maglock | 5 |
| b4-whole | 23 |
| g1-elevations | 8 |
| g1-wiring | 8 |
| g1-whole | 19 |
| b3-elevations | 5 |
| b3-whole | 15 |
| d2-whole | 9 |
| d2-wiring | 6 |
| t1-turnstile-io | 4 |
| t1-whole | 6 |
| d5-whole | 2 |
| g5-whole | 2 |

## Worst five
1. **B4 junction box.** No splices, no D1 or E1, and the button's NO pole is left spare, so the DPDT button sends no REX. Isaiah's flag is still open.
2. **T1 controller.** No FACP or General Alarm terminals, although the text promises FACP. The manifest's list of terminal words is false.
3. **B3 layout.** The wiring overflows the column (the reader and L1 are cut off). Galaxy's resistor assemblies and second hinge are dropped, and L2 is used twice.
4. **A1 (the proof typical).** The reader is swapped (4 terminals at +12 V), the columns are 19 pt off, the lock is at 38", the door is 36 x 84, the hinge body is empty, and "W" should be "Wt".
5. **G1 and D2.** The elevations are rearranged and an L4 is invented (G1). D2 has a clipped title, an added ceiling and junction box, and its resistor assembly is dropped.
