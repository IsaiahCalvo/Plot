# Selection handles: resize, rotate, and the anchor pin

Isaiah, 2026-10-07, on the resize handles of a picked sheet object: copy how Survey does resize and rotate handles, add Visio's quick way to move the anchor for turning and resizing, take draw.io's built model if it has one, and keep AutoCAD's typed ROTATE and MOVE with a base point.

The short answer:

- **Look and feel** comes from Survey: round corner dots, pill-shaped edge grabbers, a round rotate handle on a short stem above the top edge, a dashed blue frame, and big invisible hit pads.
- **The anchor** comes from Visio: a pin you can see and drag. Turning goes about the pin. It snaps to the corners, the edge middles and the center, and a double-click puts it back in the center.
- **The resize math** comes from draw.io (mxGraph `mxVertexHandler.union`, Apache-2.0): Shift keeps the shape's proportions, Ctrl (Cmd on a Mac) resizes about the center.
- **AutoCAD** ROTATE and MOVE with a typed base point stay as they are. They are commands, not handles, and nothing here touches them.

## 1. Survey (read from `/home/user/survey`, never changed)

Files: `src/components/SVGSelectionOverlay.jsx`, `src/utils/handleStyle.js`, `src/utils/selectionHandleVisibility.js`, `src/utils/handleHitPad.js`, `src/utils/svgTransformMath.js`, `src/hooks/useSVGInteraction.js`, `src/assets/rotate-icon.svg`.

| Part | Survey value |
|---|---|
| Handle fill and ring | White center, blue ring (`HANDLE_FILL`, `HANDLE_RING`), one look for every handle in the app |
| Corner grabbers | Circles, radius 5.5 px, ring 1 px, soft drop shadow |
| Edge grabbers | Pills, 28 x 8 px (8 x 28 on the sides), corner radius 4 |
| Rotate handle | Circle radius 10 px with a 14 px rotate icon, on a 1 px grey stem from the top-middle grabber |
| Stem length | `max(36, rotationR + half the top grabber + 4)` px, so it clears the top pill |
| Frame | 2 px dashed blue (4, 4), non-scaling stroke |
| Hit pads | Invisible square under each grabber: 32 px with a mouse, 44 px with a finger, shrunk so two pads never overlap |
| Culling | All eight when the pills fit, corners only when they don't, one bottom-right grabber on a tiny mark. A revision cloud always keeps all eight. |
| Cursors | Eight resize cursors that turn with the shape (`getCursorForHandle`); crosshair on the rotate handle |
| Zoom | Sizes are screen pixels; Survey softens them with `sqrt(inverseScale)` because its overlay lives in page units |
| Shift on resize | Locks proportions: averages the two scale sizes, keeps each axis's sign, so a drag through the anchor still flips |
| Shift on rotate | Soft snap to the nearest 45 degrees within 3 degrees |
| Live readout | An angle pill (`RotationInputField`) beside the shape while turning; you can type an angle into it |

Survey's turn always goes about the box center (or a fixed pivot for curved lines). It has no movable pin.

## 2. Visio

- Every 2-D shape has a **pin** (`PinX`, `PinY` in the ShapeSheet, with `LocPinX`, `LocPinY` saying where the pin sits inside the shape). The shape turns about its pin.
- When you point at the rotation handle, the pin shows as a small circle with a dot. Drag the pin to a new spot, then turn: the shape turns about the new spot. Pins snap to the shape's corners, edge middles and center as you drag.
- Resizing drags a side or a corner while the opposite side stays put. Holding Ctrl while you drag a handle resizes from both sides at once, about the center.
- Source: the Visio ShapeSheet's Shape Transform section (`PinX`, `PinY`, `LocPinX`, `LocPinY`, `Angle`) and Visio's own rotate behavior. This session had no live Visio to click through, so the pin snap points are the ones Visio shows on screen, not a measured list. Plot's other Visio notes are `visio-draw-tools.md`.

