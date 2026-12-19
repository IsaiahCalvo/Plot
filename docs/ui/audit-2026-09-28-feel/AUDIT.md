# Plot feel audit, 2026-09-28

Hands-on pass of every gesture, key and mode on branch `claude/gallant-brahmagupta-12ilw6`, run against a temp copy of the Woodland Park Library job. Chromium via Playwright at 1440x900 (mouse, plus wheel and Ctrl-wheel for a trackpad) and 390x844 (CDP touch events). All probe scripts are `p*.mjs` in this folder. Their output is quoted below. Timings come from the Event Timing API and a rAF frame counter.

References: Rayon (`docs/research/rayon-live-study.md` sections 5 to 7), Survey (`/home/user/survey`), draw.io, LibreCAD/AutoCAD, and LibreOffice Calc/Excel for the Schedules card.

Another builder is already fixing wheel/zoom consistency, leaving Viewport mode, and vertex editing. Those areas get one short list at the end (section C). Findings that touch them are marked **overlap**.

## A. Findings, worst first

### 1. P0. After you place a text box or callout, you can never edit its text again
- **What I did:** Placed a text box ("MDF ROOM"). Double-clicked it, both unselected and selected. Pressed Enter and F2 with it selected. Looked in the right panel and the right-click menu.
- **What happened:** Nothing opens. The panel has X,Y, W,H, Stroke and Dash but no text field. The context menu has no "Edit text". The only way to fix a typo is to delete the box and draw it again. (`p7-text-selected.png`)
- **Why:** `desk-tools.ts:526` opens the editor only when `event.detail >= 2` on **pointerdown**. For pointer events Chrome always sets `detail` to 0. The trace in `p8.mjs` shows `pointerdown d=0` twice, with no `mousedown`, `click` or `dblclick`, because the pointerdown handler calls `preventDefault()` and that suppresses the compatibility mouse events. This branch is dead code.
- **Survey:** Survey hit the same wall and wrote it up in `src/utils/doubleTapEditEntry.js`. It pairs two **pointerup** events on the same object within 350 ms and 6 px (12 px for touch), which works for mouse, pen and touch. `src/components/TextEditOverlay.jsx` then edits in place in a contentEditable laid over the glyphs. **Rayon, draw.io and Visio** all edit text in place on double-click, and draw.io and Visio also use F2 or Enter.
- **Fix:** Port Survey's pointerup pair recogniser. Open an in-place editor on double-click, Enter or F2 on a selected text box or callout. Add "Edit text" to the context menu and a Text field to the Selection panel.

### 2. P0 (phone). Dragging a selected Device with a finger also pans the plan, so the Device moves twice as far as the finger
- **What I did:** At 390x844 I tapped C-1-02, then dragged it 60 x 40 px with one finger (`p20.mjs`).
- **What happened:** On screen the Device moved 120 x 80 px. The desk scroll changed by -60/-40 during the same gesture, so the finger dragged the Device and panned the desk at once. The whole plan slides under your finger. Dragging an *unselected* Device does nothing: no pan and no move.
- **Survey / Rayon:** A drag that starts on a selected object moves only that object. Survey's viewer claims the gesture (preventDefault plus capture) before the scroller sees it.
- **Fix:** Set `touch-action: none` on `[data-device-id]`, the handles and selected shapes. Call `setPointerCapture` on pointerdown. Cancel the desk's own touch pan when the hit is a selected item. Let an unselected Device drag with a touch-and-hold, or on the first drag the way desktop does.

