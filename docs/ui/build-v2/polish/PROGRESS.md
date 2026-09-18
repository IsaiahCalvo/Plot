# Polish — handles, Devices, zoom, phone drawers

Branch `v2/polish`, off the desk rebuild. The 2026-09-18 audit's three P0s
and the P1s that block shipping.

## What changed

| ID | What I did |
| --- | --- |
| A-1 | `handleSize` is now `screenPx / zoom`. The paper SVG is already scaled by the camera, so the old `sqrt(1/zoom)` ran the zoom twice and painted 3×3 corners at Fit sheet. Corners, edge bars and the rotate circle hold 7 / 24×6 / 11 screen px at 25%, 100% and 400%. |
| A-11 | A selected Device gets the same four corner squares. A corner press reads the SVG handle (not an HTML button), then window-level move/up grow the mark even after the pointer leaves the square. Its Figure has an 11 screen-px floor. |
| A-2 | The previous commit's interior pick is still in. Closed Shapes also paint a transparent fill hit, so a click in the middle of a hollow rect selects it. Body press still beats the rotate handle. |
| D-2 | Every phone drawer is `60vh` minus the 56px bottom bar, so the top 40% of a 390×844 viewport stays clear. The Draw family flattens to a 2-row grid of 44px tiles. A tap on the sheet above a drawer closes it. |
| A-3 | Zoom `−` / `+` call `cameraApi.step` about the desk centre. The "Zoom lands with the desk rebuild" tooltip is gone. |
| A-5 | `Ctrl+1` is 100%, on the window so it works when the desk is not focused. |
| B-1 | The split face is remembered *before* the tool bar paints, so Cloud lights Cloud. |
| A-4 | `Ctrl+A` selects every Shape and Device on the open Sheet and `preventDefault`s so the chrome text stays unselected. |

## Tests

Unit tests cover the three zooms, Device corners, the interior pick, the split
face, and the drawer cap. Browser checks at 1440×900 and 390×844 are in the
session report.

## Still not this pass

B-2 (Unplaced well 1px), B-3 (duplicate Block names), C-1 (empty Viewport
sentence), B-4 (`t` / `x` / `g` letters). The auditor named those after the
ship-blockers.
