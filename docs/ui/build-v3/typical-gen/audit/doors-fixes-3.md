# Door typicals: defect → fix (third fix round, 2026-10-01)

This round answers the 8 open defects in `doors-reaudit-3.md`. The builder does not claim PASS. The independent auditor re-audits.

How it was checked: every number below was measured on the source page with PyMuPDF `get_drawings()` / `get_text("rawdict")`. Plot's primitives were mapped into page points through the review anchor (`review-regions-hardware.mjs`). Each fix was then rendered at 400 dpi beside a 400 dpi crop of the page and overlaid in red and blue. The crop pairs are in `audit/doors-fixes-3/`: Schneider/Galaxy on the left, Plot in the middle, the overlay on the right. D5 and G5 show Plot only. The door regions of the review set were rebuilt with `review.mjs` (`REVIEW_ONLY`, so the AV regions keep their Bogen crops).

## B3 (Galaxy page 127)

| Defect | Fix |
|---|---|
| whole 2, door contact White stubs and the false junction (electrical) | Galaxy stops both contacts' spare White at y 657.07, which is 4.5 pt under the series-link row (652.57). Plot ran them up to the row, and contact 1's White made an undotted T with the link. New rule in `wiring-conductors.ts drawSpareLeads`: on a device that carries a splice-row jumper (Galaxy's series pair), the spare lead stops 4.5 pt (`SE.stub`) short of the splice row. Plot now ends both stubs at 657.0. No T, no false junction. A1's spare White still runs to its splice row, as SE-011 draws it. (`b3-contact-white.png`) |
| whole 1, top L4 tag 1.66 pt right | The cause was the L4 column itself, not the tag. Galaxy's L4 sits at x 500.62, which is 3.1 pt left of its hinge pin. Plot put it at 501.70, the SE-011 2.25 pt strip lead. A cable's `columnShift` now applies after the strip-lead rule too (`wiring-layout.ts`), and B3's L4 has `columnShift: -1.08`. Column, label box, LU-310 words, home words, fan legs (497.25 / 504.00) and both tags now land on Galaxy's x. The top tag text ends at 491.32, against Galaxy's glyph box at 490.74. That is the same 0.55 pt font difference every tag on the page shows (L1: 447.42 vs 446.87). (`b3-l4-tag.png`) |

## B4 (SE-011 page 83)

| Defect | Fix |
|---|---|
| elevations 1, entry-view mesh phase 3.06 pt | SE-011's mesh tile is anchored to the page, not to each opening. The entry opening (579.37) is 81 pt (13.5 tiles) left of the exit opening (660.37), so its bars are half a tile out of phase with the exit view's. New `mesh.dxEntry` (`types.ts`, `door-openings.ts patternMesh`), set to 3.43 on B4. Entry bars now sit at 581.92, 587.92 … (rendered at 582.3, his raster value). The exit view is unchanged. (`b4-entry-mesh.png`) |
| whole 2, L2 home words 1.67 pt right | SE-011 sets B4's REX words 1.75 pt left of the REX-D label baseline. Every other cable sets its words 0.48 pt right of its label. New cable field `homeDx` (points), set to −2.23 on B4's L2. The words now sit at 658.22 against his 658.78. That is the same −0.57 pt every label on this page shows against the anchor (REX-D 659.96 vs 660.53, LU-D −0.6, DC-D −0.9). (`b4-l2-home-words.png`) |

## G1 (SE-011 page 87)

| Defect | Fix |
|---|---|
| elevations 1, pull bar | SE-011's bar is a white-filled rect, 1.12 pt wide, with a 0.25 pt outline. It runs from 147.37 to 148.49, that is 3.38 to 4.5 pt off the latch edge (151.87). Plot had it 4.5 to 6 pt off. `drawTrim("pull")` now uses 3.38 to 4.5 pt with a white fill. Plot's bar is at 147.35–148.47, and its top and bottom are unchanged (91.13 / 148.5). (`g1-pull-bar.png`) |
| wiring 1, L2 tags 1.34 pt right | SE-011 draws both L2 ellipses 0.28 pt left of his cable (centre 184.43, cable 184.71). His motion-sensor strip also starts 0.44 pt further left than Plot's, so Plot's cable is at 185.16. That strip offset is under tolerance and also passes on B4, so it is left alone. New cable field `tagDx` (both code tags), set to −0.73 on G1's L2. The ellipses are now centred at 184.43 and the leaders end at 175.43, both as his. The text ends at 175.12, which is 0.6 pt off his glyph box, the same as L1. (`g1-l2-tags.png`) |

### G1 strike home run (added after the audit): checked against SE-011 A1's lock cable

Measured against page 81's L4 (cable x 249.19), as offsets from the cable:

| Item | SE-011 A1 | Plot G1 |
|---|---|---|
| Label box | −3.38 to +3.37, y 315–355.5 | −3.38 to +3.37, y 315–355.5 |
| "LU-D-xx-yy" baseline | +1.51, y 351.55 | +1.53, y 351.5 |
| "To Lock Power" / "Supply" | +2.02 / +8.02, y 307.08 | +2.02 / +8.02, y 307.08 |
| Top L4 tag | ellipse centre +0.56, y 366.75 | ellipse centre 0, y 366.75 |
| Lower L4 tag | at the hinge regroup (A1 only) | at the breakout, y 612, as G1's L1/L2/L3 |

Everything matches except the top tag, which SE-011 draws 0.56 pt right of the cable on A1. Plot's A1 draws it the same way G1 does, and the auditor passed it. It is under the 1.0 pt tolerance, so it is noted here and not chased. Red and Black fan 6.75 pt to the strike's + and − with dots and color words, as A1's other device fans do.

## D5 and G5 (EDC presets): junction box exits

| Defect | Fix |
|---|---|
| d5-whole 1 | Before the fix, the strike's run (down the latch jamb lane, x 178.25) and the push button's run (button at the same x) shared one line. The button's run left 2.25 pt under the box, and the contact's drop crossed both. Now every run leaves the box's right edge, SE-011 B4's way, with the farthest highest: the button at top + 2.25 pt, the strike at the centre line, and the contact at top + 6.75 pt. The button sits one lane (6.62 pt) beyond the strike's jamb run (x 184.87), so no run shares a line or crosses another. Done with `elevation.lane` and `fromCenterIn` in `presets/openings.ts`. (`d5-jb-exits.png`) |
| g5-whole 1 | The glass-break run now leaves the left edge at top + 2.25 pt, above the contact's run (centre line). The contact's drop is nearer the box, so the two no longer cross. (`g5-jb-exits.png`) |

## Left

- Open rulings for Isaiah are unchanged: B4's Green/White words and A1-OSDP's door size.
- Under-tolerance offsets seen while measuring, and not chased:
  - G1's motion-sensor strip pins are 0.44 pt right.
  - G1's REX box is 0.54 pt narrower, so ES and DC sit 0.54 pt left.
  - G1's top L4 tag is 0.56 pt left of A1's.
  - B4's labels sit about 0.6 pt left of the anchor.

## Tests

`npx tsc -p tsconfig.json --noEmit` passes. `npx vitest run --maxWorkers=2 --exclude "**/*walk*"`: 114 files and 1465 tests pass. The review set's door regions were rebuilt. Only B3, B4, G1, D5 and G5 changed, and A1, D2 and T1 are byte-identical.
