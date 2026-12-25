# Re-audit 3: door typicals

Independent auditor. I did not build or fix these typicals, and I did not write the earlier audits. I checked `doors-fixes-2.md` against the page; I did not take its word for anything.

## Method
- Plot output was rendered fresh from the code at `befb231`. I ran `scripts/typical-gen/review.mjs` unchanged except for two things: it wrote to a scratch folder and rendered at 400 dpi instead of 200. The source crops are PyMuPDF renders at 400 dpi of the same rects (SE-011 pages 81, 83 and 87; Galaxy pages 127 and 129; Madison page 76).
- I compared each region four ways:
  1. Side by side.
  2. A red/blue overlay.
  3. A residual map: ink in one drawing that is more than 1.1 pt from any ink in the other, grouped into blobs and located in pt.
  4. A text diff: every PDF line against every rendered SVG `<text>`. I then checked flagged items against the glyph origins (PyMuPDF `rawdict`) and the SVG anchors.
- Tolerance: a difference counts if it is over 1.0 pt for line work and over 1.3 pt for text, the same as the earlier audits.
- Not counted:
  - Open-circle terminals, the one-line Entry/Exit captions, and the Carlito/Liberation fonts.
  - Revision deltas: Galaxy's triangle "2" on D2.
  - The hidden `JB` text.
  - Schneider's stacked strokes, and the right and bottom border lines of the sheet.
  - The long ArialMT note lines that end up to 1.1 pt early. That comes from Schneider's PDF export (noted in `doors-reaudit.md`).
  - Open rulings: B4's Green/White words (four words, in the box and at the hinge breakout) and A1-OSDP's door size.
- Crop pairs are in `audit/doors-reaudit-3/`. Each shows Schneider on the left, Plot in the middle, and the overlay on the right (red = Schneider only, blue = Plot only). The D5 and G5 crops show Plot only, because those details have no Schneider page.

## Earlier defects (doors-reaudit*.md): checked on the page
All 22 are fixed except one. The B4 cage mesh is fixed on the exit view, but not on the entry view (see B4-1).

What is now confirmed on the page:
- **T1:** the returns are spliced to Ground.
- **Breakout colour words:** the rule now matches on A1, B4, G1, B3 and D2.
- **B3:** the contact link conduit, the 36 pt home run, the 1/2" callout stub, the entry run, the inactive hinge L2 side, and the exit device switch art.
- **D2:** the home run, the callouts and the operator terminals.
- **B4:** the exit-view 42" dimension and the Junction Box words.
- **G1:** the box exits, the 42" dimension, the box words and the legend.
- **A1:** the L3 home words, the door contact words, and the L4 tag offset.

The fixer's "small offsets for the auditor", measured from glyph origins:
- B4 L2 home words: 1.67 pt. **Counted** (B4-2).
- B3 top L4 tag: 1.66 pt. **Counted** (B3-1).
- G1 L2 tags: 1.34 pt. **Counted** (G1-2).
- D2 "Push": 0.67 pt. Not counted. Galaxy's "Push " ends in a space, which made it look like 1.33 pt.
- B3 exit-head bubbles: 0.72 pt high. Not counted.

## A1 (SE-011 page 81)
These regions all **PASS**: a1-elevations, a1-elevations-42x96, a1-key-list, a1-home-runs-label-boxes, a1-card-reader, a1-door-contact, a1-lock-rex, a1-hinge and a1-whole. Bubble 1 on the exit head sits about 1.2 pt high and 0.7 pt right, which is inside the 1.3 pt text tolerance; worth tidying.

a1w-card-reader: **PASS**. The HID Signo reader is a device swap. Its wiring makes electrical sense:
- Red to +VDC and Black to Ground.
- White to Data 1 and Green to Data 0.
- Orange to the green LED and Brown to the red LED.

Electrical check: the drawing is the same as SE-011. Lock power runs through the box and the hinge. REX goes through the lock's NO contact on L2. The contact is on L3.

