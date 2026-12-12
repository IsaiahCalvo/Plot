# Survey's interaction model, and what Plot copied

Isaiah likes how Survey (`Kal-Voe/Survey`, checked out at `/home/user/survey`) behaves. This note records what Survey does for the wheel, for leaving an edit, and for editing a shape's points, with file references. Where Survey has nothing, it names the open-source tool Plot copied instead.

## Wheel, pinch and pan

Survey has one rule, and it holds everywhere on the page.

- **A plain wheel or a two-finger trackpad scroll pans.** `onWheel` in `src/components/PdfjsViewerContainer.jsx` (about line 1700) returns at once unless Ctrl or Cmd is held (`if (!(e.ctrlKey || e.metaKey)) return;`). The browser then scrolls its native scroller on both axes. Shift+wheel goes sideways for free.
- **A pinch, or Ctrl/Cmd + wheel, zooms about the cursor.** The browser reports a trackpad pinch as a wheel event with `ctrlKey` set. The same handler calls `preventDefault` and computes the new scale with `getWheelZoomScale` in `src/utils/pdfZoomMath.js`.
- **Rates.** A pixel-mode delta under 50 px is a trackpad stream. It zooms by `exp(-delta * 0.0029)`, so the same travel gives the same zoom whatever the chunk size. A line-mode or larger delta is a mouse notch, and each notch zooms ×1.3 (`WHEEL_NOTCH_STEP_FACTOR`). The first tick of a gesture fixes which of the two it is (`gestureRef.current.regime`), and the gesture settles 110 ms after the last tick (`SETTLE_MS`, line 75).
- **Scrollbar rails** hand a Ctrl+wheel back to the scroller (`forwardRailWheel`, about line 685). A rail therefore never becomes a place where the wheel means something else.
- **Touch.** One finger pans (`mobileTouchRef` mode `pan`, about line 2265). Two fingers pinch-zoom about their centre and pan with it (mode `pinch`, about line 2230). A second finger turns a pan into a pinch and never commits anything.
- **Space** held turns any tool into pan (about line 1756).

**Plot's rule** (`src/sheet/wheel.ts`) is the same: plain wheel or scroll pans, pinch or Ctrl/Cmd + wheel zooms, with Survey's rates and regime lock. It holds inside and outside the Viewport frame, in Sheet, Viewport and Title block mode, and on the phone. Plot keeps two cameras, but only one of them moves in any mode:

- In Sheet and Title block mode, the sheet camera moves. It is the desk's native scroller, as in Survey.
- In Viewport mode, the sheet is frozen and every gesture moves the plan camera. That covers wheel, pinch, drag-pan, and a finger on the graphite (`.desk.is-plan-camera { touch-action: none }`).

A live Sheet View no longer zooms on a plain wheel either.

## Leaving an edit

In Survey, a double-click on a shape starts its `bbox` edit state (`editingAnnotationEditType`). That state ends through `onRequestExitEdit` when the shape is deselected by a click on empty space or on another shape, and when Escape is pressed. See `src/components/SVGAnnotationLayer.jsx`, lines 368–380 and 1335–1360.

Plot does the same for its two modes. Viewport mode and Title block mode end on:

- Done;
- Esc;
- a **click** on the paper or the desk outside the frame or strip;
- a double-click there (its first click already leaves).

It is a click and not a press. A drag that starts inside and ends outside does not leave, and neither does a pan or a pinch. The code is in `src/sheet/desk.ts` (the `leavePress` pointerdown/pointerup pair) and `src/sheet/title-block-fields.ts` (`onPointerDown` / `onPointerUp`).

## Editing a shape's points

**What Survey has:**

- A single click on a polygon or polyline shows a dot on every vertex, and the dots are the only grabbers. A double-click swaps them for the uniform box that scales and rotates the shape (`polyInBboxMode`, `SVGAnnotationLayer.jsx` about lines 6531–6640). The two sets never show together.
- Each dot has an invisible hit pad: 32 px on a mouse, 44 pt on a finger. The pad shrinks when two corners sit closer than a full pad, so the nearer corner wins (`resolveHandleHitPadPageSize`, `src/utils/handleHitPad.js`).
- A drag on handle `vertex-N` moves one point (`useSVGInteraction.js` about line 4550 sets it up; the move itself is about line 2071, using `movePolyVertexPoints` in `src/utils/polyDraft.js`).
- A Line has two endpoint handles and a midpoint curvature handle (`SVGAnnotationLayer.jsx` about lines 6384–6512).
- Survey has **no add-vertex and no remove-vertex**.

**What Plot copied from draw.io** (mxGraph's `mxEdgeHandler` waypoints and its "add waypoint" ghost handles):

- A grip on every vertex, square in Rayon's style.
- A paler half-size ghost grip on the middle of every side. A click on a ghost adds a vertex there; a drag on it adds the vertex and moves it.
- Delete or Backspace on the picked vertex removes it, and so do Alt-click and a double-click on a grip. A shape never goes below its minimum: 2 points for an open run, 3 for a closed ring.
- LibreCAD and AutoCAD grips hold still under the cursor. The press offset is carried through the whole drag, the edited shape is left out of snapping, and nothing is written until the pointer has really moved. Shift locks the side to 15° from the neighbouring vertex.
- One edit is one undo step: live frames are written with `skip` and the release with `normal`.

**Where this lives in Plot:**

- The model is `src/document/vertex-edit.ts`, run through the `editShapeVertex` action.
- Grips are drawn by `src/sheet/handles.ts` (`handlesForShape`) and `src/sheet/draw-ui.ts`.
- Gestures are in `bindShapeEditing` in `src/sheet/desk-tools.ts`, `src/sheet/grip-drag.ts` and `src/sheet/grip-state.ts`.

**Which shapes get which grips:**

- Polyline, polygon, Zone and Cloud get vertex grips and ghosts. A box Cloud becomes a ring Cloud on its first corner drag.
- A Callout gets a grip on its tip. A Dimension gets grips on its two ends, and a dragged end drops that end's tie.
- Line and Arrow take draw.io's edge waypoints (feel audit 4). They keep their end grips, and a pale ghost sits on the middle of each side. A drag on a ghost adds a vertex there. The first vertex is the bend point (`mid`, the same point Survey's midpoint handle moved). A Line given a second vertex becomes a Polyline. An Arrow keeps one, because a Polyline has no heads. A click on a ghost adds nothing, and the rest of the stroke moves the Line. The bend point has a vertex grip, and Alt-click or a double-click on it straightens the Line.
- A Wall keeps its two end grips. Wall neighbours follow a dragged end.
- Every grip waits for 4 px of travel before it writes anything (Survey's `QUICK_CLICK_PX`), so a click on a grip is never an undo step.
- Double-click a picked polyline, polygon, Zone, Cloud or Callout to swap to its box handles, as in Survey.
- Rectangle and Circle keep box handles. A circle now resizes round from its anchored corner.

## Bugs found on the way

- **Double-clicks were never detected on a press.** Chrome reports `detail` 0 on every `pointerdown`, so each `event.detail >= 2` test on a press never fired. A double-click could not finish a Polyline. `src/sheet/press-count.ts` now counts presses itself.
- **Resizing grew the shape by its stroke pad on the first move.** The handles sit on the padded box, but the resize fitted the bare geometry onto it. The pad is now taken back off.
- **A click on the plan (the Underlay) never cleared the pick.** It does now. A drag on the plan still nudges the Underlay.
- **On a phone, a finger in Viewport mode moved the architect's Underlay.** It now pans the plan.
