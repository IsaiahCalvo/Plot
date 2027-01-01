# Audit: doors and N1 (part 1 of 2: A1, A1W, N1)

Auditor did not build these typicals. Method per `PROTOCOL.md`: Schneider pages rendered from the source PDFs with PyMuPDF at 400 dpi, Plot SVGs rendered at 400 dpi with Playwright (`/opt/pw-browsers/chromium-1194`). Same rects as `review-regions*.mjs`. Every text span was pulled from both sides (PyMuPDF `get_text("dict")`, SVG `<text>`) and compared by position, font and words. Line widths were checked with `get_drawings()`. Splices in the B4 junction box were checked at 1200 dpi. Positions below are in points from the top left of the region rect.

Crop pairs are in `audit/doors/`. Schneider is on the left and Plot on the right, with a red divider. Part 2 (B4, G1, B3, D2, T1, D5, G5, counts, worst five) is in `doors-2.md`.

Every manifest "justified" note was treated as a claim to check. Not one of them is an Isaiah sign-off in `typicals-decisions.md`. Three are factually wrong: A1 hinge "W", T1 terminal words, and B4 "every route crosses".

Note on the stacked-line claim: it holds. Schneider's widths are 0.25, 0.5, 0.72 (hinge box) and 1.0 pt (cables). Plot's are 0.25, 0.5, 0.72 and 1.0. Plot's 1.2 pt strokes are only white text halos. Line weight is not listed as a defect anywhere.

## A1 (SE-011 page 81)

### a1-elevations: 7 defects
1. **Title font** (`a1-title.png`). Schneider sets "Door Type A1" in Calibri Bold and "Layout and Wiring" in Arial Bold, starting at x 71.3. Plot sets everything in Arial Bold, centred at 140.4. Fix: use Carlito Bold plus Liberation Sans Bold at Schneider's start x. Fonts are an allowed substitute; a change of typeface is not.
2. **Default door size** (`a1-entry-frame-dim.png`). Schneider draws a 3'-6" x 8'-0" door under a 10'-0" ceiling. Plot's default is 3'-0" x 7'-0" under 9'-0". As a result the floor sits 2.6 pt lower, bubble 2 is at y 108.1 (Schneider 110.0), and Door Operation and its paragraphs are 2.6 pt lower (169.1 vs 166.5). Fix: default to 42 x 96 with a 120 in ceiling (that variant already lands on Schneider's lines). Otherwise Isaiah has to sign off on the size.
3. **Frame face** (`a1-exit-frame-lock.png`). Schneider's frame face is 3 in (a wide double line). Plot's is 2 in. Fix: 3 in.
4. **Lock and hinge height** (`a1-exit-frame-lock.png`). Schneider puts bubbles 3 and 4 and the conduit run between them at 42", level with reader 2. Plot puts them at 38" (y 111.5). The entry-face lever is also at 38", where Schneider has it level with the reader. Fix: 42".
5. **Curly quote** (`a1-conduit-quote.png`). Both conduit callouts read `3/4” Conduit` in Schneider, with a right double quote. Plot uses a straight `"`. Fix: U+201D.
6. **42" dimension** (`a1-dimension-break.png`). Schneider breaks the dimension line around the "42"" text. Plot runs the line through the text. Fix: gap the line.
7. **Home run to the panel** (`a1-title.png`, `a1-exit-frame-lock.png`). "To Access Control Panel" and its line sit at y 27.8. Schneider's are at 29.8. Fix: move them down 2 pt.

### a1-elevations-42x96: 6 defects
Items 1 and 3 to 7 above, all still present. Item 2 is fixed in this variant.

### a1-key-list: PASS
Circles, digits, words and line breaks all coincide within 1.3 pt.

### a1-home-runs-label-boxes: 2 defects (`a1-cable-columns.png`)
1. **Columns moved.** L3, L4 and L2 (cables, tags, To... text) sit at x 114.3, 174.1 and 200.0. Schneider's are at 133.6, 192.7 and 219.1, so each is about 19 pt to the left. The cause is the reader swap (see a1-card-reader 1). Fix: restore Schneider's reader, then put the columns back at his x.
2. **Tag text height in the box.** Schneider starts each tag at y 329.5, about 4 pt above the box end, so the text sits low. Plot centres the text (centre at 313.3, about 4 pt higher). Fix: anchor the text at Schneider's start.