### 3. P1. Letter keys switch tools in the middle of a command, and multi-letter commands cannot be typed
- **What I did:** (a) With Text box armed, I clicked the first corner and typed `MDF ROOM`. (b) With nothing armed, I typed `ro`, `mi` and `co` the AutoCAD way, as the tooltips advertise ("Rotate Ctrl K RO").
- **What happened:** (a) Each letter armed a tool (M Move, D Dimension, F Fillet, R Rectangle, O Offset). The text box in progress was silently thrown away and I ended up in Move. (b) `ro` armed Rectangle, then Offset. `mi` armed Move, then opened the command line with "i". Aliases only work after Ctrl+K, and the tooltip literally reads "Ctrl K CO".
- **Rayon (section 7.1):** Typing on the canvas opens the command line with live matches, and **Space or Enter runs the top match**. In a command, typed digits go to the argument pill. AutoCAD and LibreCAD behave the same way: letters build a command name, and Space or Enter runs it.
- **Fix:** Typing a letter opens the command line with that letter in it. It does not arm anything. An exact single-letter match runs on Space or Enter, or after a 300 ms pause if you want to keep the one-key feel. While a draw is in progress, send letters to the command line and never throw away the draw without an explicit Esc. Rewrite the tooltips to say "RO", not "Ctrl K RO".

### 4. P1 (**overlap**, grips). A click with no movement writes an undo step, and grabbing a selected line's middle bends it instead of moving it
- **What I did:** Selected the diagonal line, then clicked its middle without moving (`p18.mjs`). Clicked an end grip without moving. Dragged the middle of the selected line by 20 px.
- **What happened:** The zero-move clicks wrote "Undo Bend Shape" and "Undo Drag Shape end", and the path `d` did not change. The 20 px drag bent the line; it did not move it. Because the bend diamond sits exactly on the midpoint, where people grab a line, a double-click on a line also leaves a phantom "Bend Shape" step (`p3.mjs`, `p4.mjs`).
- **Survey:** `src/PDFViewer.jsx:3814` uses `QUICK_CLICK_PX = 4`: under 4 px of travel is a click, never an edit. **AutoCAD:** the midpoint grip of a line *moves* the line. **Rayon:** press and drag on a selected object moves it.
- **Fix:** Add a 4 px drag threshold before any grip gesture starts. Skip `applyTracked` when the geometry did not change. Put the bend grip off the line, or behind Alt or Ctrl, and make a drag on the line body move it.

### 5. P1. Text entry is a modal dialog that fights the keyboard
- **What I did:** Text box: two clicks, then the dialog "Free text in the Viewport. This is not a numbered Note." I typed, pressed Enter, pressed Ctrl+Enter, pressed Tab five times, then pressed Esc.
- **What happened:** Enter adds a newline. Ctrl+Enter does nothing. You must mouse over to **Place**. Tab walks out of the `aria-modal` dialog into the Menu and Sheets buttons behind it (`BUTTON(in), BUTTON(in), BODY(OUT), Menu(OUT), Sheets(OUT)`). Esc throws the typing away. (`p7-text-dialog.png`)
- **Survey:** `TextEditOverlay.jsx:784-803` says **Esc commits and keeps what you typed**, a click outside commits, and there is a tick/cross pair under the box. **Rayon and draw.io:** text is typed in place on the canvas, and Esc or a click outside commits.
- **Fix:** Replace the dialog with the in-place editor from finding 1. Until then: Ctrl+Enter places, Tab is trapped inside the dialog, and Esc on non-empty text asks or keeps.

### 6. P1. The Schedules card is a form, not a grid
- **What I did:** Opened the Camera Schedule. Typed in Description, then pressed Tab, Enter and the arrow keys. Pasted a 3-row by 2-column block copied from Excel. Clicked the column headers. Pressed Ctrl+Z. Pressed Enter on a Tag cell. Clicked the canvas (`p12.mjs`, `p13.mjs`).
- **What happened:**
  - Enter commits, then sends focus to `BODY`. It does not move down.
  - Tab from Description lands on the next row's **Tag button**. Each row takes three Tab stops (Tag button, Type select, Description).
  - The arrow keys do nothing.
  - The paste put `A1\tB1 A2\tB2 A3\tB3` into one cell (`p13-paste.png`).
  - The headers are plain text: no sort.
  - Ctrl+Z undid the edit **and closed the card**.
  - Enter on a Tag cell selects the Device on the canvas and closes the card.
  - Clicking the canvas also closes the card.