## 3. draw.io (mxGraph, Apache-2.0)

Read from `jgraph/mxgraph` `javascript/src/js/handler/mxVertexHandler.js` and `jgraph/drawio` `src/main/webapp/js/grapheditor/Graph.js`.

- `union(bounds, dx, dy, index, gridEnabled, scale, tr, constrained, centered)` is the whole resize. Each handle index moves the left, right, top or bottom edge. `constrained` keeps the aspect: a corner or a top or bottom handle drives the width, a side handle drives the height. `centered` doubles the change and shifts the box back so its center holds still. A negative width or height flips over.
- `isConstrainedEvent`: Shift, or a shape whose style fixes the aspect.
- `isCenteredEvent` (Graph.js override): **Ctrl or Cmd**.
- `rotateVertex`: the angle from the box center to the pointer. With the grid on (Alt not held) the angle snaps in steps that depend on how far out you drag: 15 degrees close in, then 5, then 1.
- draw.io's rotate handle sits off the top-right corner. It has no movable pin.

**What Plot takes:** the `union` rule for which edges a handle moves, Shift for proportions, Ctrl or Cmd for a centered resize, and Alt to turn snapping off. Plot generalizes "centered" to "about the pin", which is the center until you move the pin. Plot ports the rule rather than vendoring the file: mxGraph's handler is tied to its own graph model, cell state and DOM shapes, and the rule is twenty lines. The port is credited in `src/sheet/handle-kit.ts` with the Apache-2.0 notice.

## 4. AutoCAD (keep as is)

`autocad-zoom-select-draw.md`: ROTATE turns the pick about a base point you click or type, with Copy and Reference options; MOVE takes a base point and a second point. Plot's typed commands live in `src/sheet/draw-ui.ts` (`commandPrompt`) and run through the `editVerb` action. The new handles write the same `editVerb` rotate (with the pin as its center) for a pick of more than one thing, so the two paths share one undo rule and one write.

## 5. Plot before this change

`src/sheet/handles.ts` drew Rayon's 8 x 8 square on each corner, no edge grabbers, and an invisible turn zone just outside each corner. A turn always went about the box center. Isaiah's comment is about this set.

## 6. The rulings this research leads to

Recorded in `docs/spec/v2/typicals-decisions.md` under "Selection handles". Made by Claude; Isaiah may overrule.

