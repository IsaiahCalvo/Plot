# Version 2 desk — integration report

Branch `v2/integrate`, off `main` at the foundation commit `02aad24`, merged
fast-forward back into `main`.

## What merged

Four branches, in the order `docs/ui/build-plan-v2.md` gives, each a real merge:

| Branch | Tip merged | What it brought |
| --- | --- | --- |
| `v2/title-block` | `71a3a29` | In-place title block edit, `titleBlockCameraPolicy = "hold"` |
| `v2/desk` | `3b6b463` | Graphite desk, overlay scrollbars, camera and zoom, `bindUnderlay` moved to `desk-underlay.ts` |
| `v2/drawing` | `bef2b1d` | Survey drawing model: drag-out gestures, handles, arrowheads, marquee, one gesture one undo |
| `v2/chrome` | `dab364c` | Title bar, tool bar, Stencil rail, right rail, status strip, phone bar |

One conflict, `src/sheet/desk-tools.ts`, exactly where the plan said it would
be: W2 had taken the Underlay block out and W3 had rewritten everything around
it. Resolved by keeping W3's gesture code and W2's removal — the Underlay work
lives in `desk-underlay.ts` now, and nothing imports it from two places.

The four frozen files — `src/main.ts`, `src/shell/contracts.ts`,
`src/styles/tokens.css`, `src/document/model.ts` — were written here from the
builders' requested diffs rather than merged.

## Integration requests

### W1 — chrome

| Request | Status |
| --- | --- |
| 1. Fill the history slot | Done. `historyFacts.provide(documentHistory)`; the undo and redo buttons read the real stack and carry the action name in their tooltip. |
| 2. Render the Stencil inside the frame | Done. The Stencil is a rail pane in the frame, not a floating panel. |
| 3. Call the chrome's bind step by name | Done. `bindChrome` runs from `render()`; `history-slot.ts` was deleted as dead. |
| 4. Three slots the chrome renders but cannot implement | Done for `armTool`, `selectItems`, `setSnap` and `setArrowheads`. `renameDevice` stays unprovided — see "Still not wired". |
| 5. Delete the version 1 phone overrides | Done. `responsive.css` was rewritten on the 767 px breakpoint with no version 1 selectors left. |
| 6. Drop the version 1 stack rules from `desk.css` | Done. |
| 7. Re-fit when a rail drawer opens | Done. The chrome publishes `plot:desk-inset` with left, right and bottom; `api.refit()` re-fits only when the camera is still `fitted`, so an explicit zoom is never fought. |
| 8. A press on the chrome is not a press on the desk | Done. `CHROME_SURFACES` is in the desk's ignore list. |

### W2 — desk

| Request | Status |
| --- | --- |
| 1. The rest of the Underlay code in `desk-tools.ts` | Done as part of the conflict resolution. |
| 2. On a phone the open rails cover the desk instead of shrinking it | Done. Below 768 the rails and drawers publish a `bottom` inset and close on a tool pick, and the walk's phone *4 Marker* and *4 Delete prompt* steps pass again. |
| 3. W4's `hold` flip | Done. Entering Title block mode moves the camera by nothing; `hold` is read in `startCamera`. |
| 4. `base.css` still defines the version 1 colour names | Done. The dead vars are gone and their uses point at the tokens. |

### W3 — drawing

| Request | Status |
| --- | --- |
| 1. Four Shape actions in `model.ts` | Done. `moveShapes`, `resizeShape`, `rotateShape` and `setShapeEnd`, with the switch cases W3 wrote and undo labels in `history.ts`. |
| 2. Call the two new binders from `desk.ts` | Done. `bindDrawGestures` and `bindShapeEditing` are bound per render and torn down on the next one. The version 1 click-click draw path is gone. |
| 3. Publish `selection`, consume `activeTool` | Done. |

### W4 — title block

| Request | Status |
| --- | --- |
| 1. Render the commit bridge outside the title strip | Done. |
| 2. A way to leave Title block mode | Done. `Esc` and a double-click off the strip both leave, and neither moves the camera. |
| 3. The Viewport's one-gesture rule at 390 | Done; the phone draws with one drag. |
| 4. A field-level warning in the status strip | Done. |

## Bugs found by hand and fixed

**A drag flung the shape across the sheet.** The worst one, and it was mine to
find: dragging a shape's body moved it roughly five times as far as the pointer
went, or the wrong way. Two causes, stacked. The press reported the new
selection before it armed the drag, so the full repaint that selection triggers
happened underneath a live gesture — the rest of the drag then measured against
a desk that was no longer on the page, reading a viewport at 0,0 and the zoom
from before the repaint. And the move read the *snapped* cursor, so the shape
also teleported to whatever endpoint the pointer passed near. Fixed by arming
the drag before reporting the selection, repainting only the Shape layers while
a pointer is holding one, and reading raw pointer travel for a move and a turn.
Spec 87 puts snap on new points — an endpoint, a bend, a resized corner — not on
how far a shape travelled. A 60 px drag now moves 60 px.

