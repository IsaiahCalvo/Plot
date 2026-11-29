# Plot #629: [Tester] Plot: in Viewport edit at phone width, a selected device will not move

Original issue: https://github.com/IsaiahCalvo/Plot/issues/629
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1. Plot on the web needs no login.
2. Open an editable job that already has cameras on a floor plan (this pass: Pass273 Alpine Learning, B01, four cameras). Do not press Take over on a read-only tab.
3. Set DevTools device mode to 430×932 before loading or resizing the page.
4. Double-click or double-tap the plan so Viewport edit is on (Lock view / Done).
5. Tap a camera so its device sheet opens (this pass: C-1-03, with a Move button).
6. Drag the selected camera. Then tap Move and try a tap or drag to a new spot.
7. Repeat steps 3–6 at 740×360 with another camera (this pass: C-1-04): enter Viewport edit, select the camera, and drag it.
8. If anything changes, reload and look again.

## What went wrong

The device can be selected in Viewport edit, but it will not move.

At 430×932, dragging C-1-03 did nothing. Tapping Move closed the sheet, and neither a tap at a destination nor a drag moved the camera (plot-430-viewport-edit-device-selected.webp, plot-430-drag-no-move.webp, plot-430-move-mode-drag-no-move.webp).

At 740×360, dragging C-1-04 rotated the camera’s cone instead of moving the device. The camera’s position did not change. The rotated cone was still there after a reload (plot-740-viewport-edit-device-selected.webp, plot-740-after-drag.webp, plot-740-after-reload-cone-rotated-not-moved.webp).

This is not #543 (closed not planned). #543 is the first tap in Sheet mode selecting the Viewport, which is intended. These steps already entered Viewport edit, and the camera did select.
This is not #624, #625, #626, or PR #628 (missing FreeText marks, no phone .kvjob export, and the read-only banner covering New Project).

A made-up leftover: C-1-04 on Pass273 B01 now has a rotated cone.

Plot Nightly, live branch `claude/gallant-brahmagupta-12ilw6`, SHA `a3e9f3d`. Pass 285, about 3:40–3:55 PM ET (America/New_York), Nov 28 2026. Screenshots described, not uploaded.

## What it should do

After Viewport edit, a selected device can be moved. A drag (or Move, then a tap or drag) relocates the camera. The position holds after a reload.

## Files

- `plot-430-viewport-edit-device-selected.webp`
- `plot-430-drag-no-move.webp`
- `plot-430-move-mode-drag-no-move.webp`
- `plot-740-viewport-edit-device-selected.webp`
- `plot-740-after-drag.webp`
- `plot-740-after-reload-cone-rotated-not-moved.webp`

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.