1. Survey's look for every box handle: round corners, edge pills, a round rotate handle on a stem, dashed frame, 32 px or 44 px hit pads.
2. A Visio pin on every turnable pick. It starts in the center. Drag it to move it; it snaps to the 4 corners, 4 edge middles and the center within 10 px. Alt turns the snap off. Double-click it to put it back in the center.
3. The rotate handle turns the pick about the pin. Shift snaps to 15 degrees (Plot's Shift snap, not Survey's soft 45).
4. A resize holds the opposite side still. Once you have moved the pin, a resize holds the pin still instead. Ctrl or Cmd always holds the pin, so with the pin in the center it resizes from the center, as in draw.io and Visio.
5. Shift keeps proportions (Survey, draw.io). Alt turns snapping off (Plot's move already does this).
6. Live readouts: the angle while turning, the width and height while resizing.
7. Typed ROTATE and MOVE with a base point stay as they are.

## 7. Handles v2: how Survey zooms, and how its handles change size (2026-10-07)

Isaiah, after the first pass: "You're still not doing the resizing handles correctly. I still prefer how my Survey app does zoom: the speed at which it zooms in, how handles and actual annotations behave and change size when you zoom in and out."

Read from `/home/user/survey` (never changed): `src/utils/pdfZoomMath.js`, `src/components/PdfjsViewerContainer.jsx` (`onWheel`, `applyAnchoredScale`), `src/viewerShared.js`, `src/PDFViewer.jsx` (`zoomIn`, `zoomOut`, the Ctrl keys), `src/utils/selectionHandleVisibility.js`, `src/utils/svgTransformMath.js` (`clampInverseScale`), `src/utils/handleHitPad.js`, `src/components/SVGSelectionOverlay.jsx`, `src/components/SVGAnnotationLayer.jsx`.

**Survey's 100%** is one PDF point to one CSS px, 72 to the inch. Plot's 100% is 96 to the inch. So the same paper on screen is Survey zoom = Plot zoom x 96/72 (`surveyScale` in `src/sheet/handle-kit.ts`).

| What | Survey | Plot before | Plot now |
|---|---|---|---|
| Ctrl + mouse-wheel notch | x1.3 per 100 px notch (`WHEEL_NOTCH_STEP_FACTOR`) | same | same |
| Trackpad pinch, Ctrl + small deltas | `exp(-0.0029 x delta)` per event; under 50 px a tick is a trackpad | same | same |
| Regime lock | the first tick decides notch or trackpad until the wheel rests 110 ms | same | same |
| Easing | none: a CSS transform preview each frame, committed 110 ms after the last tick | none | none |
| Zoom about | the cursor (the page point under it stays put) | the cursor | the cursor |
| Ctrl + and Ctrl - | x1.25 and /1.25 (`TOOLBAR_ZOOM_STEP_FACTOR`) | x1.12 | **x1.25** |
| Ctrl 0 | Fit page | Fit sheet | Fit sheet |
| Most | 4000% (800% on a phone) | 800% | **3000%** (4000% at 72 to the inch) |
| Least | the whole document fits (`getDocumentMinimumScale`), floor 1% | 4% | **Fit sheet** for a wheel, a pinch and Ctrl -; a typed zoom can still go lower |
| Plain wheel | scrolls | scrolls | scrolls |

**Annotations** (marks, text, line weights) live in page units, so they grow and shrink with the page like print. Plot's symbols, tags, words and lines already did; a line is held to 1 screen px so a hairline never vanishes, which is what the browser does to Survey's anyway.

**Selection chrome** is drawn in page units sized `base x sqrt(inverseScale)`, where `inverseScale = 1 / zoom`, capped at 3 for anything you see. On screen that is `base x sqrt(min(1/s, 3)) x s`:

| Survey zoom | 41% (Plot Fit sheet on a laptop) | 100% | 200% | 400% |
|---|---|---|---|---|
| Corner dot (base 11 px) | 7.1 px | 11 px | 15.6 px | 22 px |
| Edge pill (base 28 x 8) | 18 x 5 | 28 x 8 | 40 x 11 | 56 x 16 |
| Rotate handle (base r 10) | r 6.4 | r 10 | r 14 | r 20 |
| Stem (36 page units) | 15 px | 36 px | 72 px | 144 px |
| Hit pad (32 mouse, 44 finger) | 32 | 32 | 32 | 32 |
| Frame line | 2 px, dashes 4 and 4 | same | same | same |

So the handles grow with the square root of the zoom, never stay one fixed size; under a third of 100% they shrink with the page. The pads stay the same on screen until that cap. The 36 is a page length, so Survey's stem keeps growing: 144 px at 400% and 1440 px at 4000%. Plot follows every number here except the stem, which it stops at 72 px (twice its 100% length) so the rotate handle stays on screen and clear of the toolbar. Survey's own region tool keeps a 36 px stem in screen px, which is the same idea.

Survey draws the grabbers on a frame 2 page units (2 points) outside the box and asks "do the handles fit?" of that frame. Plot does the same (`kitFrame`).

The pictures in `docs/ui/handles-v2/` put Plot's screen beside Survey's own sizing code (loaded from `/home/user/survey` by `scripts/lib/survey-kit-ref.mjs`) drawing the same box at the same paper size on screen.

## 8. Handles v2: the pin that snaps to a shape's own points (2026-10-07)

Isaiah: "When I move the anchor point, it figures out where to snap to. My cameras from Visio are a circle with a triangle. Usually it rotates around both blocks together as a group, but I move the anchor point to the center of the circle. I can do that because I can snap to the center of shapes as well."

- **Visio.** Every shape has a pin (`PinX`, `PinY`) and its spot inside the shape (`LocPinX`, `LocPinY`), saved with the shape. A group turns about the group's pin. Dragging the pin snaps to the snap points of the shapes under it (Snap & Glue: shape geometry, connection points, shape handles), and a group's member shapes offer theirs too. That is how the pin lands on "the center of the circle" of a camera made of a circle and a triangle.
- **Inkscape** (GPL, model only). The rotation center is per object and saved in the file (`inkscape:transform-center-x`, `-y`). Dragging it snaps to bounding box corners, edge middles and centers, object centers, nodes and other rotation centers, and a small tooltip names the target, such as "Bounding box corner" or "Object rotation center". One limit: inside a group it snaps to the group's center, not the members'. Plot takes the saved-per-object rule and the named snap, and offers the members' points as Visio does.
- **LibreOffice Draw.** A second click on an object shows its pivot; you drag it, and with "Snap to object points" on it lands on the object's points. The pivot is not saved.
- **draw.io** (Apache-2.0). Turns about the box center; no movable pin. **tldraw** turns about the selection center; its SDK is not under an open license we can port. **Penpot** (MPL-2.0) has no movable pivot either. **Excalidraw** (MIT, `packages/excalidraw/snapping.ts`) snaps points to other elements' corners and centers, a diamond's or ellipse's side middles, and the whole pick's box corners and center, within `SNAP_DISTANCE = 8` px over the zoom.

No one ships a pin-snap engine that fits Plot's model, so Plot writes the small part itself, on the models above, with no copied code (`src/document/pin-snap.ts`, `src/sheet/device-pin.ts`, `src/sheet/pin-drag.ts`):

- Every member of the pick offers its own points: a circle's or arc's center, a shape's corners, each side's middle and its center, a line's ends and middle. A Device offers the shapes inside its symbol: the camera's lens circle center ("Center of circle"), the cone's three corners and its center ("Center of triangle"). The box round the whole pick offers its nine points ("Center of group").
- The nearest point within 10 screen px wins (Visio's default snap strength). When two sit on the same spot, the member's own point beats the box's, so a circle reads "Center of circle", not "Center of group". Alt drops it anywhere.
- While dragging, Plot shows the snap mark (Rayon's center, corner and middle marks) and a pill naming the point, as Visio and Inkscape do.
- A Device keeps its pin in the job, as Visio keeps PinX and PinY: `Device.pin` holds `LocPin` as fractions of the symbol's square before it turns. It rides through moves, turns, resizes, save and reopen, undo and redo, copy and paste. A Block can carry a default pin (`Block.pin`); a camera Block with none turns about its lens. A double-click on the pin puts it back to the Block's.
- Shift turns in 15 degree steps, and a Device turns in whole degrees so the lens stays put. Typed ROTATE and MOVE with a base point are unchanged.

## 9. Handles v2: handles never collide (2026-10-07)

Isaiah, on the Note: box: "Survey makes sure handles never collide. Look at the rules Survey has as you zoom out: handles eventually start disappearing until you're only left with one. Apply it to this and anything else that has handles."

Survey's rules (`selectionHandleVisibility.js` `getAdaptiveSelectionHandleSpec`, `handleHitPad.js`, `SVGSelectionOverlay.jsx`), with sizes already scaled by `sqrt(inverseScale)` and the fit test using the raw, uncapped inverse scale so crowded handles still drop on zoom-out:

1. **All eight** when the frame is at least `dot + pill + 2 gaps` both ways (11 + 28 + 8 = 47 px at 100%).
2. **Corners only** when it is at least `dot + gap` (15 px at 100%) but not that.
3. **One grabber, the bottom right corner**, below that.
4. The rotate handle stays in every tier, on its stem above the frame.
5. Each hit pad shrinks to the gap to its nearest neighbour so pads tile, never under the dot you see. There is no hysteresis: the tier is worked out fresh each paint.
6. A revision cloud is Survey's one exception (all eight, edges as dots pushed out). Plot drops that exception so a cloud follows the same tiers.

Plot runs these on every handled thing: Shapes, a Device, a pick of several things, the Note: box, an added view's frame and a placed schedule (`src/sheet/handles.ts`, `src/sheet/kit-html.ts`). Plot's pad rule goes one step further than Survey's single spacing per box: `src/sheet/kit-tile.ts` checks every pair of grabbers (pills, the rotate handle and the pin too) and shrinks both pads until no two hit areas overlap; the pin steps out when it cannot fit, and it shows only in the all-eight tier, so on a small box it never covers the body you grab. `test/handles-v2-cull.test.ts` checks that no two hit pads overlap for boxes from 0.02 in to 8 in at zooms from 4% to 3000%, with a mouse and with a finger.

The title block has no handles: Plot draws it in a fixed place up the Sheet's right edge, so it neither moves nor resizes. The main view's frame is fixed by the Sheet's layout the same way. Both show their pick without grabbers.

## 10. Handles v3: the pin reworked to work like Visio's (2026-11-01)

Isaiah: "I'm still not a fan of how the whole thing works when changing the rotation anchor. We're copying from Visio. I don't think draw.io has that feature."

### What Plot did before, tried in a real browser

1. The pin sat on every picked Shape all the time, on the body he grabs to move it.
2. **Dragging the pin did not move it.** The pin stood still under the pointer for the whole drag, then jumped to the drop spot on release. Cause: `.kit-pin` wears the CSS `transform: scale(var(--handle-zoom-k))` that keeps handles one size while zooming (v183), and a CSS transform beats the SVG `transform` attribute the drag wrote.
3. A pin dropped on a corner vanished: the "never collide" tiling dropped it as the optional grabber.
4. While the pick turned, the pin slid away along the changing box, then jumped back on release.
5. Undo of a turn left the pin in the wrong spot (it had been refit to the turned box).
6. Moving the pin changed what a resize held still (ruling 4), and a double-click on it put it back. Neither comes from Visio.

### What Visio does (sources)

- The shape turns about its pin. **The pin is out of sight until you ask for it:** "To move the pin, rest the pointer over the rotation handle, and then move the pointer over the pin. Then drag it to a new location." (Microsoft, Select, move, resize, and rotate shapes: https://support.microsoft.com/en-us/visio/select-move-resize-and-rotate-shapes). The same page: the farther the pointer is from the shape while turning, the finer the steps.
- The pin's spot inside the shape is `LocPinX`, `LocPinY`, "the x-coordinate of the shape's pin (center of rotation) in relation to the origin of the shape", default `Width*0.5` (https://learn.microsoft.com/en-us/office/client-developer/visio/locpinx-cell-shape-transform-section). As a share of the width it keeps its place when the shape is resized; resizing itself is the ordinary handle drag, the far side holding.
- `PinX`, `PinY` are where the pin sits on the page, so the pin moves with the shape (Visio Guy forum, https://visguy.com/vgforum/index.php?topic=395.0; bVisual, https://bvisual.net/2017/08/09/anchoring-scaled-shapes-to-page-corners-in-visio/).
- **Putting it back** is the Size & Position window's **Pin Pos** list: nine spots (Top-Left ... Center-Center ... Bottom-Right). "In the box to the right of Pin Pos use the dropdown arrow and select Centre-Centre. This should move the centre of rotation back into the middle of the shape." (https://www.stl-training.co.uk/post-10169-rotation-centre.html; Microsoft, Set the dimensions and position of a shape by using the Size & Position window: "The pin position ... also determines the point around which the shape rotates ... use the drop-down list in the Pin Pos field"). There is no double-click reset in any source.
- A pin can go outside the shape (`Width*0.5*(-1)`, https://visguy.com/vgforum/index.php?topic=1526.0).
- Snapping the pin to a shape's points (the center of a circle) is Isaiah's own Visio use (section 8). Not re-checked against a help page.

### Plot now (src/sheet/pin-show.ts, pin-pos.ts, pin-state.ts, handle-svg.ts, handles.css)

1. **Hidden until the rotate handle.** The pin shows (120 ms fade) when the pointer rests on the rotate handle, stays while the pointer is on the pick on its way to the pin, while the pin is dragged and while the pick turns, and goes when the pointer leaves the pick or presses elsewhere. A hidden pin takes no presses, so the body moves the Shape. On a touch screen (no hover) it always shows. It now rides along on small boxes too, so a camera's pin can be reached at any zoom.
2. **The pin follows the pointer** while dragged (the slide is written on an outer `kit-pin-at` group the CSS scale does not touch), snapping as before with the mark and its name.
3. It is left out of the never-collide tiling and paints on top, so it can sit on a corner as Visio's can.
4. **It holds its spot on the paper while the pick turns**, and Undo or Redo of a turn put it back with the Shape (pin-state.ts remembers the pin each box had).
5. **A resize holds the far side, pin or no pin** (Visio, draw.io). The pin keeps its share of the box. Ctrl or Cmd still resizes about the middle (draw.io's `isCenteredEvent`).
6. **Pin Pos** in the panel (Modify for a Shape, Position on the plan for a Device) with Visio's nine names and Custom; a camera also offers "Block's pin" (its lens). Picking one moves only the pin. The double-click reset is gone.

Not changed: snapping, the snap names, Shift's 15 degree turn, the Device pin saved in the job, typed ROTATE. A Shape's pin still lives on the desk, not in the file, since Plot's Shapes keep no angle (a turned Rectangle becomes a Polyline).

## 11. The box turns with the Shape, as Survey's does (2026-11-02)

Isaiah, 2026-11-01: "When I rotate it I want the bounding box to rotate as well, match what my app Survey does."

Read from IsaiahCalvo/Survey (never changed):

- `src/components/SVGSelectionOverlay.jsx`: the box and its handles are drawn upright in the shape's own frame (`bbox = { left, top, width, height, angle }`) and the whole overlay `<g>` wears `rotate(angle, cx, cy)` about the box middle. Each resize grabber's cursor is turned by the same angle (`resizeHandleCursor(id, angle)`).
- `src/hooks/useSVGInteraction.js`, "rotation-aware resize" (2026-04-20): the pointer is turned back by `-angle` about the shape's middle, the size is worked out on the shape's own sides, and the far side holds still on the page. A tilted mark's edges do not snap to other marks.
- Same file, group rotate, "PowerPoint approach" (v11, 2026-04-21): while several marks turn together, the box from the press turns with them; on release it squares up round the turned marks, each of which keeps its own angle. A group resize keeps the box upright.

What Plot does now:

1. A Shape keeps `turnDeg` (Survey's `angle`) next to its turned points: `src/document/shapes.ts` (`keepsTurn`, `shapeFrame`, `resizeInFrame`). Only kinds whose turn moves every point exactly keep one: Rectangle (turned into a Polyline, as before), Polyline, Pen, Curve, Circle, Zone and a Cloud drawn as a ring. A Symbol's turn is read off its own axes. A mirror turns the box the mirrored way (2f - t).
2. The handle kit draws upright and turns as one `<g class="kit-turn" data-kit-turn>` (`src/sheet/handle-svg.ts`), with turned cursors. A Device's frame turns with its symbol, cameras too (`select-ui.ts`).
3. A turned Shape's resize, pin, Pin Pos and rotate-handle press all work in its turned frame (`desk-tools.ts` `turnedResizeTarget`, `pin-drag.ts`, `pin-pos.ts`). A turned Device's corner pulls along the symbol's sides.
4. A pick of several things: the box turns during the drag and squares up on release (`src/sheet/group-turn.ts`).

Check: `node scripts/rotate-box-walk.mjs <dev url> <throwaway jobs root> <shots dir>`.
