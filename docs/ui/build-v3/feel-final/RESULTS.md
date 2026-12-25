# Feel audit, final pass: results

This pass fixes the findings of `docs/ui/audit-2026-09-28-feel/AUDIT.md` that were still open, plus two leftovers. The fixed findings are 2, 4, 9, 10, 11, 13, 14, 15, 16, 18 and 19. The leftovers are: undo keeps the pick, and a Line takes a vertex.

**How it was tested:** a temp copy of the Woodland Park Library job, Chromium through Playwright. The desk was tested at 1440x900 with a mouse and a simulated trackpad (wheel, and Ctrl+wheel for a pinch). The phone was tested at 390x844 with CDP touch.

**How to rerun it:** run `walk-desk.mjs`, `walk-phone.mjs`, `perf.mjs` and `perf2.mjs` in this folder. `lib.mjs` points them at port 5521 and the temp jobs root.

## Findings

| # | Finding | Result | What it does now (model copied) |
|---|---|---|---|
| 2 | A finger on a picked Device also panned the desk | Fixed | The finger moves only the Device: 60 x 40 px of drag moves it 60 x 40 px, and the desk scroll does not change. A finger drag on a Device that is not picked moves that Device, as a mouse drag does. A finger on empty paper still pans. (Survey, Rayon) |
| 4 | A zero-move grip click wrote an undo step, and a drag on a Line's middle bent it | Fixed | Every grip waits for 4 px of travel. A Line has draw.io's ghost on the middle of each side. A drag on a ghost adds a vertex: the first is the bend point, and a second turns the Line into a Polyline. The rest of the stroke moves the Line. (Survey `QUICK_CLICK_PX`, draw.io waypoints) |
| 9 | A multi-selection had no handles | Fixed | The box around a multi-selection has four corners and four turn zones. They scale or turn the whole pick, Shapes and Devices, as one Scale or Rotate undo step. (Rayon, draw.io) |
| 10 | Stacked Devices could not be reached | Fixed | Alt-click, or a second click on the same spot, picks the next Device down. The strip says "2 of 9 here". (draw.io Alt+click, Visio and AutoCAD cycling) |
| 11 | The arrow keys panned the desk when something was picked | Fixed | With a pick, the arrows nudge it (1/16 in, or 1/4 in with Shift). A burst of presses is one undo step. With nothing picked, the arrows still pan. (Rayon, draw.io, Visio) |
| 13 | Opening a left panel changed the zoom | Fixed | The zoom stays, and the paper point at the middle of the view stays in the middle. Only Ctrl+0 fits again. (Rayon) |
| 14 | Every commit repainted the whole app | Fixed | See the timings below. Small edits swap only the parts that changed. The autosave sends a Blob and gets a short reply. |
| 15 | A pinch also picked Devices, and a double-tap did nothing | Fixed | A second finger cancels any pick, drag or marquee. A double-tap enters Viewport mode, detected from two pointerups. (Survey `doubleTapEditEntry`) |
| 16 | Drag modifiers and readouts were missing | Fixed | Shift pressed at any point in a move holds it to one axis. A move shows length and angle pills. A turn shows its angle, in 15 degree steps with Shift. A stroke shows the move cursor. (draw.io, AutoCAD ortho, Rayon pills) |
| 18 | A click on the grey desk kept the pick | Fixed | A click on empty canvas, on or off the paper, clears the pick. A drag there does not. |
| 19 | Small things | Fixed | Ctrl+D duplicates. A repeated paste steps 10 px. Shift+Z stops at four times Fit sheet. Routine edits no longer toast. A remembered delete choice skips the dialog and the toast offers the other choice. A double-click renames a Layer in place. A near miss on a rotated title-block field lands in it. |
| — | Undo keeps the pick | Fixed | Undo and redo keep what is still there. When nothing is left, they pick what the step brought back. |
| — | A Line takes a new vertex | Fixed | See finding 4. |

One more bug was found and fixed while testing. A Device with a table or a room drawn over it could not be clicked, because the Shape took the press. Now the Device wins.

## Frame timings (finding 14)

These are main-thread processing times for each event, from the Event Timing API, in milliseconds. "Before" is the merge base `6c11aec`. "After" is this branch. Each figure is from two runs of `perf.mjs`. The click rows are the steady state from `perf2.mjs`.

| Gesture | Before | After | Worst frame after |
|---|---|---|---|
| Release after moving a rectangle | 125–142 | 16–17 | 17 |
| Release after a resize | 53–55 | 10 | 17 |
| Click a Device (pointerdown) | 48–64 | 11–12 | 17 |
| Click on empty canvas | 48–56 | 10–12 | 17 |
| Release after a window select | 61–67 | 5 | 17 |
| Release after dragging a Device | 33–35 | 12–17 | 17 |
| Ctrl+Z | 77–78 | 15 | 17 |
| Ctrl+Shift+Z | 81–91 | 11 | 17 |

**Long tasks:** there were 1 to 3 per gesture before, of 54 to 144 ms. There are none after. The autosave was a separate 60 to 80 ms task about 280 ms after each edit, and it no longer shows up. Trackpad pan and pinch run at p50 17 ms and p95 17 ms.

**How it works:**

- The app is painted as a skeleton with named slots (`src/shell/paint-slots.ts`). When the skeleton and the bind-time inputs are unchanged, only the changed slots are swapped. The slots are: Shapes, Devices, text, markers, the resize layer, the properties body, history, toast, the readout, zoom and save state.
- The gestures that are already bound read the live Sheet and document (`updateDeskLive`), so they stay correct without binding again.
- The Device tags are laid out with every read before any write.

## Walk results

- **Desk (`walk-desk.mjs`):** 23 of 23 checks pass. This includes a reload after a nudge, which shows the lean save wrote the file.
- **Phone (`walk-phone.mjs`):** 8 of 8 checks pass.

## Screenshots

- `01-line-ghost-drag.png`: dragging a Line's ghost adds a vertex.
- `02-line-to-polyline.png`: a second vertex turns the Line into a Polyline.
- `03-stack-cycling.png`: "3 of 9 here".
- `04-multi-handles.png`: handles on a multi-selection.
- `05-move-shift-pills.png`: a move held to one axis, with its pills.
- `06-rotate-angle-pill.png`: a turn with its angle pill.
- `07-layers-open-same-zoom.png`: the zoom unchanged with a left panel open.
- `08-trackpad-pinch.png`: a trackpad pinch.
- `09-text-edited-again.png`: a text box opened for typing again.
- `10-phone-drag-device.png`: a Device dragged with a finger.
- `11-phone-pinch.png`: a pinch that picks nothing.
- `12-phone-double-tap-viewport.png`: a double-tap into Viewport mode.
- `13-phone-long-press.png`: a long press opening the menu.
- `14-schedule-open-while-editing.png`: the Schedule card open while the desk is edited.