- **Calc/Excel:** Enter moves down, Tab moves right, and the arrow keys move between cells. Typing on a selected cell replaces its value. A multi-cell paste fills a block. Clicking a header sorts. Undo leaves the sheet open.
- **Fix:** Put a roving-tabindex grid over the table.
  - Arrows, Tab and Enter move between editable cells. Tag cells are skipped for Tab and still reachable by click.
  - On paste, split the text on `\n` and `\t` and write one tracked action for the whole block.
  - Add sort on the header buttons.
  - Keep the card open across undo and redo, and when the canvas takes focus. Close it only with its X or Esc.

### 7. P1. Selection-panel number fields throw focus to the canvas and silently drop input
- **What I did:** Selected a rectangle. Typed W = 6 and pressed Tab. Typed H = 5 and pressed Enter. Typed X = `20+2` and `2'` (`p24.mjs`).
- **What happened:**
  - Tab from W commits, but focus lands on `DIV.desk`, not H. The full `render()` rebuilt the panel.
  - `20+2` and `2'` are thrown away with no message, and the field snaps back to 24.69.
  - Typing 50 gives a "Shape is too large" toast and resets the field.
  - The fields only take decimal inches, but the drafter thinks in 10'-6".
- **Rayon:** X,Y and W,H take units (the pills accept distances in feet and inches), and Tab walks the fields. **Survey:** `src/components/RotationInputField.jsx` keeps focus and gives inline validation.
- **Fix:** Before re-render, save which field has focus (`data-pp-edit` key plus the caret), and restore it after. Parse feet-inches and simple arithmetic with the same parser as the command pills. Show an inline red message, not a silent revert.

### 8. P1 (**overlap**, Viewport). In Viewport mode a left-drag on empty plan pans, so there is no window select, and the pan is saved as "Nudge Underlay"
- **What I did:** Double-clicked into Viewport mode and dragged across empty floor plan. Then pressed Esc (`p15.mjs`, `p16.mjs`).
- **What happened:** The drag moved the plan inside the frame (Underlay at x 161 → 261). No marquee appeared. Esc then wrote **"Undo Nudge Underlay"** and a "Saved Underlay" toast. Just looking around changes the printed sheet, and it lands in the undo history under the name of a different action.
- **Rayon and AutoCAD:** A left-drag on empty space is a window or crossing select in every mode. Pan is the middle button, Space-drag, or a two-finger scroll.
- **Fix:** Make left-drag on empty space a marquee in Viewport mode too. Keep pan on the middle button, Space, and wheel/trackpad. Label the history step "Frame the plan" so the user can see what changed.

### 9. P2. A multi-selection has no handles
- **What I did:** Shift-clicked two shapes, and also used Ctrl+A.
- **What happened:** One thin bounding box appears with 0 handles. You cannot scale or rotate the group, only Align in the panel (`p5-multi.png`).
- **Rayon (section 6):** "Multi-selection shows one bbox around all" with the same 8 white corner handles. **draw.io:** group resize and rotate from the bbox.
- **Fix:** Draw the standard 8 handles plus rotate zones on the union bbox. Apply the transform to each item as one tracked action.

### 10. P2. Stacked Devices cannot be reached
- **What I did:** Nine Cameras sit on the same point near C-1-03. I clicked the stack three times, then Alt-clicked it.
- **What happened:** It picked `2a71ae…` every time. Nothing cycles.
- **draw.io:** Alt+click selects the item behind. **Visio:** Tab cycles through the shapes under the pointer. **AutoCAD:** Shift+Space selection cycling.
- **Fix:** A repeat click on the same spot within about 2 px (or Alt+click) cycles through the hits at that point. Show "1 of 9" in the status strip.

### 11. P2. The arrow keys pan the desk instead of nudging the selection
- **What I did:** Selected C-1-02 and pressed → and Shift+→ (`p9.mjs`).
- **What happened:** The whole desk scrolled 40 px. The Device did not move, and no undo step was written.
- **Rayon, draw.io, Visio:** The arrows nudge the selection (Shift for a larger step). They pan only when nothing is selected.
- **Fix:** With a selection, arrows move it 1 screen pixel (Shift for 10) as one tracked action per key burst. With nothing selected, keep the pan.

