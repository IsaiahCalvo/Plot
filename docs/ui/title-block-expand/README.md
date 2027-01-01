# Title block mode: the blue edge and Expand

Isaiah's comment (2026-10-07): the blue box round the title block stood off it; turn the title block's own border blue instead, and give a way to see the title block big and level to type in, with the Sheet dimmed and blurred behind it. Rulings: `docs/spec/v2/typicals-decisions.md`, "Title block Expand".

Pictures from `scripts/title-block-expand-look.mjs` (before = the build at a259a0a):

- `before-mode-*.png`, `after-mode-*.png`: Title block mode, the old separate box and the new blue edge, with Expand on the strip.
- `before-edge-zoom-titleBlock.png`, `after-edge-zoom-titleBlock.png`: the company box's corner at 4x. The blue now sits on the title block's own edge. `*-edge-zoom-sheet.png` is the same corner out of the mode.
- `after-mid-vertical-*.png`: Expand 90 ms into its 280 ms flight, the title block turning level as it grows.
- `after-expanded-vertical-*.png`: the big copy, with the caret in the field he was in. Only the canvas dims and blurs.
- `after-mid-collapse-*.png`: Collapse on its way back.
- `after-mode-level-*.png`, `after-mid-level-*.png`, `after-expanded-level-*.png`: a test-only title block along the Sheet's foot (Plot has none yet; the picture says so). It rises with no turn.
- `after-look.jsonl`: what the look script measured: live typing both ways, Esc, a click on the dim, Collapse, Done, Ctrl Z, Undo and Redo, reload, no sideways page scroll at 390, and reduced motion.

Tests: `test/title-block-expand.test.ts` and `test/title-block-expand-walk.test.ts`.

## Zoom and the job number (2026-11-10)

Isaiah's comment on the big title block: "i want to be able to zoom into the title block when it is expanded just like we zoom into a viewport all the same ways (ex. two finger trackpad zoom)", and "i feel like i should be able to see the job number if one exists but not sure how to remove it if one doesn't exist".

**Zoom.** The big copy has a camera (`src/sheet/title-block-expand-zoom.ts`, the math; `title-block-expand-gestures.ts`, the gestures). It runs the desk's own code: `wheel.ts` for what a wheel event means and its rates, `zoom-glide.ts` for the glide, the ladder in `camera.ts` for Ctrl + and -, `pan-momentum.ts` for a drag let go.

- A two-finger scroll or a plain wheel pans. A pinch, or Ctrl/Cmd + wheel, zooms about the pointer. Ctrl/Cmd + and - step, Ctrl/Cmd 0 and 1 go back to the fit. The zoom menu beside the readout does the same, and the readout shows the card's zoom (100% is the fit). A middle-button drag pans.
- The floor is the fit: the whole title block already shows. The ceiling is the Viewport's 3.2 times, or the paper at 400% when the fit is small.
- An edge of the card may come in from the room's edge by half the room's short side, the desk's rule for the Sheet (`overscrollMargin`), so a zoom about the pointer keeps its spot at every corner. A zoom out that ends at the fit off the middle eases back to it.
- Tab to a field off the canvas pans it in, and typing keeps the caret in view.
- Space held and a drag pans, as on the desk (`space-pan.ts`), when no field has the keys. In a field Space types a space.
- Safari on a Mac sends a trackpad pinch as its own `gesturestart` / `gesturechange` / `gestureend` events, not as Ctrl + wheel. `safari-pinch.ts` turns them into the wheel pinch's steps for the big title block, the Sheet and a Viewport alike. The desk had no such handler before, so a pinch in Safari zoomed the whole page. Checked with made-up gesture events in Chromium; not yet on a real Safari.

**Job number.** Decision 7 stands: it prints under the address only when the job has one. In Title block mode the number is now a field. With none, the big copy shows the line in gray, "Job Number: None. Does not print."; it takes no room. Type a number and it prints on every Sheet and the cover; clear it and the line goes. The Title block panel has the same field under the address. A number too long for its one line is refused where it is typed: the old one stays and a tip says why (`jobNumberProblem`, also checked by `plot front set`).

**Once a letter is refused, the job number is full.** The fit is measured in the letters' own widths, so a narrow letter typed after a refused wide one still fit, and "JOB-NUMBER" came out "JOB-NU-". Now nothing more goes in until some is deleted.

**Cells that cannot be typed answer a double-click** (walk of the test site, 2026-11-10). `title-block-computed.ts`: Sheet in Set and Drawing Number say Plot works them out and open the Sheets list; Drawing Size opens Project settings on Paper; Drawing Scale opens the zoom menu, where the scale is calibrated or picked. Each says so in a tip at the cell, from the Sheet (the same double-click enters the mode) and in the mode, on the big copy too. For Record is a stamp with no size while it is off, so its cell is the Revision head: a double-click there from the Sheet enters the mode and says "Double-click again to stamp this Sheet For Record"; in the mode it turns the stamp on or off. A double-click on the stamp itself used to press it twice and change nothing; it is one press now. The tip keeps clear of what the double-click opened: under the cell first, then above, left or right of it, and with no clear side it does not show (`sayAtField`'s `clearOf`, field-guard.ts). Test: `test/title-block-computed-walk.test.ts`.

Tests: `test/title-block-expand-zoom.test.ts`, `test/title-block-job-number.test.ts`, and the browser walk `test/title-block-zoom-walk.test.ts` (real wheel events).
