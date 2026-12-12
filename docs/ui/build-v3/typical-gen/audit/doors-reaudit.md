# Re-audit: door typicals (part 1 of 2: method, rulings, A1, B4, G1)

Independent auditor; did not build, fix or write the earlier audit. Inputs checked, not trusted: `doors.md`, `doors-2.md`, `doors-fixes.md`.

## Method
- Plot regenerated fresh from current `src/document/typical-gen` (HEAD `32e17fd`), windowed exactly as `review.mjs` does, rendered at **400 dpi** (Playwright, `/opt/pw-browsers/chromium`).
- Schneider, Galaxy and Madison pages rendered from the source PDFs with PyMuPDF at **400 dpi**, same rects (`review-regions*.mjs`).
- Each region compared three ways: side by side, red/blue overlay (Schneider red, Plot blue, both black), and a text diff (every PyMuPDF line vs every SVG `<text>`, rotated text resolved, by words, font, size and anchor position; tolerance 1.3 pt).
- Crop pairs in `audit/doors-reaudit/`: Schneider left, Plot right, red divider.
- Not counted as defects: open-circle terminals (ruling), one-line Entry/Exit captions (approved), Carlito/Liberation fonts, Schneider's stacked-line darkening, Galaxy revision deltas (ruling), the hidden `JB` text under each junction-box bubble (invisible on the page).
- Note on long paragraphs: Schneider's ArialMT lines measure about 0.8% narrower than nominal Arial (e.g. B4 Egress line 219.9 pt vs 221.6 pt), so Plot's lines end up to 1.7 pt later. The size and start match; this is his PDF export, not a Plot defect.