### a1-card-reader: 6 defects (`a1-reader.png`)
1. **Device swapped in a Schneider reproduction.** Schneider's reader block has ten terminals: `RS-485:A: 12`, `RS:485: B: 11`, `Exit Button: 10`, `Exit Button (GND): 9`, `Door Switch: 8`, `Door Switch (GND): 7`, `Relay 1: 6`, `Relay 1: 5`, `Power In +24DV: 2`, `Power In -: 1`. Plot shows four: `RS-485 A`, `RS-485 B`, `+12 VDC`, `GND`. The manifest says the legend "calls for OSDP", but Schneider's block already is the OSDP reader, landing the same four conductors on 12, 11, 2 and 1. That does not justify the swap. Fix: draw Schneider's block word for word, typos included (or ask Isaiah).
2. **Supply voltage.** Plot says +12 VDC. Schneider says +24 (`Power In +24DV`).
3. **Fan-out.** Schneider sends White and Green out to the far-left terminals (x 39.2, 45.9) and Red and Black to the far right (93.1, 99.9). Plot drops all four leads side by side (60 to 80).
4. **Terminal symbol.** Schneider uses slashed screw-terminal circles. Plot uses open circles. The only source for the open circle is `docs/research/terminal-editor.md`, which is not a decision in `typicals-decisions.md`. Fix: slashed circles, or get Isaiah's sign-off.
5. **Caption.** Schneider sets "Card Reader" in Arial 6 pt, starting at x 50.8. Plot sets it in Calibri, centred at 68.8. Fix: Liberation Sans at Schneider's position.
6. **Box size.** Schneider's box is 69.8 x 54 pt (x 33.1 to 102.9, y 662 to 716). Plot's box is narrower.

### a1w-card-reader: 1 defect (`a1w-reader.png`)
The device swap is allowed here (EDC library variant).
1. "Card Reader" is in Calibri. Schneider's is in Arial. Fix: Liberation Sans.

Not verified: HID Signo's terminal numbering, because no install sheet is in the repo to check it against.

### a1-door-contact: 2 defects (`a1-contact.png`)
1. The column is 19.4 pt left of Schneider's (Red and Black at 110.9 and 117.6 vs 130.3 and 137.0). It follows the reader swap.
2. The contact box is about 24 pt wide. Schneider's is 27 pt (x 122.0 to 149.0). Fix: match it.

Wires, splice dots, Red/Brown/White, the NO and NC symbols, and "When the door is open" all match.

### a1-lock-rex: 1 defect (`a1-lock-rex.png`)
1. The column is about 19.4 pt left of Schneider's (L4 Red at 169.6 vs 189.0). Everything else matches: colors, splices, spare Red, coil, REX contacts, captions.

### a1-hinge: 3 defects (`a1-hinge.png`)
1. **"W" should be "Wt".** SE-011's text layer reads `Rd`, `Bk`, `Wt`, `Gn` (x 209.2, y 581.6). Plot prints `W`. The manifest says "SE-011 writes W". That is false.
2. **Empty hinge body.** Schneider draws eight vertical lines inside the hinge box, one from each top pin to its bottom pin. Plot's box is empty, so the pins look unconnected. Fix: draw the eight pass-through lines.
3. **Position.** The hinge, its label and the L4 and L2 drops are about 19 pt left of Schneider's (the label at x 152.8 to 164.9 vs 172 to 184).

### a1-whole: 18 distinct defects
This is the union of the A1 regions above (7 + 2 + 6 + 2 + 1 + 3 = 21, less the column shift that repeats in three regions). Junction-box routing passes: L1 and L3 go straight through, and L4 and L2 break out to the hinge, exactly as SE-011 draws them.

## N1 (SE-011 page 95)

### n1-recessed: 2 defects
1. **Typo corrected without sign-off** (`n1-jhooks.png`). Schneider's recessed callout reads `thru J-hocks or 3/4" conduit`. Plot reads `J-hooks`. Words must match, so Isaiah has to approve this fix. Recommendation: keep "J-hooks" once he does.
2. **Slab hatch tone** (`n1-slab-hatch.png`). Schneider's hatch is a light grey pattern with steep strokes. Plot's is solid black at 45°, with the same pitch (about 6 pt) but heavier. Fix: match the stroke angle and use a light weight or grey.

### n1-surface: 1 defect (`n1-surface-camera.png`)
1. **Camera outline.** Schneider's body has square shoulders, straight vertical sides, a thick top plate and a wide dome. Plot's (Axis vector) has a rounded top, sides that taper toward the dome, and a narrower dome. The crisp-art rule requires the same outline, size and position. Fix: redraw to Schneider's silhouette.

### n1-wiring: 3 defects
1. **Column moved** (`n1-wiring-shift.png`). The junction box and outlet are 17 pt left of Schneider's ("Junction Box" at x 142.6 vs 159.5). The cable, tag, "To PoE Switch" and "A1" are 12.4 pt left (260.1 vs 272.5).
2. **Cable position in the box.** Plot runs the cable on the junction box's centre line. Schneider runs it 4.5 pt left of centre (the manifest admits this).
3. **Tag text** (`n1-label-box.png`). `C-yy-zz` is centred in its box. Schneider's text starts at y 325, about 5 pt lower.

### n1-whole: 6 defects
The union of the above. The title, headings, notes, key list and "IP Camera" all match.
