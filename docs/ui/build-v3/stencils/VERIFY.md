# Product stencil check, stencil against source

Done 2026-10-01 with `scripts/typical-gen/verify-stencils.py`: for every view it renders the maker's art (the view's box on the PDF page, flipped the same way) resized to the stencil's size, the stencil, and the stencil in red over the source in gray, at 40 px per inch (110 px for the small door hardware). Each overlay was looked at for outline, proportions and leftover marks. Drawn-from-dimensions stencils with a maker photo were overlaid on the photo scaled by height. Scale itself is checked against the published sizes (catalog in `docs/reference/products/stencil-library.md`, and the test).

Columns: **IoU** is the overlap of the filled source silhouette and the filled stencil silhouette (1.0 = identical; a low number with a PASS means the source's outline is open or faint, so its fill fails, not that the stencil is off, and every such case was checked by eye). **Stray** is the count of lone short strokes, crosshairs and center marks left in the view (the test requires 0 for lifted and traced views). "–" means no maker picture exists to compare with.

Summary: 53 stencils, 118 views. 41 stencils PASS against the maker's own drawing or photo (3 of them loosely, against a 3/4 photo); 12 drawn stencils could not be checked because the maker publishes no orthographic drawing or photo of them (their outer sizes are the published numbers). No stray marks remain in any view.

| Stencil | Method | Views: IoU vs source silhouette, stray marks | Result |
|---|---|---|---|
| `allegion/6211` | vector | face 0.942 / 0, side 0.957 / 0 | PASS. Faceplate, keeper, body and leads match the template; center lines removed. |
| `allegion/6300` | vector | front 0.998 / 0, side 0.976 / 0 | PASS. Logo text and leader arrows removed. |
| `allegion/99EL` | drawn | front – / 0, side – / 0 | NOT CHECKED: no maker drawing or photo downloaded; drawn from reseller-copied Von Duprin sizes. |
| `allegion/EPT-10` | drawn | front – / 0, side – / 0 | NOT CHECKED: drawn from the reseller housing size. |
| `assa-abloy/EEB2` | drawn | front – / 0, side – / 0 | NOT CHECKED: drawn from published plate and button sizes. |
| `assa-abloy/HES-1006` | traced | face 0.98 / 0, side 0.957 / 0, top 0.96 / 0 | PASS. Face, side and top match the HES dimension drawing; gray dimension and center lines excluded; small fastener holes in the top view dropped. |
| `assa-abloy/HES-9600` | drawn | front – / 0, side – / 0 | NOT CHECKED: drawn from reseller sizes. |
| `assa-abloy/M62` | drawn | front – / 0, side – / 0 | PASS (loose): magnet and armature proportions agree with the manual's isometric photo; drawn from published sizes. |
| `assa-abloy/PTH-4.5` | drawn | front – / 0, side – / 0 | NOT CHECKED: generic ANSI hinge, no maker drawing. |
| `axis/dual-p470x` | vector | front 0.94 / 0, side 0.738 / 0, bottom 0.982 / 0 | PASS. The bottom view's two light center-band rectangles print as heavy as the rest (Axis draws them lighter). |
| `axis/multi-p373x` | vector | side 0.92 / 0, bottom 0.996 / 0 | PASS. Lifted from the plain side view (no dimension text) and the bottom view; vent slots kept. |
| `axis/multi-p374x` | vector | side 0.997 / 0, bottom 0.985 / 0 | PASS. |
| `misc/1078C` | drawn | front – / 0, side – / 0 | NOT CHECKED: drawn from published size. |
| `misc/2202A` | vector | front 0.995 / 0, end 0.945 / 0, top 0.994 / 0 | PASS |
| `misc/Argus-60` | drawn | front – / 0, side – / 0 | NOT CHECKED: cabinet width and wing schematic. |
| `misc/DS160` | drawn | front – / 0, side – / 0 | NOT CHECKED: Bosch CAD not reachable; drawn from 171 × 45 × 44 mm. |
| `misc/FG-1625` | drawn | front – / 0, side – / 0 | NOT CHECKED: drawn from published size. |
| `schlage/AD-400` | vector | front 0.967 / 0, side 0.364 / 0, back 0.982 / 0, backSide 0.79 / 0 | PASS. Back-side '7"' label removed. |
| `schlage/L9000-case` | vector | case 0.888 / 0 | PASS. Now lifted from the template (heavy line work only): case, front, thrown latch and deadbolt, cylinder and hub cutouts. |
| `schlage/L9000` | vector | edge 0.997 / 0 | PASS. Lock front now the full 1-1/4 × 8 plate (the old clip cut its top and right edge); crosshairs and center marks removed. |
| `schlage/LE` | vector | front 0.972 / 0, side 0.751 / 0, back 0.967 / 0, backSide 0.961 / 0 | PASS. The dimension stub by the lever is gone. |
| `schlage/NDE` | vector | front 0.644 / 0, side 0.429 / 0, back 0.955 / 0, backSide 0.64 / 0 | PASS. Door frame lines around the side views removed; the outer escutcheon ring keeps the source's gap behind the lever. |
| `schlage/XE360-exit` | vector | front 0.985 / 0, side 0.319 / 0, back 0.986 / 0, backSide 0.993 / 0 | PASS. Door and extension lines around the side views removed. |
| `schlage/XE360-mortise` | vector | front 0.991 / 0, side 0.413 / 0, back 0.94 / 0, backSide 0.556 / 0 | PASS. Door and extension lines around the side views removed. |
| `verkada/AC12` | vector | front 0.995 / 0, side 0.993 / 0 | PASS |
| `verkada/AC62` | drawn | front – / 0, side – / 0 | NOT CHECKED: no orthographic picture published. Outline is the published 20 × 30 × 7; detail schematic. |
| `verkada/AD34` | traced | front 0.996 / 0, side – / 0 | PASS (photo). Silhouette and LED grid traced from the photo. Side: drawn, no maker picture of it. |
| `verkada/AD64` | traced | front 0.995 / 0, side – / 0 | PASS (photo). Silhouette traced from the photo; the 12 keys placed by measuring the photo. Side: drawn, no maker picture of it. |
| `verkada/AF64` | vector | front 0.999 / 0, side 0.995 / 0 | PASS |
| `verkada/AW33` | traced | front 0.973 / 0, side – / 0 | PASS (photo). Unit and both antennas traced from the photo. Side: drawn, antenna schematic. |
| `verkada/bullet-cb53` | vector | side 0.987 / 0, front 0.99 / 0 | PASS |
| `verkada/controller-ac43` | drawn | front – / 0, side – / 0 | NOT CHECKED: Verkada shows only 3/4 open-door photos. Outline is the published 12.6 × 16.4 × 4.6; door seam and latch schematic. |
| `verkada/dome-cd22-e` | vector | front 0.991 / 0, side 0.988 / 0 | PASS |
| `verkada/dome-cd22` | vector | front 0.992 / 0, side 0.99 / 0 | PASS |
| `verkada/dome-cd43` | vector | front 0.991 / 0, side 0.992 / 0 | PASS. One clean CD43 drawing covers all six: CD43, CD43-E, CD53, CD53-E, CD63, CD63-E (CD63 sized to its 4.39 in height). No separate CD63 look and no vertical lines; the old `verkada/dome-cd63` id resolves here (2026-10-02, Isaiah's call). |
| `verkada/dual-cy53` | traced | front 0.962 / 0, bottom 0.964 / 0, back 0.959 / 0 | PASS. Front, bottom and back match the datasheet drawing (two domes, slots, lens rings). Drawing is not to scale, so fitted to published L, W, H. |
| `verkada/fisheye-cf83` | traced | bottom 0.98 / 0, side 0.975 / 0 | PASS. Outline, plate and dome match the datasheet drawing; the faint inner rings come through slightly broken, mount-hole dots dropped as specks. |
| `verkada/horn-bz11` | traced | side 0.99 / 0, plan 0.961 / 0 | PASS. Side matches the install guide line drawing exactly. Plan (from the product photo): silhouette matches; the bracket's lower edge is not drawn. |
| `verkada/mini-cm41-e` | vector | front 0.99 / 0, side 0.988 / 0 | PASS |
| `verkada/mini-cm42` | vector | front 0.985 / 0, side 0.983 / 0 | PASS |
| `verkada/multi-ch53` | traced | bottom 0.952 / 0, side 0.987 / 0 | PASS. Bottom and side match the datasheet drawing (Verkada draws the 4-head housing with one center bubble); screw dots dropped as specks. |
| `verkada/NS151` | drawn | front 0.693 / 0, side – / 0 | PASS (loose): proportions and corner radius agree with the 3/4 datasheet photo; no orthographic picture published. |
| `verkada/NS261` | drawn | bottom – / 0, side – / 0 | NOT CHECKED: no orthographic picture published. Bezel, cutout and height from the datasheet. |
| `verkada/NS631-E` | drawn | front 0.895 / 0, side – / 0 | PASS (loose): proportions, corner radius and grille field agree with the 3/4 datasheet photo. |
| `verkada/ptz-cp52` | traced | front 0.674 / 0 | PASS (photo). Silhouette, dome/body joint and window top match the datasheet photo; the white-on-white left edge is mirrored from the right; window and lens are not drawn. |
| `verkada/remote-cr63` | vector | side 0.992 / 0, front 0.99 / 0 | PASS |
| `verkada/sensor-sv2x` | drawn | front 0.26 / 0, side – / 0 | PASS (photo). Corner radius and vent slot match the datasheet photo at scale. Side: drawn, no maker picture of it. |
| `verkada/split-cm42-s` | traced | front 0.984 / 0, side 0.975 / 0, main 0.998 / 0 | PASS. Sensor head on bracket and main unit match; small gaps in the lens rings. |
| `verkada/TD33` | vector | front 0.998 / 0, side 0.986 / 0 | PASS. Speaker-grille dots dropped as specks. |
| `verkada/TD53` | vector | front 0.999 / 0, side 0.992 / 0 | PASS. Speaker-grille dots dropped as specks. |
| `verkada/TD63` | vector | front 1.0 / 0, side 0.985 / 0 | PASS. Speaker-grille dots dropped as specks. |
| `verkada/TK74` | vector | front 1.0 / 0, side 0.992 / 0 | PASS. Speaker-grille dots dropped as specks. |
| `verkada/TS12` | traced | front 0.998 / 0, side 0.984 / 0 | PASS. Grille dots dropped as specks (they print as noise at 1:4). |