## Earlier defects: verified
Checked item by item against `doors.md` / `doors-2.md`. **Fixed and confirmed on the page:** every A1 item (title runs at 71.3 pt, 42 x 96 door under 120 in, 3 in frame, lock and hinge at 42", `3/4” Conduit`, broken 42" dimension, home run at his y, columns within 0.5 pt, tag text low in the box, SE-011's ten-terminal +24 V reader word for word, 69.75 pt box, Arial caption, 27 pt contact box, `Wt`, eight hinge pass-through lines); A1W caption; B4 title, splices, D1/E1, REX via the button, Door Operation, legend, columns, reader, DIP strip, key list, trim plates, Floor label, conduits, button art, maglock leads, no added words, no L4 bus; G1 storefront, hatch, pull and L bar, reader side, 4-1-3 on the head, callouts, key list, no L4 (open peak), Electric Lock caption, legend inside the column, columns, DIP, L2 slant, title and heading fonts; B3 callouts, key list, reader side, bubbles, no astragal, wiring inside the column, title, notes, codes, assemblies, hinges, contacts, lock, Galaxy reader, L4 words; D2 layout, no ceiling, no wiring box, callouts incl. Armored Cable, key words, bubbles, notes, codes, resistor assembly, captions, operator box; T1 words, FACP and General Alarm landings, Madison's tags, Lane 1 note; D5 DPDT; G5 duplicate D1; all titles.

**Not fully fixed:** B4 elevations 1 (mesh: right count, wrong geometry, see B4-1); G1 elevations 6 (home run now leaves the side but shares one exit point with the conduit, see G1-1); T1 2 (FACP and General Alarm land, but their returns do not, see T1-1).

## Rulings on the fixer's open items

**B4, the REX pair spliced to the button's NO pole (`b4-l2-red-black-ruling.png`).** SE-011 page 83 labels the two L2 conductors in the junction box `Red` / `Black`, top and bottom (text layer at x 163.4 and 170.1). At the device end his own drawing lands L2 Black on `12-30VAC/VDC (-)`, Red on `(+)`, Green on relay 1 `COMMON (C)` and White on relay 1 `Normal Open (NO)`. So Red/Black is the sensor's supply. Spliced as labelled, pressing the button (D1 White/Green, the NO pole) would short the sensor supply and send no REX. The box label is Schneider's drafting error; the device end is consistent with the DS160 strip and with his Door Operation text ("push button provide(s) request-to-exit signal"). **Ruling: Schneider's label is an error, and the fix (splice D1 White/Green onto L2 Green/White, in parallel with relay 1 C/NO) is electrically right.** Everything else in the box matches his geometry dot for dot (L4 Red broken between its two dots, E1 Red from the upper L4 dot, E1 Black to D1 Black, D1 Red to the lower L4 dot). Under the Fidelity rule the two colour words still need Isaiah's one-line sign-off; it is not counted as a defect here.

**B3, hinges and resistor assemblies (`b3-inactive-hinge-l2.png`, Galaxy page 127).** Both Electrified Power Transfer Hinge strips on Galaxy's page have **ten** pins top and bottom (counted at 400 dpi), so the earlier "8-wire" description was wrong and the fixer's 10-pin strips are right. Galaxy draws **one** GRI 6644-1 assembly on L3 (Blue in, Black out), its two Black outputs feeding the two door contacts **in series** (right Black to the second contact's Brown, the first contact's Brown to the second contact's Red), plus a second assembly on L2 inside the junction box for the REX. There is no assembly per contact. **Ruling: the fixer is right on both counts; Plot matches the page.**

## A1 (SE-011 page 81)

- a1-elevations: **PASS** (bubble 1 sits about 1 pt high, within tolerance).
- a1-elevations-42x96: **PASS** (identical to A1 now).
- a1-key-list: **PASS**.
- a1-card-reader: **PASS**. a1w-card-reader: **PASS** (EDC swap; HID Signo numbering still unverified, no install sheet in the repo).
- a1-lock-rex: **PASS**.

### a1-home-runs-label-boxes: 1 defect
1. **L3 home-run words** (`a1-l3-home-run-text.png`). "To Access / Control Panel" over the DC tag ends 1.5 pt higher than Schneider's (the L1, L4 and L2 words land on his). Fix: drop that pair 1.5 pt.

### a1-door-contact: 1 defect
1. **L3 breakout colour words** (`a1-l3-labels.png`). The `Red` / `Black` words between the L3 fork and the splice dots sit 2.2 pt lower than Schneider's (he places them nearer the fork). The same rule shows up in B4, G1, B3 and D2; the generator places these words lower than every Schneider page does. Fix the placement rule once.

### a1-hinge: 1 defect
1. **L4 and L2 ovals** (`a1-l4-l2-ovals.png`). Under the hinge Schneider draws the L4 oval off to the right of its cable and the L2 oval off to the left (the cables pass through the inner third). Plot centres both ovals on the cable. Fix: offset them as his, about 2 pt.

### a1-whole: 3 defects (the three above).

## B4 (SE-011 page 83)

### b4-elevations: 2 defects
1. **Cage mesh and leaf** (`b4-mesh-exit-dim.png`). Schneider: thin frame, then the mesh fills the leaf as a clipped pattern (a narrow partial column at the left, cells running to the frame, no border). Plot: an extra thin leaf outline plus a heavy rectangle around the mesh, with six equal columns set inside it, and heavier bars. The 6 x 11 count is right; the pitch, phase and borders are not. Fix: drop the leaf outline and heavy border, start the bars at his phase, clip at the leaf.
2. **Exit-view 42" dimension** (same crop). Plot's dimension line and arrows are about 2 pt right of his (text 1.6 pt). Fix: move it left to his x.

### b4-motion: **PASS**.

### b4-push-maglock: 1 defect
1. **L3 breakout words at the maglock** (`b4-maglock-l3-labels.png`). `Red` / `Black` 2.2 pt low, same rule as A1.

### b4-whole: 3 defects (the three above). Plus the Red/Black ruling above, pending Isaiah's sign-off.

## G1 (SE-011 page 87)

### g1-elevations: 2 defects
1. **Junction box exits** (`g1-home-run-exit.png`). Schneider takes the home run out of box 5's right side near its top (about a quarter down), and the conduit to the door from the same side lower down, at mid height. Plot runs both from one point at mid height, so the home run and its slash and words sit 2.3 pt low and 2.3 pt left. Fix: two exits at his heights.
2. **42" dimension** (`g1-42-dim.png`). 1.9 pt right of his.

### g1-wiring: 2 defects
1. **Box words** (`g1-legend-jb-label.png`). "Junction Box" sits 3.8 pt right of his; the "Cable Label:" legend's three lines end 3.6 pt higher than his. Fix: his positions.
2. **L3 breakout words** at the door contact, 2.2 pt low (same rule as A1).

### g1-whole: 4 defects (the four above).

Part 2: `doors-reaudit-2.md`.
