# Product stencils, fix round 3

2026-10-02. Fixes the 6 major and 18 minor defects in `AUDIT-3.md`. Every changed view was rendered next to its source at the same scale (`verify-stencils.py`, 60 px per inch, source | stencil | overlay) and looked at by eye, with zoomed crops where the defect was small. The after-sheets are in `fixes-3/<maker>-<id>.png`.

**Result: all 24 defects fixed.** The library is now 56 looks (CD63 split out of CD43; PTH-4.5 replaced by McKinney TA2714-QC) covering 78 models. No look checked here is left as a guess from dimensions alone, except where noted under "Left".

Downloads (all public, kept outside the repo): `scratchpad/stencil-src/<maker>/`. New this round: the Von Duprin 98/99 catalog, McKinney's TA2714 cut sheet, Verkada's `ns151-line` and `ns261-line` product-page drawings (wrapped in a one-page PDF so the checker can overlay them), and the Securitron EEB2/EEB3N instructions (same file the auditor used, now with its URL).

Rerun: `python3 scripts/typical-gen/extract-products.py <downloads> --manifest m.json`, then `STENCIL_PX=60 python3 scripts/typical-gen/verify-stencils.py <downloads> m.json <out>`, then `node --experimental-strip-types scripts/typical-gen/stencil-sheet.mjs`.

## Pipeline changes

| Change | Why |
|---|---|
| Drawn/fitted views take a `hidden` group, written with a dash | Von Duprin draws the EPT pivot as hidden (dashed) circles |
| `heavyOuter` option for lifted art: only runs spanning 60 % of the view print heavy | Verkada's TD datasheets use one stroke width, so grilles printed as a dark block |
| `drawnViews` get the entry's `ref`, so a redrawn view is still overlaid on its source | p374x bottom |
| The checker and the contact sheet draw dashed lines dashed | so hidden lines can be checked |

## Major

| Look | Before | After | Source |
|---|---|---|---|
| `allegion/EPT-10` | Plate 0.75 wide (the hole spacing, not the plate); each half 0.69 deep; pivot one solid circle | Plate 9-1/16 x 1-1/4 with three holes across each end at 3/8 spacing, cross lines 21/32 from the ends, pivot as two dashed circles (r 0.31 and 0.50) 1.28 in from the end; side: both halves face to face, each 1/8 plate over a 7-3/4 body, 1-5/8 deep (3.25 in all). Measured off the template's vector lines | Von Duprin template 40250 (`ept-40250.pdf`), template URL in the JSON |
| `allegion/99EL` | Hand-drawn horizontal case with a nose, a circle that is not on the device, no latch bolt, touchpad 85 % of the rail | Fitted to the straight-on catalog photo: grooved rail from the end cap, touchpad with its two collars from 44 % along the rail over the T-shaped 8 in center case, latch bolt out of the case, hex dogging hole on the rail. Side: 2-3/8 case with the touchpad to 3-13/16 | Von Duprin 98/99 Series catalog 106590, p6 |
| `assa-abloy/PTH-4.5` → `assa-abloy/TA2714-QC` | Generic 4-1/2 hinge, no maker | **McKinney TA2714 QC (ElectroLynx)**, ASSA ABLOY, current: QC12 for ASSA ABLOY exit devices, QC8 for mortise locks, QC4. Fitted to McKinney's cut-sheet photo: leaves open flat with four countersunk holes each, five knuckles, two ball-bearing rings, tips. Logos left off. Side: the barrel | McKinney TA2714 cut sheet 55180 (3/23) |
| `verkada/dome-cd43` + new `verkada/dome-cd63` | CD63 / CD63-E shared the CD43 housing | CD63 and CD63-E have their own look lifted from the CD63 datasheet drawing: same housing, taller straight-sided dome with the bracket's vertical lines, both LED dots. CD43 keeps CD43, CD43-E, CD53, CD53-E | Verkada CD63 datasheet p3 (CD63-E drawn the same) |
| `verkada/NS151` | Cap band and a full-width grille; side repeated the front | Front fitted to Verkada's line drawing (IoU 0.999): no cap band, rounded grille panel from the wrapped corner to half the face, full height, inset foot. Side: the adjacent face, which the datasheet photo shows fully grilled | Verkada `ns151-line` (product page), NS151 datasheet photo |
| `verkada/NS261` | Chamfered can, carry handle, no channels, panel or base blocks | Fitted to Verkada's line drawing: flat-topped can with edge lines and channels, center panel with four screws, strip and window, clamp dogs in their slots with clamp feet, base blocks, slim bezel; bottom is the 13.1 in bezel with its rim line | Verkada `ns261-line` (product page) |