**A cancelled gesture stayed cancelled halfway.** `Esc` mid-drag left the shape
where the drag had dropped it, because live frames are written to the document
rather than transformed on screen. `onEditStart` now takes a copy and
`onEditCancel` puts it back, on the desk and on the phone.

**Redo left him on an empty desk.** Undoing back past the first Sheet left
`selectedSheetId` pointing at a Sheet that no longer existed, and redo did not
bring him back to it — the desk stayed empty and the next action threw "Sheet B1
is not in this Project". `syncSelectedSheet()` now runs after every undo and
redo and opens the Sheet the stack put back.

**A stale desk could still be listening.** A repaint under a drag used to leave
the old desk's handlers armed. `onMove` now drops the gesture if its Viewport is
off the page, rather than writing arithmetic nobody can trust.

**The camera reset for one frame.** `startCamera` deferred to
`requestAnimationFrame`, which showed the paper in the corner for a frame and
handed the second half of a double-click a desk that had moved under it. It runs
synchronously now and only waits a frame when the layout has no size yet.

## Still not wired, and why

- **The right rail's Device Tag field** is read-only, with the tooltip "Rename a
  Device on the plan. A rail edit lands with the Device actions." Tags are
  generated from Series, building floor and sequence; there is no rename action
  in the model to call, and inventing one is not an integration decision. The
  `renameDevice` slot stays declared and unprovided for whoever writes it.
- **The rail's other read-only fields** — Block, Category, Series, Layer, X, Y,
  Size, Cable, Typical, and the Underlay's File — each say in a tooltip where
  that value is changed instead of pretending to be an input. Cable and Typical
  say plainly that they are reserved and not authored in version 1.
- Nothing else is disabled. Every control in the audit inventory is reachable at
  1440 and at 390: 108 audit rows, no failures.

## Tests

| Suite | Result |
| --- | --- |
| `npx tsc --noEmit` | clean |
| `npm test` | 340 tests, 24 files, all passing |
| `npm run build` | builds |
| `npm run test:walk` | 108 steps, 0 failures, desktop and phone |
| `npm run test:audit` | 108 rows, 0 failures |
| Impeccable detector on `src/styles` and `src/shell` | 0 anti-patterns (24 advisory notes, all drawing-ink colours and the 1 px title block hairline) |

By-hand QA is in `.scratch/qa-desktop.mjs`, `.scratch/qa-desk-view.mjs` and
`.scratch/qa-phone.mjs`: 16, 15 and 12 checks, all passing. They cover the full
desktop path — new job, sheet, four shapes by drag, select, move, resize,
rotate, endpoint drag, marquee, delete, undo and redo through every step, a
Stencil block, the title block, the zoom control, both overlay scrollbars, both
rails, save and reopen — and the phone path at 390×844, including a refresh
mid-edit and a resize across every breakpoint with a shape selected.

The title block measurement Isaiah asked for: after a double-click in, typing,
and a double-click out, all 34 painted values held their bounding box to the
pixel and `scrollLeft`, `scrollTop` and zoom came back 366, 285 and 25% — the
same three numbers they went in with.

Screenshots: `qa-desktop-shapes.png`, `qa-desktop-view.png`,
`qa-phone-title-block.png`.

## Final SHA

`main` was fast-forwarded to `v2/integrate` at `6ab998b`, which is the tip of
everything above. Recording that SHA here is itself one more commit on top of it.
The four worktrees and their branches are left where they were.

## What I would fix next

Three things are awkward to use rather than broken:

1. The rotate handle sits directly above a shape's top edge. At Fit sheet, which
   is 25% on a 1440 desk, they are a few pixels apart, so a press aimed at the
   top edge of a rectangle turns it instead of moving it. Nudging the handle
   further out, or growing its hit target away from the shape, would settle it.
2. A hollow shape is only selectable on its stroke, and at 25% that stroke is
   about two pixels wide. Clicking the middle of a rectangle selects nothing.
   The behaviour matches AutoCAD, but the fat transparent hit stroke needs a
   floor in screen pixels rather than paper units so it stays grabbable when the
   sheet is small.
3. On the phone the Draw drawer covers the middle of the sheet while he is
   choosing a tool, and the File drawer covers 505 of 844 px. Both close when he
   picks something, so nothing is trapped, but he cannot see the part of the
   paper he is about to draw on while he chooses.

## Polish (2026-09-18)

Those three, plus the audit P0s, are done on `v2/polish`. See
`docs/ui/build-v2/polish/PROGRESS.md`. Handles hold 7 / 24×6 / 11 screen px at
Fit sheet. A Device has four corner squares. A hollow rect's middle selects it.
Zoom `−` / `+`, `Ctrl+1` and `Ctrl+A` work. The split face matches the status
strip. Phone drawers stay out of the top 40% of a 390×844 viewport.