### 12. P2. Title block typing writes one undo step per letter
- **What I did:** In Title block mode I typed `ABCDE` into the Drawing Title, pressed Esc, then undid (`p22.mjs`).
- **What happened:** It took five Ctrl+Z presses to remove the five letters.
- **Calc, Word, Survey:** One edit session is one undo step.
- **Fix:** Merge `edit title block` actions for the same field until blur, Esc or a 1 s pause. The existing `CheckpointPolicy` `skip` then `normal` pattern fits this.

### 13. P2. Opening any left panel changes the zoom
- **What I did:** Clicked Layers, Stencil or Schedules in the rail.
- **What happened:** The zoom went from 31% to 24% and the sheet jumped. Closing the panel jumps it back (`p14.mjs`).
- **Rayon (section 5):** The left panel opens and swaps **instantly**, and the canvas camera does not change.
- **Fix:** Keep the zoom and the world point at the centre of the view when the canvas width changes. Refit only on Ctrl+0.

### 14. P2. Every commit re-renders the whole app, so there is a 50 to 90 ms hitch on release
- **Measured (`p26.mjs`, Event Timing processing time):**

| Gesture | Main-thread time |
|---|---|
| pointerup after moving a rectangle | 89 ms |
| pointerup after a resize | 51 ms |
| pointerup after a window select | 48 ms |
| pointerdown on a Device | 60 ms |
| Ctrl+Z | 71 ms |

  Click to handles painted takes 53 to 78 ms (`p17.mjs`). The drag frames themselves are fine: p50 17 ms, about 20 ms per Device move step. But there is one long task at the start of a drag (256 ms in `p4.mjs`), and pointerenter fires about 4 times per move step, which means DOM under the cursor is being replaced. There are 1,845 DOM nodes.
- **Rayon:** Selecting and dropping are instant. Rayon renders to a canvas and only touches the chrome.
- **Fix:** Use `repaintShapeLayers` (already used for the `skip` policy) on release too. Re-render only the panel and the status strip, not `#app.innerHTML`.

### 15. P2 (phone). Pinch zoom also changes the selection, and double-tap does nothing
- **What I did:** At 390x844, two-finger pinch (`p19.mjs`), then double-tapped the plan.
- **What happened:** The zoom went from 24% to 48%, which is right. But the pinch also **selected two Devices** under the fingers. The double-tap did not enter Viewport mode.
- **Survey:** `doubleTapEditEntry.js` pairs touch taps with a 12 px slop, and a second finger cancels the tap.
- **Fix:** When a second pointer arrives, cancel any pending tap or marquee and don't select. Recognise double-tap from pointerup pairs, as in finding 1.

### 16. P2. Drag modifiers and readouts are missing
- **What I did:** Moved a rectangle with Shift held after pressing down. Rotated a rectangle from its corner rotate zone (`p17.mjs`).
- **What happened:**
  - Shift did not lock the move to an axis: the mouse moved +79/+20 and the shape moved +79/+22.
  - Rotating shows no angle pill, and the cursor turns into a custom rotate icon, which is fine.
  - On a shape's stroke the cursor stays the default arrow, not a move cursor.
- **Rayon (section 6):** The move preview has distance and angle pills and magenta smart guides. **draw.io:** Shift locks the axis while dragging. **AutoCAD:** ortho. Plot's own spec snaps at 15° with Shift.
- **Fix:** Read `event.shiftKey` on every pointermove, not only at press. Add the angle pill to rotate, snapping to 15° with Shift. Show a `move` cursor over selectable strokes.

### 17. P2. A few commands don't finish or prompt the way the dock says
- **Polyline:** A double-click on the last point does not finish it. It is still "Set another point" and needs Enter (`p25.mjs`). draw.io, Visio and Bluebeam finish on double-click.
- **Callout:** The prompt stays "Set the first point" through all three clicks (`p7.mjs`). Rayon's prompts advance: "Set start point" → "Set end point" → "Place".
- **Enter with nothing typed** does not repeat the last command. Space does. In AutoCAD and LibreCAD, Enter and Space both repeat.
- **Fix:** Finish on a pointerup double-click pair and drop the duplicate vertex. Drive the prompt from the draw-session step. Map an empty Enter to the same repeat as Space.