> Reversed 2026-10-02: Isaiah wants CD43 to CD63-E on one stencil and does not want the CD63's vertical lines. `dome-cd63` is gone; CD63 and CD63-E use `dome-cd43` again, and the old id maps to it.

## Minor

| Look | Before | After | Source |
|---|---|---|---|
| `allegion/6300` | Free extension line above the strike (side) | Line cut out; the side is now exactly 9 in high (the line had stretched the fit) | Von Duprin 105530 p1 |
| `assa-abloy/EEB2` | Button bezel 0.36 in high, schematic | Fitted to the photo: 2 in bezel with its top 1.60 in down, button face inside, screws 3.28 apart. Legend and logo left off | Securitron EEB2/EEB3N instructions p1 |
| `assa-abloy/HES-1006` | Keeper barrel crossed the outline; wobbly hook | Top view refitted: barrel circle (r 0.395) inside the hook, smooth hook, slotted latch-adjust screw, holes, faceplate edge, body 1-3/4 deep | HES 1006 data sheet p2 |
| `assa-abloy/M62` | Two loose ticks on the strike plate | The strike's center bore drawn through the full plate thickness, as Fig. 2 sections it | Securitron M32/M62/M82B manual Fig. 2 |
| `axis/multi-p373x` | Garbled vents, invented lens marks | 96 vent slots redrawn as clean slots at the centers, angles and size measured off Axis's drawing (its file draws them as pixel steps); lens marks removed | Axis P3737-PLE dimension drawing |
| `axis/multi-p374x` | Ragged doubled rings with ticks, invented lens marks | Bottom redrawn as true circles at the 12 radii measured off Axis's drawing; lens marks removed | Axis P3747-PLVE dimension drawing |
| `verkada/multi-ch53` | Invented lens rings and ovals | Removed | CH53-E datasheet p3 |
| `schlage/LE` | Cylinder ring open at the bottom | Closed as a true circle (keyway and PRIMUS text stay off) | LE data sheet p2 |
| `verkada/AD64` | Keys 0.1 in right | Keys measured on the photo's front face only (the 3/4 view's side face no longer counted): columns 0.80 / 1.54 / 2.29, 0.50 x 0.21 keys | AD64 datasheet p1 photo |
| `verkada/sensor-sv2x` | Two columns of holes | Three, the middle one below the LED spot and above the button | SV21 datasheet p3 photo |
| `verkada/TD33`, `TD53` | Grille at outline weight; blank patch where the icon was | Outline heavy, detail light; the missing grille holes filled on the grille's own grid | TD33 / TD53 datasheets p2 |
| `verkada/TD63` | Same, plus garbled key legends | Same fixes; keys as 12 clean rings (legends left off, as on AD-400) | TD63 datasheet p2 |
| `verkada/remote-cr63`, `remote-cr63-te` | Cover-plate screw holes left out | Both tilted holes added at the measured size and angle; also the three pin holes under the lens (front), which the lift had dropped | CR63-E / CR63-TE datasheets p5 |
| `verkada/dual-cy53` | Side view with no Verkada reference | Side removed: Verkada draws front, bottom and back only | CY53-E datasheet p3 |
| `verkada/ptz-cp52` | Side built from a 3/4 photo; no chevron | Side removed (Verkada shows only the front and a 3/4 photo; the head pans); chevron facet under the window added | CP52-E datasheet p3 |
| `misc/Argus-60` | Small radii, no seam, invented reader pads and sensor strip | Side refitted to dormakaba's factsheet photo: large top-end radii, top band, two inset panels with a center divider; pads and strip removed | dormakaba Argus 60 factsheet (2025) |

## Left

1. NS151 side: Verkada draws one face only. The side follows the datasheet's 3/4 photo (grille over the whole adjacent face); it is not a maker line drawing.
2. NS261: Verkada draws the right clamp a little lower in its travel than the left; both are drawn as the left one.
3. Argus 60, AD64, EEB2, SV2x, 99EL and TA2714-QC are fitted to photos, not line drawings: the outline sizes are the maker's numbers, inner positions are read off the photo. Argus 60 is a 3/4 photo, so its radii and insets are proportions.
4. TD33 / TD53 / TD63: the holes under the removed contactless icon are filled on the grille's grid; Verkada's art shows the icon there instead.
5. `VERIFY.md` is not regenerated; the overlay sheets for the changed looks are in `fixes-3/`.
6. The three vitest files that start a dev server (`notes-typing`, `title-block-pixels`, `viewport-mode`) fail here because this worktree has no `vite` binary; the rest pass.
