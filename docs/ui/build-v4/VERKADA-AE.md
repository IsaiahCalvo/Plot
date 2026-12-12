# Verkada A&E import

Plot now draws Verkada's own A&E art for the panel boards, the AD34 and AD64 readers, five camera lines and six mounts. The downloads stay out of the repo; only the converted line work is kept. Screenshots are in `verkada-ae/`.

## What changed

**Fixes first**
- The Verkada Wiegand port reads D0 D1 RLED GLED, as every board prints it. It has no buzzer terminal. Reader-side LED and BZR leads and every Mercury word are unchanged.
- Each board lists its own AUX and fire alarm terminals:
  - **AC42:** AUX relays 1 and 2, AUX IN 1 and 2 with GND, FAI relay, and L L FP F− F+.
  - **AC62:** 24V AUX, Out1 and Out2 relays, and FAI+ FAI− FAI P L L.
  - **AC12:** AUX NC COM NO, plus the 12V In and Out header.
- The AC62 is 30.45 x 19.65 x 7.32 in.
- The CM42 is 4.90 x 2.80 in. ACC-MNT-SJBOX-1 is 5.04 x 1.57 in. ACC-MNT-REC-2 is 3.69 in deep.
- **AD34 height:** the A&E "AD34" drawing is 72.56 mm tall. That is the reader module without its cover. The datasheet drawing on page 3 shows the installed face at 131.2 mm, so Plot keeps 5.17 in.
- **AD34 draw:** Verkada's spec says 300 mA. The datasheet says 250 mA. Plot keeps 250 mA.

**H02 board fronts**
- The Verkada panel layout used to draw an empty rectangle. It now draws the open box with Verkada's board front inside at real size: the AC12, AC42 and AC62 (`panel-layout/verkada-board-art.ts`).
- The board PDFs are 1:1 Illustrator pages. Plot keeps the line work and the printed terminal words, and drops the logo.
- Every screw has the catalog's name, such as Door 1 D0, 12V+ (AUX) or FAI L. H02 puts a dot on each screw a door lands on.
- The AC43 draws the AC42 front. Verkada's AC43 download holds only the AC42 chassis and door, so this still needs a check.
- The AX11 front is lifted too, but its screws have no names yet. Section H places no AX11.

**Readers**
- **AD34:** the datasheet's own vector drawing, with the mullion front and side and the single-gang plate.
- **AD64:** the A&E drawing, with the keypad legends and the side on its plate.

**Cameras** (vector A&E views at each sheet's printed scale)
- **CH53-E:** bottom, side and back plate. Typicals use the new side view.
- **CF83-E:** bottom, side and back. Typicals use the new side view.
- **CY53-E:** front, bottom, back and end.
- **CM42-S:** sensor front and side, plus the main unit.
- **CP63-E:** new stencil from `CP63E.dxf` (the zip's PDF is empty), drawn by `dxf-to-pdf.py`.
  - The sheet is 1:2. Its dimensions read 127.44 and 167.84 for the 10.08 and 13.23 in.
  - The PTZ typicals (S1, S2) draw its front view at 13.23 in, keeping the drawing's own width (9.54 in at 1:2).

**Mounts** (`extract-verkada-ae-mounts.py`)
- PEND-1, REC-2, SJBOX-1 and CORNER-1 now draw Verkada's outlines.
- UPEND-1 (umbrella pendant cap, 6.77 x 2.65 in) and CJBOX-1 (circle junction box, 6.1 x 1.76 in) are new in the mounts catalog.
- N4, N5, N6, N12 and N13 are redrawn.

**More mounts** (same script)
- MREC-1 (mini recessed, its CM42 dome left out), MPEND-1 (mini pendant cap), MJBOX-1 (mini junction box cover), LBRAC-1 (L-bracket), ANGLE-1 (angle mount) and CLIP-1 (tile clip) are new parts in the camera mounts catalog, each with its join point. See `after-mounts-all.png`.
- MPEND-1 and MJBOX-1 come from Verkada's 2023 sheets, which draw at one stroke and print shrunk to fit A3. Plot fits them to the published size (Ø 125 mm, 128 mm square) and drops their short hatch strokes. MPEND-1 keeps its section hatching.

**Intercom wall mount** (`typical-gen/intercom-mount.ts`)
- A TD53 or TD63 mounts **semi-flush** in a double-gang back box (the default) or on its **surface box**. The terminal editor has a Wall mount choice for these two parts; the command line takes `setWallMount`.
- The choice sets what sticks out from the wall (the ADA check reads it) and the key words, from the A&E drawings:
  - **TD53 semi-flush:** 37.2 mm deep, 23.2 mm out from the wall (the drawing's side view; the old note here said 23.2 in the wall, which the drawing does not show).
  - **TD63 semi-flush:** 34.4 mm deep. The drawing prints no out-from-the-wall figure, so Plot counts all of it as sticking out.
  - **Both on the surface box:** 47.3 mm out from the wall.
- A9's key now reads "Verkada TD53, semi-flush in a double-gang back box, 1.46 in deep, 0.91 in out from the wall". See `after-intercom-semi-flush.png`, `after-intercom-surface.png`.

**Issue check: the spec's device facts** (`spec-facts.ts`)
- Verkada's spec wants each device's legend or schedule row to show mounting height, back box, part number, voltage, cable, label and panel termination.
- Issue lists, under **Device rows** (folded, with a count), every placed Device with no source for one of them, one line per fact ("No voltage: CR-1-01, K-1-01."). Furniture is left out. A Device's own Mount height, Model and Panel fields count.
- See `after-issue-spec-facts.png`. Walk: `node scripts/verkada-leftovers-walk.mjs <out>`.

## Not done
- No Typical uses the six new mounts yet (a CM42 recessed or pendant typical would).
- The intercom elevation is a front view, so the depth shows in the key and the ADA check, not in a drawn side view.

## How to redo it
- **Boards:** `python3 scripts/typical-gen/extract-verkada-boards.py "<Access Control Panel PDFs>"`
- **Readers and cameras:** `python3 scripts/typical-gen/extract-products.py <downloads> verkada --only AD34,AD64,multi-ch53,fisheye-cf83,dual-cy53,split-cm42-s,ptz-cp63`
  - The file names are in `product-sources/verkada*.json`.
  - The CM42-S sensor and main-unit PDFs are read as one file.
- **Mounts:** `python3 scripts/typical-gen/extract-verkada-ae-mounts.py <folder>`
- **H02 sheet to SVG:** `node --experimental-strip-types scripts/panel-sheet-render.mts 4 AC42 out.svg`

## Screenshots (`verkada-ae/`)
- **H02:**
  - Before: `before-h02-verkada.png`.
  - After: `after-h02-ac42-4-doors.png`, `after-h02-ac42-terminals.png` (dots on landed screws), `after-h02-ac62-9-doors.png`, `after-h02-ac12.png`.
- **Readers:** `after-ad34-views.png`, `after-ad64-views.png`. The old stencils are in `before-stencils-verkada.png`.
- **Cameras:** `after-ch53-views.png`, `after-cy53-views.png`, `after-cm42s-cf83-views.png`, `after-cp63-views.png`.
- **S2 PTZ typical:** `before-s2-ptz-wall.png`, `after-s2-ptz-wall.png`.
- **Mounts:** `after-mounts.png`, `after-mounts-all.png`, `before-n5-dome-corner.png`, `after-n5-dome-corner.png`.
- **Intercom wall mount:** `after-intercom-semi-flush.png`, `after-intercom-surface.png`.
- **Issue, spec facts:** `after-issue-spec-facts.png`.