## B4 (SE-011 page 83)

### b4-elevations: 1 defect
1. **Entry-view mesh phase** (`b4-entry-mesh.png`). On the entry view, SE-011 has a narrow 3 pt column at the left jamb. His vertical bars sit at x 582.30, 588.24, 594.36, 600.30 and 606.24. Plot's bars sit at 585.36, 591.30, 597.42, 603.36 and 609.30. That is **3.06 pt right**, so Plot's narrow column is at the latch side instead. The horizontals match within 0.1 pt. The exit view matches within 0.2 pt (666.18 against 666.36). Fix: use the exit view's anchor for the entry-view tile too, or mirror the phase, so the bars land at his x.

### b4-motion: **PASS**. b4-push-maglock: **PASS**.

### b4-whole: 2 defects
1. The entry-view mesh (above).
2. **L2 home-run words** (`b4-l2-home-words.png`). "To Access / Control Panel" over REX-D-xx-yy sits **1.67 pt right** of SE-011's: the baseline is at x 660.45 against his 658.78. The other three cables' words match within 0.9 pt. Fix: move that pair left by 1.67 pt, as was done for the DC words on A1.

Electrical check:
- L4 Red is broken between its two dots in the box, so the button's NC pole breaks maglock power.
- E1 is fed from the upper dot.
- The button's NO pole is spliced onto L2 Green/White, which matches the open ruling.
- Nothing else differs from SE-011.

## G1 (SE-011 page 87)

### g1-elevations: 1 defect
1. **Pull bar** (`g1-pull-bar.png`). On the entry view, SE-011's pull bar runs from x 147.36 to 148.80 (1.44 pt wide). Plot's runs from 145.74 to 147.54 (1.80 pt wide). So Plot's bar is **1.6 pt left** at its outer edge and 1.4 pt left at its centre, and 0.36 pt wider. Its top and bottom (91.1 and 148.7) match. Fix: move the bar to his x and width.

### g1-wiring: 1 defect
1. **L2 tags** (`g1-l2-tags.png`). Both "L2" tags, on the box edge and at the device, end at x 175.86. SE-011 ends them at 174.52, so they are **1.34 pt right**. Fix: move them 1.34 pt left. The leader start may need the same move.

### g1-whole: 2 defects (the two above)

Electrical check: the drawing is the same as SE-011. The strike's power is on L4, the REX motion relay is on L2, and the contact is on L3.

## B3 (Galaxy page 127)

### b3-elevations: **PASS**
The contact link conduit, the home run, the callouts, the entry run and the bubbles are all within 1 pt.

### b3-whole: 2 defects
1. **Top L4 tag** (`b3-l4-tag.png`). The "L4" tag where L4 enters the box ends at x 492.40. Galaxy ends it at 490.74, so it is **1.66 pt right**. The leader start shifts with it. The lower L4 tag is within 0.5 pt. Fix: move it 1.66 pt left.
2. **Door contact White stubs, and a false junction** (`b3-contact-white.png`). This is an electrical defect.
   - Galaxy stops each contact's spare White lead at y 657.1, which is 4.6 pt below the series-link wire.
   - Plot starts both White stubs at 652.4. That makes each stub **4.7 pt too long**.
   - On the active-leaf contact, the White stub runs up into the horizontal wire from the lower splice dot (contact 1 Brown to contact 2 Red). That forms a T with no dot.
   - A T reads as a connection. It ties contact 1's White (NC) to its Brown (C), so the series loop would read as if contact 1 is shorted.
   - Fix: end both White stubs at Galaxy's y, clear of the link wire.

Electrical check, everything else:
- L3 runs through the GRI 6644-1 assembly. Its Black outputs feed the two contacts in series.
- L2 runs through its assembly and is split in the box to the trim REX (via PT) and the exit device REX (via PT2).
- L4 goes through PT to the trim.
- All of this is the same as Galaxy.

## D2 (Galaxy page 129)
- d2-whole: **PASS**.
- d2-wiring: **PASS**.

