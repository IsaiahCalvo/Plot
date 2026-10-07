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
