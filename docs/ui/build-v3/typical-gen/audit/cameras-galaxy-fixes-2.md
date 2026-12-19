# Galaxy camera typicals: fixes, round 2

Date 2026-10-02. Follows [cameras-galaxy.md](cameras-galaxy.md) and [cameras-galaxy-2.md](cameras-galaxy-2.md). Protocol: [PROTOCOL.md](PROTOCOL.md).

## Where this round started

The earlier worker moved all 17 Galaxy columns (N1 to N14, N16, N17, O1) onto lifted scenes (`scripts/typical-gen/scene-regions/gx.json`, `src/document/typical-gen/scenes/gx-*.ts`). That cleared the first audit's template defects (C1 to C8, C10, C11): the construction, conduit, junction boxes, callouts, key lists, notes and wiring are now Schneider's own paths and words. Revision clouds and deltas (C9) are left off by the 2026-10-01 ruling.

## How it was checked

Schneider's columns rendered from the PDF with PyMuPDF at 400 dpi; Plot's `review/cam-gx-*-plot.svg` rendered with Chromium at 400 dpi on the same frame. Each pair was diffed with a 3 px tolerance and every remaining cluster was looked at side by side and as an overlay (red Schneider only, blue Plot only). Crops are in `cameras-galaxy-fixes-2/` (Schneider | Plot | overlay).

## Fixed this round

1. **Generic dome picture replaced with another outline** (N1 surface view, N2 both views, N4, N5, N10, N11, N12, N13, N17). Schneider pasted one dome picture (banded housing, gray hemisphere) in all of them. Plot filled his box with Axis's drawing of the named product, which has a different outline and bands. Fixed: his picture is now redrawn as filled vector regions, one per gray band (`posterize` in `scene_lift_trace.py`, `"trace": "fill"` in gx.json). Outline, line widths, shading and position are his. See `n1-surface-dome.png` and `n2-wall-dome.png`.
2. **N3 dome and gang box plate.** The M3068-P drawing missed his double top line and the plate's inner lines, and the old line trace drew only the plate's silhouette. Both now use the filled redraw (`n3-dome-plate.png`).
3. **O1 sensor, accessory and main unit.** The F41 drawing was a different face from his (no jacks), and the F8235 trace was an outline only. All three are now his pictures redrawn as vector regions (`o1-sensor-unit.png`).
4. **Paint order on N12 and N13.** The camera was drawn over the pendant kit's skirt. His pendant picture is painted after the camera and hides its top band. A filled redraw now keeps his paint order (`n12-pendant-order.png`).
5. **Hatch did not hide what lies under it** (N12, N13 and other hatched walls). His hatch cells are opaque pictures, so the building-steel box edge under the hatch is hidden on his sheet but showed in Plot. Each hatched area now gets a white backing first (`"opaqueHatch": true`, Galaxy only) (`n12-hatch-opaque.png`).
6. The review notes in `review-cameras.mjs` now say which device art is the maker's and which is his redrawn picture.

## Checked and matching

The maker drawings that do match his outline stay: the N1 TP3202 mount, the N6 to N9 and N16 side views, and the N12 to N14 pendant, arm and corner kits. At 400 dpi they agree with his pictures to within a pixel or two.

## Left

1. **Title kerning (all 17, outside Galaxy files).** Titles set about 1% narrower than his: Chromium kerns "Camera Type", and his PDF text is not kerned (`n17-title-kerning.png`). Rendering the same SVG with `font-kerning: none` lines the title up to 1 px. The fix belongs in the shared SVG writer (`drawingToSvg`), so it is left for the owner of that file. Body text drifts the same way by 1 to 2 px.
2. **O1 accessory ribs.** On a render of his PDF, the F8235 body shows light ribs. The picture data is near-black (0 to 35) there, so the redraw shows it solid. This needs Isaiah's eye on a real PDF viewer.
3. **Revision clouds and deltas** stay off by ruling. The column rule shows where a dropped delta covered it (N13, N14, O1, N16 edges).

## Count per region

| Region | Open (excluding left items 1 to 3) |
|---|---|
| cam-gx-n1 to n14, n16, n17, o1 | 0 each |