No ceiling and no box, as Galaxy draws it. The operator's Open/Input is on D1, and the push button and the contact match Galaxy.

## T1 (550 Madison page 76; EDC preset)
- t1-turnstile-io: **PASS**.
- t1-whole: **PASS**.

Wiring:
- IN-VALID Red goes to Enter, and OUT-VALID Red to Exit.
- FACP Red goes to FACP, and D1 Black to General Alarm.
- The four returns (IN-VALID, OUT-VALID and FACP Black, and D1 Red) are spliced in the box, and IN-VALID's Black lands on Ground.
- Madison's words, cables and Lane 1 note are kept.
- The OSDP readers are EDC's choice.

## D5 (EDC preset, cage gate)

### d5-whole: 1 defect
1. **Junction box exits** (`d5-jb-exits.png`). On the exit view, two runs head to bubble 4.
   - One leaves the box's bottom right corner.
   - The second starts **2.4 pt below the box**, in mid-air. It touches neither the box nor a run.
   - The run to bubble 1 drops through both of these lines, so they cross without a junction.
   - SE-011 B4, the pattern D5 follows, takes each run from the box edge, and none of them cross.
   - Fix: start every run on the box edge, and order the exits so that the run to 1 does not cross the runs to 3 and 4.

Wiring: **correct**.
- L4 Red is broken between its two dots, so the strike's power passes through the button's NC pole (D1 Red and Black).
- D1 White/Green (the NO pole) is spliced onto L2 Green/White, which sends REX.
- The fail-safe strike and the Door Operation text agree.

## G5 (EDC preset, sliding glass)

### g5-whole: 1 defect
1. **Junction box exits** (`g5-jb-exits.png`). On the exit view, the run to the glass-break bubble 4 leaves the box's left side low. The run to bubble 1 leaves the same side higher, then drops through it. **The two runs cross** just left of the box. Fix: swap the two left exits (the run to 4 on top, the run to 1 below), so that neither crosses.

Wiring: **correct**. The operator's Open Input/Common is on D1, and the glass-break detector (V+, V-, NC, C) is on its own L2.

## A1-OSDP (EDC library A3)

### a1-osdp-whole: **PASS**
It is A1's wiring with the 4-wire OSDP reader: White to A, Green to B, Red to +12 VDC and Black to GND. "Card / Reader" wraps because the swapped box is narrower, which is the same wrap rule Schneider uses. I did not count the door size, because it is an open ruling.

## Counts

| Region | Result |
|---|---|
| a1-elevations, a1-elevations-42x96, a1-key-list | PASS |
| a1-home-runs-label-boxes, a1-card-reader, a1w-card-reader | PASS |
| a1-door-contact, a1-lock-rex, a1-hinge, a1-whole | PASS |
| b4-elevations | 1 |
| b4-motion, b4-push-maglock | PASS |
| b4-whole | 2 |
| g1-elevations | 1 |
| g1-wiring | 1 |
| g1-whole | 2 |
| b3-elevations | PASS |
| b3-whole | 2 |
| d2-whole, d2-wiring | PASS |
| t1-turnstile-io, t1-whole | PASS |
| d5-whole | 1 |
| g5-whole | 1 |
| a1-osdp-whole | PASS |

**18 of 26 regions pass.** There are 8 distinct defects by typical: B4 2, G1 2, B3 2, D5 1, G5 1. A1, D2, T1 and A1-OSDP are clean.

## Worst three
1. **B3 contact White stubs.** They are 4.7 pt long, and contact 1's White forms an undotted T with the series-link wire, so it reads as C tied to NC. This is the only defect that changes what the wiring means.
2. **B4 entry-view mesh.** Its bars are 3.06 pt out of phase with SE-011. The exit view is right.
3. **D5 and G5 box exits.** On D5, one run starts 2.4 pt off the box and the runs cross. On G5, the runs cross. This breaks the "lines kept apart, no crossing" rule.