### 18. P2. Clicking the grey desk off the paper does not deselect
- **What I did:** Selected a shape, then clicked the grey area below the sheet at (1000, 800).
- **What happened:** It stayed selected. A click on empty space *inside* the Viewport does deselect.
- **Rayon, draw.io, Survey:** Any click on empty canvas clears the selection.
- **Fix:** Treat a pointerup on the desk background (no hit, under 4 px of travel) as clear selection.

### 19. P3. Small things that add up
- **Ctrl+D does nothing.** draw.io and Visio duplicate with it. A second Ctrl+V without moving the mouse stacks an exact copy on top. draw.io offsets repeat pastes by 10 px.
- **Shift+Z zooms to 511%** on one Device. A small object needs a zoom ceiling or padding (for example the fit-to-screen zoom × 4).
- **Toasts for routine edits:** "Drew a Rectangle", "Moved the Device", "Pasted", "Updated Shapes", "Saved Shape". Rayon shows no toast for normal edits. The Saved dot already says it. Keep toasts for errors and for things you can't see.
- **Deleting a Device always opens a modal** (Renumber / Leave a gap), even though it says "Plot remembers your choice". Once the choice is remembered, delete right away, make it undoable, and put the choice in a toast action.
- **A layer row does not rename on double-click.** Rayon renames in place.
- **The Title block fields are 9 px wide targets** because the text is rotated 90°. Clicking the right one takes aim. Consider editing rotated fields in a horizontal popover.

## B. What already feels right (keep it)
- Esc during a drag puts the shape back and cancels. Esc clears the selection. Esc leaves Title block mode.
- Window (left to right, solid) and crossing (right to left, dotted) follow the AutoCAD rule and pick correctly.
- Hover turns a stroke blue (`#3b82f6`), as in Rayon.
- A rectangle draws by click-click *or* by drag. In Once mode, it drops back to Select with the new shape selected.
- Space repeats the last command (Circle came back with its option pills).
- Ctrl+K opens the command line. Arrow keys move the highlight. Esc returns focus to the desk.
- Undo and redo tooltips name the step ("Undo Resize Shape"). Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y all work.
- A Stencil drag shows a ghost Block on the canvas. A Libraries card places on click, and "R turns it".
- Tooltips wait about 700 ms, then show instantly between neighbours, exactly Rayon's timing.
- Device drag frames average about 17 ms. Trackpad two-finger scroll pans smoothly (p95 17 ms, no long tasks).
- On the phone, a long press opens the context menu, and one-finger drag on empty space pans correctly.

## C. Already with the other builder (listed only)
- A plain mouse wheel scrolls; it does not zoom. Rayon zooms ×1.667 per 100 px notch at the cursor.
- Ctrl-wheel or pinch is far too sensitive: 10 events of deltaY -8 (80 px in total) took 31% → 97%, which is ×3.1. Rayon would give about ×1.5.
- Leaving Viewport mode: see finding 8 for the pan being saved as "Nudge Underlay".
- Vertex editing: see finding 4 for the zero-move grip commits and the midpoint bend grip.

## Screenshots
`p4-rect-rubber.png` rectangle rubber band · `p5-multi.png` multi-select with no handles · `p5-window.png` / `p5-crossing.png` · `p6-text-after-click.png` text box waiting for a corner · `p7-text-dialog.png` modal text entry · `p7-text-selected.png` no text field in the panel · `p7-callout.png` · `p9-delete-prompt.png` · `p10-rc-line.png` context menu · `p11-ctrlk.png` command line · `p13-paste.png` Excel paste in one cell · `p14-stencil-dragging.png` drag ghost · `p15-tb-mode.png` Title block mode · `p16-vp-drag-empty-after.png` plan panned by a left drag · `p17-rotating.png` rotate with no angle pill · `p19-*.png` phone.
