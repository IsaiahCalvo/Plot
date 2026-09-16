# Survey: drawing, editing, and canvas scrollbars — extraction for Plot

Research note. Source of truth for a builder rebuilding Survey's drawing/editing feel and its
overlay scrollbars inside Plot. Written so you never have to open Survey.

Survey is React + Vite. Its markup layer is **SVG**, not Fabric — Fabric survives only as the
*serialization shape* of an annotation record (`left`, `top`, `scaleX`, `angle`, `x1..y2`).
Every path cited below is relative to the Survey repo root.

Scope discipline: only drawing/editing of lines, arrows and shapes, plus the canvas scrollbars.
Survey's PDF page model, collaboration, auth, survey markers, regions, form widgets and callout
records are ignored except where a number or a mechanism is shared. Wherever this note says
"page units", read it as Plot's **inches** — Survey's world unit is the PDF page point, Plot's is
the inch, and every screen-constant floor below has to be re-expressed through Plot's
`screenFloor(zoom, px)` rather than copied as a raw number.

---

## 0. The three coordinate frames, and the one rule that makes Survey feel good

Survey keeps three frames and never mixes them:

- **Page space** — the annotation's stored geometry. Zoom-independent. All committed JSON.
- **Screen space** — client pixels. All thresholds that a *hand* can feel live here.
- **`inverseScale`** — `1 / displayScale`. Multiplying a page-space length by `inverseScale`
  gives "this many page units currently paint as one screen pixel".

The rule that produces the "way better" feel:

> **Geometry is stored in page units. Everything a finger has to hit or see — hit tolerance,
> handle radius, ring thickness, arrowhead minimum, snap radius, drag thresholds — is
> computed in screen pixels and converted down.**

Plot already has the conversion primitives (`screenFloor`, `apertureInches`) but applies them
inconsistently; that inconsistency is most of the felt gap. See §10.

---

## 1. Drawing interaction model

### 1.1 Tool families

`src/components/SVGAnnotationLayer.jsx` splits creation tools into three state machines:

```js
const SHAPE_CREATION_TOOLS    = ['rect', 'ellipse', 'line', 'arrow', 'survey-marker']; // drag-out
const FREEHAND_CREATION_TOOLS = ['pen', 'highlighter'];                                // stream
const POLY_CREATION_TOOLS     = ['polygon', 'polyline'];                               // click-to-place
```

They are genuinely different gestures, not one generalized "draw session". That is deliberate and
worth copying: a drag-out tool has no idle state between points, a click-to-place tool has no
button-held state at all.

### 1.2 Drag-out state machine (line, arrow, rect, ellipse)

State lives in one React state slot plus a mirror ref
(`SVGAnnotationLayer.jsx`, ~L868–877):

```js
// null when idle, else (page coords):
//   drag-out: { tool, gestureId, pointerId, start:{x,y}, current:{x,y} }
//   freehand: { tool, gestureId, pointerId, tick }   // points live in a ref
const [shapeCreation, setShapeCreation] = useState(null);
const shapeCreationRef = useRef(null);
const freehandPointsRef = useRef([]);
```

**pointerdown** (`handleSvgPointerDown`): if the active tool is in `SHAPE_CREATION_TOOLS`, convert
the client point to page space via `screenToSVG(svgRef.current, clientX, clientY)` and set
`shapeCreation = { tool, gestureId, pointerId, start: pt, current: pt }`. No pointer capture.

**pointermove / pointerup / pointercancel are bound to `window`, not to the SVG** (~L1785–1842).
This is the single most important structural detail in the whole creation path: the drag survives
leaving the page bounds, leaving the browser viewport, and crossing into other DOM. Every handler
filters on the gesture's own `pointerId`:

```js
const isGesturePointer = (e) => e.pointerId === shapeCreation.pointerId;
const onMove = (e) => {
  if (!svgRef.current || !isGesturePointer(e)) return;
  if (e.buttons === 0) {                       // button released over browser chrome
    if (isFreehand) commitShapeCreationRef.current(null);
    else commitShapeCreationRef.current({ x: e.clientX, y: e.clientY });
    return;                                    // never leave a zombie preview
  }
  ...
  const point = screenToSVG(svgRef.current, e.clientX, e.clientY);
  if (point) setShapeCreation((prev) => (prev ? { ...prev, current: point } : prev));
};
```

**pointerup** calls `commitShapeCreation(finalClientPoint)`. The first thing that function does is
null the ref *synchronously*:

```js
const commitShapeCreation = useCallback((finalClientPoint = null) => {
  const state = shapeCreationRef.current;
  if (!state) return;
  // Null the ref SYNCHRONOUSLY — the effect that mirrors state into this ref
  // is a passive effect, so a queued pointer event can dispatch before it
  // flushes and re-enter this commit past the guard above, double-committing.
  shapeCreationRef.current = null;
  ...
```

Copy that ordering. Double-commit on release is the classic bug here.

**pointercancel** (OS-level: touch became a scroll, palm rejection) **never commits** — it clears
the ref, clears `freehandPointsRef`, and drops the gesture.

Two more abort paths, both worth having:

- **Zoom starts mid-stroke** (`zoomGeneration` changes): in-flight *freehand* is committed before
  the page re-lays out; drag-out shapes keep tracking because they re-derive from live pointer
  coords each frame.
- **Second finger down** (`survey-pdfjs-pinch-start`): cancel, never commit. A pinch is a
  navigation gesture, not a finished mark.
- **Unmount** with in-flight freehand: commit rather than lose the ink.

### 1.3 Minimum drag / click-vs-drag gates

Survey does **not** gate at pointerdown. It lets any drag run and gates at *commit* time, inside
the JSON builders in `src/utils/annotationCreationCommit.js`. A sub-threshold gesture returns
`null` and simply produces nothing:

| Tool | Gate | Location |
|---|---|---|
| rect / ellipse | below **2 page units** on either axis → `null` | `buildBoundaryShapeCommitJSON` |
| line / arrow | `Math.hypot(dx, dy) > 3` page units, else `null` | `buildLineCommitJSON` |
| polyline | fewer than 2 points → `null` | `buildPolyShapeCommitJSON` |
| polygon | fewer than 3 points → `null` | `buildPolyShapeCommitJSON` |
| pen / highlighter | handled by `createProductionPaperInk` | `buildFreehandCommitJSON` |

```js
// buildLineCommitJSON
const dx = end.x - start.x;
const dy = end.y - start.y;
if (!(Math.hypot(dx, dy) > 3)) return null;
```

So **a single click with a drag-out tool armed draws nothing and changes nothing** — no zero-size
shape, no selection change, no error toast. The tool stays armed. This is the behaviour to copy:
silence, not a complaint.

Separately, in `src/hooks/useSVGInteraction.js` the *selection* side uses a real screen-pixel
threshold:

- `MIN_DRAG_PX = 5` — marquee/lasso do not activate until the pointer has travelled 5 screen px.
  Below that the gesture resolves as a click (select / deselect).
- `movedFar = (dx*dx + dy*dy) > 9` — a ~3 px threshold distinguishing "clicked a shape" from
  "dragged a shape" at pointerup on an existing annotation.
- `justDraggedAtRef.current = Date.now()` is stamped at the end of every drag, and
  `handleAnnotationDoubleClick` suppresses any native `dblclick` that lands within ~400 ms of it.
  Without this, click-to-select followed by click-drag-to-move fits the browser's double-click
  timing window and drops you into text edit mode.

### 1.4 Click-to-place state machine (polyline / polygon)

`src/utils/polyDraft.js` is a pure state machine; the layer just holds its output.

```js
export const POLY_DRAFT_TOOLS = ['polygon', 'polyline'];
export const POLY_FIRST_POINT_SNAP_SCREEN_RADIUS = 14;   // screen px
```

Draft shape: `{ tool, points: [{x,y}], preview: {x,y}, snapToFirst: bool, gestureId }`.

- Left click (`e.button === 0`) appends a point via `addPolyDraftPoint(draft, point, { shiftKey })`.
- `updatePolyDraftPreview` moves the rubber-band end on every pointermove — no button held.
- When the cursor comes within **14 screen px** of the first point, `snapToFirst` goes true, the
  first vertex grows a visible close affordance, and the next click closes the polygon.
- Shift constrains the *in-flight segment* to 45° via `snapPolySegmentAngle(anchor, point)`.
- **Escape** cancels the whole draft (handled in `SVGAnnotationLayer.jsx`'s keydown effect,
  alongside marquee cancel). Points already placed are discarded, not committed.
- Explicit finish and close controls are rendered at the last and first vertices
  (`finishControl(controls.last, 'finish')`, `finishControl(controls.first, 'close')`), so the
  gesture is completable without keyboard.

`commitPolyDraft` normalizes the points to local coordinates around the bbox origin, and fills
only for `polygon` — `polyline` commits `fill: null`.

### 1.5 Live preview

Three different preview strategies, chosen per tool for a specific reason:

**Rect / ellipse — the preview IS the committed renderer.**
`SVGAnnotationLayer.jsx` ~L5706–5748 builds a throwaway annotation object from
`computeDrawnBoundaryShapePreviewGeometry(...)` — *the same function the commit builder calls* —
and hands it to `renderRect` / `renderEllipse`:

```js
const geometry = computeDrawnBoundaryShapePreviewGeometry({
  tool: shapeCreation.tool,
  startX: shapeCreation.start.x,  startY: shapeCreation.start.y,
  pointerX: shapeCreation.current.x, pointerY: shapeCreation.current.y,
  strokeWidth: previewIsCloud ? 0 : (Number(strokeWidth) || 3),
});
```

Source comment: *"the preview frame and the committed frame are pixel-identical — the 'shape jumps
on release' class of bugs cannot exist structurally."* This is a design rule, not an optimization.

**Line / arrow — deliberately provisional.** Dashed, translucent, no arrowhead:

```jsx
<line className="shape-creation-preview"
  x1={shapeCreation.start.x} y1={shapeCreation.start.y}
  x2={shapeCreation.current.x} y2={shapeCreation.current.y}
  stroke={composeAnnotationColor(strokeColor, strokeOpacity)}
  strokeWidth={Number(strokeWidth) || 3}
  strokeLinecap="round" strokeDasharray="5,5" opacity={0.6}
  style={{ pointerEvents: 'none' }} />
```

The head appears only at commit. The dash + 0.6 opacity reads as "not yet real".

**Freehand — raw centerline polyline** straight off `freehandPointsRef.current`, round cap/join,
highlighter widened to `Math.max(strokeWidth, 8)` with `mixBlendMode: 'multiply'`. The swept
paper-ink outline only appears at commit. Re-render is driven by a `tick` counter bumped once per
coalesced pointermove batch, *not* per sample — 120 Hz pens would otherwise re-render per sample.

Every preview node carries `pointerEvents: 'none'`.

### 1.6 Tool arming

Shape tools are **sticky**. After a commit the tool stays armed; you draw ten rectangles without
touching the toolbar. Nothing in the drag-out or poly commit path calls `setActiveTool('select')`.

The one exception is `callout` (`PDFViewer.jsx` ~L11726–11732), which switches to `select` on
commit *because it opens a text editor* — the next page click means "dismiss the editor", not
"start another callout". Keyboard shortcuts in the prototype are single letters (`p` pen,
`e` erase, `v` select, `t` text) with modifier keys excluded.

---

## 2. Selection and editing

### 2.1 Hit testing — the screen-constant fat stroke

This is the trick. `src/utils/svgAnnotationRenderers.jsx` renders every shape **twice**: an
invisible fat "hit target" underneath, then the visible stroke on top.

```js
// getShapeHitTargetProps — rect / polygon / ellipse / counter
stroke: 'transparent',
strokeWidth: Math.max(12, (renderObj.strokeWidth || 2) + 10),
fill: 'none',
pointerEvents: 'stroke',
```

A 12-unit-minimum transparent stroke means a hairline is grabbable. The visible stroke stays in
page units, so it thins as you zoom out — but the hit target floor keeps it clickable. Closed
shapes additionally expose a fill hit target so clicking the interior selects.

`src/utils/annotationHitTest.js` resolves what is under a pointer event, falling back through
`isPointInStroke` / `isPointInFill` geometry, with special handling for pan mode (hover-only) and
group selection (a click on a grouped member selects the whole group).

### 2.2 Selection overlay — handles

`src/utils/handleStyle.js` is the single source of truth for every draggable handle in the app —
SVG, HTML, and canvas surfaces all read these constants:

```js
export const HANDLE_FILL          = '#ffffff';   // white centre
export const HANDLE_RING          = '#4a90e2';   // Drawboard-style blue
export const HANDLE_RING_INVALID  = '#ef4444';   // live "this drop will be rejected"
export const HANDLE_RING_WIDTH    = 1.5;         // drawn with non-scaling-stroke
export const HANDLE_RADIUS        = 5.5;         // every primary handle
export const HANDLE_RADIUS_SECONDARY = 4;        // only the line/arrow bend handle
```

Sizes are scaled by `sqrt(inverseScale)`, not by `inverseScale`, in
`src/utils/selectionHandleVisibility.js`:

```js
export function getSelectionHandleVisualMetrics(inverseScale) {
  const is = Math.sqrt(safePositiveNumber(inverseScale, 1));
  return {
    scale: is,
    cornerR: HANDLE_RADIUS * is,   cornerStrokeWidth: 1 * is,
    hPillW: 28 * is, hPillH: 8 * is,     // horizontal edge grabber
    vPillW: 8 * is,  vPillH: 28 * is,    // vertical edge grabber
    pillRx: 4 * is,
    rotationR: 10 * is, rotationIconSize: 14 * is,
    minGap: 4 * is,
  };
}
```

The square root is a considered choice: pure `inverseScale` makes handles enormous when zoomed
far out; `sqrt` keeps them close to constant on screen while staying proportionate. It is also
clamped — `MAX_VISUAL_INVERSE_SCALE = 3` in `src/utils/svgTransformMath.js`.

**Handle sets per shape type:**

| Shape | Handles |
|---|---|
| rect, ellipse, polygon, polyline (bbox mode), text | 4 corners `tl tr bl br` + 4 edge pills `mt mb ml mr` + rotation `mtr` |
| line, arrow | 2 endpoint handles (`p1`, `p2`, radius 5.5) + 1 midpoint bend handle (radius 4) |
| polygon / polyline (vertex mode) | one handle per vertex, `mode: 'vertex'` drag |
| callout | knee / arrow-tip / textbox handles (same visual language) |

**Adaptive culling** (`getAdaptiveSelectionHandleSpec`): when the selection box is too small to
hold all eight grabbers without overlap, it degrades `all` → `corners` → `single` (bottom-right
only). Fit tests:

```js
const cornersFit = boxW >= (cornerR*2 + minGap) && boxH >= (cornerR*2 + minGap);
const allFit = cornersFit
  && boxW >= (cornerR*2 + hPillW + minGap*2)
  && boxH >= (cornerR*2 + vPillH + minGap*2);
```

Callers that must never lose an axis (revision clouds) pass `alwaysAllHandles: true`; the edge
grabbers then render as corner-sized **dots** instead of pills, and `edgeDotOutset` pushes each
dot out along the frame normal until every pair clears by one dot-diameter-plus-gap. The rotation
arm sits at `Math.max(36, rotationR + topHandleHalfHeight + minGap)` above the top-centre grabber.

**Cursors** — `getCursorForHandle(handleId, angleDegrees)` in `svgTransformMath.js` rotates the
cursor with the shape, which is a detail most apps skip and which reads as polish:

```js
export function getCursorForHandle(handleId, angleDegrees) {
  if (handleId === 'mtr') return 'crosshair';
  const cursors = ['nwse-resize','ns-resize','nesw-resize','ew-resize',
                   'nwse-resize','ns-resize','nesw-resize','ew-resize'];
  const baseIndices = { tl:0, mt:1, tr:2, mr:3, br:4, mb:5, bl:6, ml:7 };
  const baseIndex = baseIndices[handleId];
  if (baseIndex === undefined) return 'default';
  const rotationOffset = Math.round(((angleDegrees % 360 + 360) % 360) / 45) % 8;
  return cursors[(baseIndex + rotationOffset) % 8];
}
```

### 2.3 Drag modes

`useSVGInteraction.js` keeps one `dragStateRef` with a `mode` discriminator:
`move`, `resize`, `rotate`, `vertex`, `endpoint`, `midpoint`, `group-move`, `group-resize`,
`group-rotate`, `counter-orbit`, `text-range-resize`.

**Move.** Pointerdown on an annotation body starts a move drag immediately (no press-and-hold
delay). Live frames update a `visualTransform` / `currentAnnotations` clone; the store is written
once at pointerup.

**Resize.** Corner handles scale both axes, edge handles one. Shift locks aspect ratio:

```js
if (e.shiftKey) {
  const avgMag = (Math.abs(newScaleX) + Math.abs(newScaleY)) / 2;
  newScaleX = (newScaleX < 0 ? -1 : 1) * avgMag;
  newScaleY = (newScaleY < 0 ? -1 : 1) * avgMag;
}
```

Per-axis sign is preserved so a diagonal drag through the anchor flips only the axis that crossed.
Scale is floored at 0.05 magnitude so a shape can never collapse to nothing.

**Rotate.** Drag the `mtr` arm. Soft snap on Shift — snap only engages *near* a multiple, so you
never fight it:

```js
export function snapAngleToNearest45(angle, threshold = 3) {
  const nearest45 = Math.round(angle / 45) * 45;
  if (Math.abs(angle - nearest45) <= threshold) return nearest45 % 360;
  return angle;                       // outside threshold: unchanged
}
```

Single-shape rotation snaps at **45° ± 3°**; group rotation snaps at **15° ± 3°** (comment:
"gentler than single-shape's 45° because group rotations are usually finer"). After a group
rotate, individual shapes keep their own `angle` and the group frame snaps back to axis-aligned
— PowerPoint behaviour, explicitly requested.

**Endpoint drag (lines/arrows).** `mode: 'endpoint'`. Pointermove is **preview-only**; the real
annotation is written once at pointerup so sync and undo see one change per drag. On release, if
the shape had a bend and the new baseline passes within 10 px of the stored midpoint, the bend is
silently cleared and the line re-enters the straight render branch:

```js
if (shouldRevertEndpointCurve(midpoint, newStart, newEnd, 10)) {
  clearMidpointFromAnnotation(targetObj);
} else {
  applyMidpointToAnnotation(targetObj, midpoint);
}
```

**Midpoint bend.** `mode: 'midpoint'`. Every line and arrow carries a third handle at its midpoint
(secondary radius 4, visibly smaller than the endpoints). Dragging it sets `data.midpoint` and the
line renders as a quadratic curve through that point (`getCurvedPath`, `getControlPoint`,
`getCurveEndAngle` in `src/utils/lineGeometry.js`). Releasing within **10 px of the straight
baseline** clears `data.midpoint` — snap-to-straight, with **no visual indicator during the drag**.
Helpers live in `src/utils/lineDragMath.js`: `deriveMidpointFromPointer`,
`shouldRevertEndpointCurve`, `applyMidpointToAnnotation`, `clearMidpointFromAnnotation`,
`resolveMidpointHandlePosition`.

### 2.4 Multi-select and marquee

- **Shift+click** on a shape toggles it into the selection (adds; symmetric for callouts).
- **Marquee** activates only when `activeTool === 'select'` and only past `MIN_DRAG_PX = 5`.
- **Direction decides semantics — AutoCAD rules.** Left-to-right = *Window* (only fully enclosed
  shapes). Right-to-left = *Crossing* (anything the box touches).
- **Shift held during the marquee** unions with the existing selection; **Alt** subtracts; if both
  are held, **Alt wins**. The decision is made in the release handler, from
  `{ shiftHeld, altHeld }` captured at drag start.
- **Lasso** is the same machinery with a freeform path.
- **Escape** cancels an in-flight marquee or lasso.
- Clicking blank SVG with nothing held clears the selection.

Marquee visuals (`SVGAnnotationLayer.jsx` ~L5909–5928), constants copied verbatim from the
Fabric reference:

```jsx
fill={marqueeDirection === 'window' ? 'rgba(0, 100, 255, 0.15)' : 'rgba(0, 200, 100, 0.15)'}
stroke={marqueeDirection === 'window' ? 'rgba(0, 100, 255, 0.8)' : 'rgba(0, 200, 100, 0.8)'}
strokeWidth={1}
strokeDasharray={marqueeDirection === 'window' ? undefined : '5,5'}
vectorEffect="non-scaling-stroke"
pointerEvents="none"
```

Blue solid = window, green dashed = crossing. `vectorEffect="non-scaling-stroke"` keeps the band
1 px at any zoom.

### 2.5 Delete, and what is missing

`deleteSelected()` in `useSVGInteraction.js` splices the selected indices and saves once with
`checkpointPolicy: 'normal'`. When a marquee populated *both* the shape set and the callout set,
both are deleted through a single batch checkpoint so one Cmd+Z restores everything — an earlier
version produced two undo entries and was treated as a bug. Delete/Backspace is ignored while
focus is in an input, textarea, or the hidden text-edit textarea.

**Survey has no keyboard nudging for shapes.** Arrow keys drive the rotation input field only.
This is a genuine gap, not a feature to copy; see §10.

---

## 3. Arrowheads

`src/utils/lineRenderHelpers.js`. Eight styles, re-exported from the callout types module so every
render surface (SVG, canvas painter, pdf-lib export) pulls one vocabulary:

`NONE`, `SOLID_TRIANGLE`, `OPEN_TRIANGLE`, `OPEN_CIRCLE`, `V_SHAPE`, `HORIZONTAL_LINE`,
`DIAMOND`, `SQUARE`, `SLASH`.

### 3.1 Size

```js
const headSize    = Math.max(8, sw * 3);   // 3× stroke width, floored at 8
const strokeWidth = Math.max(2, sw);       // floor so heads stay visible on 1px lines
```

The head is **3× the stroke width with an 8-unit floor**. Both are in page units, so the head
scales with the drawing, *not* with zoom — a head that is 3× the line at 100% is still 3× at 400%.
The two floors exist so that a hairline still gets a readable head.

### 3.2 Geometry

Solid triangle, drawn in a `translate(tip) rotate(angleDeg)` frame so the polygon points are
constant:

```js
points: `${-headSize/3},${-headSize/2} ${headSize*2/3},0 ${-headSize/3},${headSize/2}`
```

Tip sits at `+2/3 headSize` ahead of the endpoint, base at `-1/3 headSize` behind — so the visual
centre of mass lands on the endpoint rather than the tip overshooting it.

- `OPEN_TRIANGLE` — same polygon, `fill: 'none'`, stroked at `max(2, sw)`.
- `OPEN_CIRCLE` — circle at the tip, `r = headSize/2`.
- `V_SHAPE` — two arms of length `headSize` at **30° half-spread** (`Math.PI / 6`) off the axis.
- `HORIZONTAL_LINE` — perpendicular tick, `headSize/2` each side.
- `DIAMOND` / `SQUARE` — rhombus/square centred on the endpoint, `headSize` tip-to-tip.
- `SLASH` — stroke crossing the endpoint at `perpendicular + 30°`.

### 3.3 Placement

`resolveLineEndingStyles(obj)` resolves start and end independently, with this precedence:
explicit `data.arrowheadStyle{Start,End}` → imported PDF `/LE` names → legacy
`lineEnding1/lineEnding2` → tool default. Tool default:

```js
?? (isArrow ? ARROWHEAD_STYLES.SOLID_TRIANGLE : ARROWHEAD_STYLES.NONE)  // end
?? ARROWHEAD_STYLES.NONE                                                // start
```

So the `arrow` tool commits a solid triangle on the **end only**; the `line` tool commits `NONE`
on both. Both ends are independently editable afterwards — one model, two tools.

For curved (bent) lines the head angle is the **tangent at t=1**, from `getCurveEndAngle`.

### 3.4 Line shortening under the head

The shaft stops short so it does not stab through a hollow head:

```js
export function lineEndingBodyInset(style, sw) {
  const width = Number(sw) || 2;
  const headSize = Math.max(8, width * 3);
  if (style === ARROWHEAD_STYLES.SOLID_TRIANGLE) return headSize / 3;
  if (style === ARROWHEAD_STYLES.OPEN_TRIANGLE) return headSize / 3 + width / 2;
  if (style === ARROWHEAD_STYLES.OPEN_CIRCLE)   return headSize / 2 + width / 2;
  if (style === ARROWHEAD_STYLES.DIAMOND)       return headSize / 2 + width / 2;
  if (style === ARROWHEAD_STYLES.SQUARE)        return headSize / 2 + width / 2;
  return 0;                                    // V and bar meet the shaft at the tip
}
```

The `+ width/2` terms account for the round line cap. Owner's phrasing, preserved in the source
comment: *"the circle should read as a clean ring on the end of the line, not a circle with a line
stabbed through it."* `buildCurvedLineBody` applies the same inset along the curve tangent.

---

## 4. Snapping and constraints

Survey's snapping is **thin**, and this is the one area where Plot is already ahead.

| Constraint | Step | Where |
|---|---|---|
| Polyline/polygon in-flight segment, Shift held | hard 45° | `snapPolySegmentAngle`, `polyDraft.js` |
| Polygon close to first point | 14 screen px radius | `POLY_FIRST_POINT_SNAP_SCREEN_RADIUS` |
| Single-shape rotation, Shift held | soft 45° ± 3° | `snapAngleToNearest45` |
| Group rotation, Shift held | soft 15° ± 3° | `useSVGInteraction.js` group-rotate branch |
| Corner resize, Shift held | aspect lock | `useSVGInteraction.js` resize branch |
| Line/arrow midpoint release | straight if within 10 px of baseline | `shouldRevertEndpointCurve` |
| Endpoint release on a bent line | same 10 px straighten | endpoint commit branch |

**Survey has no angle constraint while dragging out a line or arrow.** Shift during a line drag
does nothing. It also has **no endpoint/midpoint snapping to other shapes, no grid, and no snap
indicator**. There is nothing to copy here — Plot's `snap.ts` is strictly better and must be kept.

The one genuinely portable idea is **soft snapping**: engage only within a threshold of the
target, otherwise pass the raw value through. A hard snap fights the user at every angle; a
±3° soft snap is invisible until you want it.

---

## 5. Stroke and style

Defaults, from `PDFViewer.jsx` ~L3208–3213:

```js
const [strokeColor, setStrokeColor]     = useState('#ff0000');
const [strokeOpacity, setStrokeOpacity] = useState(100);      // percent
const [fillColor, setFillColor]         = useState('#ff0000');
const [fillOpacity, setFillOpacity]     = useState(100);      // percent
const [strokeWidth, setStrokeWidth]     = useState(3);        // page units
const [cloudIntensity, setCloudIntensity] = useState(2);
```

- **Colour + opacity compose into one rgba string** at commit —
  `composeAnnotationColor(hex, opacityPct)` in `annotationCreationCommit.js`. There is no separate
  opacity field on the record. Stroke and fill carry independent opacity.
- **Width is a world quantity.** `strokeWidth: 3` is 3 page units and scales with zoom. There is
  no screen-constant floor on the *visible* stroke — the floor lives on the hit target (§2.1) and
  on arrowheads (§3.1). This is the right split: what you see is the drawing, what you grab is
  the screen.
- **Caps and joins** are `round` / `round` everywhere — previews, freehand, committed lines.
- **Dash** comes from `lineBorderStyle` through `applyBorderStyle(json, { tool, lineBorderStyle,
  cloudIntensity })`. Solid, dashed, dotted, and `cloud`. The cloud style is restricted to closed
  and open *shapes* — it is rejected for line, arrow and counter. Callout leaders have their own
  vocabulary (`CALLOUT_LINE_STYLES`, `calloutLineDashArray`).
- **Fill** applies to closed shapes only. `polygon` commits a fill; `polyline` commits `fill: null`.
- **`strokeRenderContract: 'drawn-centered-stroke'`** is stamped on rect/ellipse records so every
  downstream consumer knows the stored box is the stroke *centreline*, and insets by half the
  stroke width. With the cloud style armed the inset is skipped, because the crowns bulge past the
  box anyway. The preview honours the same rule, which is why preview and commit coincide.
- **Highlighter** forces `Math.max(strokeWidth, 8)` and `mixBlendMode: 'multiply'`.
- `src/utils/annotationSize.js` normalizes size values; `getAnnotationSizePreviewThickness` uses
  square-root scaling so toolbar swatches stay legible across the range.
- Committed geometry is rounded to **2 decimals**, but *scales* round on a `1e-6` grid
  (`roundCommittedAnnotationsGeometry`, `annotationCommitRounding`). Rounding `scaleX` at 0.01
  moved the committed box up to `rawSize * 0.005` from the preview the user had just watched —
  the shape visibly nudged on release. Round positions, not scale factors.

---

## 6. Eraser and trim

`HANDOFF-eraser-perfection.md` is the spec; `eraserPolicy.js`, `eraserSizing.js`,
`pageSpaceEraser.js`, `paperInkEraser.js`, `paperAnnotationGeometry.js`, `geometryHitTest.js` are
the implementation.

### 6.1 Two modes, and what is eligible

```js
const [eraserMode, setEraserMode] = useState(/* 'partial' | 'entire' */);
const [eraserSize, setEraserSize] = useState(20);   // DIAMETER in page units
```

`isPartialEraseEligible` (`src/utils/eraserPolicy.js`) returns true **only** for `path`-type
annotations produced by pen, highlighter, or imported PDF `/Ink`. Everything else — lines, arrows,
rects, ellipses, polygons, polylines, text, callouts — is **whole-deleted** when the eraser touches
it. There is no partial erase of a rectangle and no splitting of an arrow. The eraser does not
trim a line into two lines.

### 6.2 The semantic: region subtraction, not centerline split

The handoff is emphatic. The eraser is a **disk swept along the pointer path, subtracted from the
stroke's filled body** — not an interval cut on the centreline. The observable difference is the
edge of the bite: region subtraction leaves a *shallow rounded scallop* where the disk grazed the
stroke; a centreline split leaves a square-ended gap the full width of the stroke. The gold
standard named in the handoff is the PDF.js feature spike's visible shallow rounded bite.

Radius helpers (`src/utils/eraserSizing.js`) — note the app stores a **diameter**:

```js
export function eraserDiameterToScreenRadius(diameter, displayScale = 1) {
  return (positiveNumber(diameter, 1) * positiveNumber(displayScale, 1)) / 2;
}
export function eraserDiameterToPageRadius(diameter) {
  return positiveNumber(diameter, 1) / 2;
}
```

The page radius drives the geometry; the screen radius drives the live cursor ring
(`eraserCursorPos`, `eraserCursorRef`).

### 6.3 The quality bar

The handoff refuses "feels better" as an acceptance criterion and names four measured metrics:

1. **Time-to-first-visible-erase** — how long from pointerdown until pixels disappear.
2. **Anomalous-frame count** — frames where the preview disagrees with itself mid-gesture.
3. **Release freeze** — the hitch when the live preview hands off to the committed geometry.
4. **Live/commit agreement** — the committed result must match the last preview frame.

One structural fix is called out by name and is worth carrying over: **the SVG layer stays mounted
for the whole erase gesture.** Unmounting it to show a canvas preview was the root of the "Group D
flicker family" of bugs. Preview on top; never swap the surface mid-gesture.

---

## 7. Rendering approach

**SVG is the interactive surface.** `SVGAnnotationLayer.jsx` renders committed annotations,
previews, selection overlays, marquee and lasso as one SVG tree. Interaction, hit testing and
handles are all DOM. No Fabric canvas is in the interactive loop.

**Canvas + worker is the bulk/static path.** `src/components/annotationCanvasWorker.js` is an
OffscreenCanvas worker that imports `paintAnnotationCanvas` and paints annotations off the main
thread. It exists for pages dense enough that SVG node count hurts, and for export/flatten.

Performance techniques worth carrying:

- **Preview state in a ref, repaint driven by a counter.** Freehand samples accumulate in
  `freehandPointsRef`; the component re-renders only when `tick` bumps, once per coalesced
  pointermove batch. 120 Hz pen input does not cause 120 React renders per second.
- **`getCoalescedEvents`** is used to pull the full sample set from one pointermove.
- **Live drag frames never write the store.** A drag mutates a `currentAnnotations` clone or a
  `visualTransform`; the store is written once at pointerup. Combined with `checkpointPolicy`
  (§9) this keeps both React and the undo stack out of the frame loop.
- **Preview and commit share the geometry function** (§1.5) rather than being two code paths that
  must agree.
- **One shared overlay SVG** for marquee/lasso/handles, all `pointer-events: none` except the
  handles themselves.
- **`vectorEffect="non-scaling-stroke"`** on chrome (marquee band, handle rings) so it stays
  1–1.5 px at every zoom without recomputation.
- **`clampInverseScale(inv, 3)`** caps how large zoom-compensated chrome can grow.

---

## 8. Scrollbars

This is the part Plot does not have at all, and it is self-contained enough to lift wholesale.

### 8.1 Native scrollbars are killed globally

`src/styles.css`:

```css
* {
  scrollbar-width: none;          /* Firefox */
  -ms-overflow-style: none;       /* old Edge */
}
::-webkit-scrollbar { display: none; width: 0; height: 0; }
::-webkit-scrollbar-track,
::-webkit-scrollbar-thumb,
::-webkit-scrollbar-corner { display: none; background: transparent; }
```

The element still scrolls natively — `scrollLeft` / `scrollTop` / wheel / trackpad / touch all
work untouched. Only the painted chrome is suppressed. This matters: the custom bars are a
*skin over native scrolling*, not a reimplementation of scrolling. Keyboard paging, momentum
scrolling, and pinch-zoom all keep working for free.

### 8.2 The thumb math

`src/utils/pdfViewportScrollbar.js` — a pure function, no React, independently testable:

```js
const DEFAULT_EDGE_INSET      = 6;
const DEFAULT_MIN_THUMB_SIZE  = 36;

export function getViewportScrollbarAxis({
  viewportSize,      // visible extent along this axis (px)
  contentSize,       // scrollable extent along this axis (px)
  scrollOffset,      // current scrollLeft / scrollTop
  trackSize,         // length of the rail, already reduced for the shared corner
  edgeInset = DEFAULT_EDGE_INSET,
  minimumThumbSize = DEFAULT_MIN_THUMB_SIZE,
} = {}) {
  // ratio      = viewportSize / contentSize
  // rawSize    = trackSize * ratio
  // size       = clamp(rawSize, minimumThumbSize, usableTrack)
  // maxScroll  = max(0, contentSize - viewportSize)
  // travel     = max(0, usableTrack - size)
  // start      = edgeInset + travel * (maxScroll ? scrollOffset / maxScroll : 0)
  return { start, size, travel, maxScroll };
}
```

The two constants carry the feel: a **6 px inset** from each end so the thumb never collides with
the corner, and a **36 px minimum thumb** so a very long document still gives you something to
grab. `travel` is returned alongside `start` so the drag handler can invert the mapping without
recomputing — dragging the thumb by `d` px sets `scrollOffset = (d / travel) * maxScroll`.

### 8.3 The component

`src/components/PdfjsViewerContainer.jsx` hosts a `ViewportScrollbars` sub-component.

```js
const VIEWPORT_SCROLLBAR_SIZE     = 12;    // rail thickness, px
const VIEWPORT_SCROLLBAR_FADE_MS  = 200;   // opacity transition
const VIEWPORT_SCROLLBAR_HOLD_MS  = 700;   // visible after last activity
```

State: `visible`, `painted`, `hoveredAxis`, `measuredMetrics`.

**Appear / hide.** `showThenFade()` sets `visible = true` and arms a 700 ms timer; when it expires
the rails transition to `opacity: 0` over 200 ms. It is called on scroll, on wheel, on zoom, and
on pointer entry. `painted` is a second flag that lags `visible` so the thumb's
`pointerEvents` can be dropped to `none` once it is fully faded — an invisible thumb must not eat
clicks meant for the canvas.

**Measurement.** A `ResizeObserver` watches both the scroll container and the content and updates
`measuredMetrics`, so zoom changes, window resizes and page-count changes all re-derive the thumb
without a manual invalidation call.

**Shared corner.** Track length is reduced by the other bar's thickness when both are present:

```
horizontalTrackSize = width  - (verticalVisible   ? VIEWPORT_SCROLLBAR_SIZE : 0)
verticalTrackSize   = height - (horizontalVisible ? VIEWPORT_SCROLLBAR_SIZE : 0)
```

**Dragging.** `pointerdown` on a thumb records the grab offset and sets
`setPointerCapture`; `pointermove` maps travel back to `scrollOffset` through the `travel` /
`maxScroll` pair; `pointerup` / `pointercancel` release. `touchAction: 'none'` on the thumb so a
touch drag on the bar scrolls rather than panning the page.

**Styling.** Rails: `position: absolute`, `zIndex: 80`, `pointerEvents: 'none'`,
`opacity: visible ? 1 : 0` with a `${VIEWPORT_SCROLLBAR_FADE_MS}ms` opacity transition. Thumbs:
`position: absolute`, `background: '#878e97'`, `borderRadius: 999`, `cursor: 'grab'`,
`touchAction: 'none'`, `pointerEvents: painted ? 'auto' : 'none'`.

**Hover thickens the thumb, not the rail.** The rail is a constant 12 px; the thumb is 3 px thick
at rest and 6 px on hover:

```js
width: hoveredAxis === 'vertical' ? 6 : 3
```

That is the whole trick behind the feel — a hairline you can barely see, inside a 12 px hit zone,
that fattens when your cursor gets near. The rail's `pointerEvents: 'none'` plus the thumb's
`'auto'` means clicks pass through the rail to the canvas.

**Zoom and pan.** The bars are derived state, not authority. Zoom changes `contentSize`, the
`ResizeObserver` fires, and the thumb re-sizes. Panning changes `scrollOffset` and the thumb
re-positions. Nothing in the pan/zoom path has to know the scrollbars exist. There is no
overscroll allowance built into the thumb math — padding around the page is part of `contentSize`,
so the bars naturally cover the margin.

---

## 9. Undo/redo granularity

The mechanism is one field on the save call: `checkpointPolicy`.

- **`'skip'`** — write to the store, do not push an undo entry. Used for live drag frames, and for
  intermediate state changes that exist only so the next frame has no visible jump (mode switches
  mid-gesture, counter orbit→move handoff).
- **`'normal'`** — write and push one undo entry.

Source comment in `useSVGInteraction.js` (~L4221):

> *Live commits use `checkpointPolicy: 'skip'` so each frame writes to the store without spamming
> the undo stack; pointerup commits with `'normal'` for one undo entry per drag.*

Every terminal branch of `handlePointerUp` follows the same shape:

```js
roundCommittedAnnotationsGeometry(updatedAnnotations, [ds.annotationIndex]);
onSaveAnnotations(updatedAnnotations, {
  source: 'object:modified',
  action: 'move',            // or 'scale' | 'rotate' | 'endpoint-move'
                             //    | 'midpoint-move' | 'vertex-move'
                             //    | 'group-move' | 'group-resize' | 'group-rotate'
                             //    | 'delete'
  checkpointPolicy: 'normal',
});
```

So the rule is simply: **one gesture, one undo entry.** A 400-frame resize drag is one Cmd+Z.
Creation is one entry. A multi-kind delete is routed through a single batch checkpoint opener so
it is also one entry. Every save carries `source`, `action` and `interactionId`, and
`src/utils/historyHelpers.js` (`getHistoryDebugRows`) surfaces them in a debug table — a cheap
way to prove the granularity is what you think it is.

Hotkeys: `src/utils/undoRedoHotkeys.js` — `isUndoKeyEvent` matches Ctrl/Meta+Z,
`isRedoKeyEvent` matches Ctrl/Meta+Shift+Z.

---

## 10. Plot mapping

Vocabulary reminders, from `CONTEXT.md`, that constrain everything below:

- **Shape** is the drawn primitive (`src/document/shapes.ts`). **Figure** groups Shapes.
  **Group** is a selection grouping across kinds (`Group` in `src/document/select.ts`, members are
  `PickItem`s of kind `device | shape | note | marker`). **Layer** controls visibility and lock.
- **Viewport vs Sheet** coordinates are distinct. Shape geometry is Sheet-space inches. The
  Viewport has its own box (`viewportBoxInches`) and notes/markers are stored relative to it.
  Nothing in this note may blur the two.
- **15° is Plot's locked shift-snap** (`SHIFT_STEP_DEG = 15` in `src/document/geom.ts`). Survey
  uses 45° for polyline segments and single-shape rotation. **Do not import 45°.** Import the
  *soft snap idea*, applied at 15°.
- Plot units are inches at `PX_PER_IN = 96` (`src/sheet/camera.ts`). Every Survey page-unit number
  quoted above must be converted, not copied.
- Plot has **no undo/redo at all**. `persistOpen()` writes the `.plt`; there is no history stack.

### 10.1 Drawing interaction model

**Today.** `src/sheet/draw-ui.ts` owns a single `DrawSession` (`{ tool, points, cursor, shift,
snap, stroke }`) for all tools, split by `DRAW_TOOLS` / `STREAM_TOOLS` / `CLICK_DRAW_TOOLS`.
`addDrawPoint` accumulates, `finishDraw` commits, `cancelDraw` aborts, `appendStreamPoint` feeds
pen/freehand, `paintDrawOverlay` draws the live preview into `[data-draw-overlay]`.
`src/sheet/desk.ts` binds pointer events on the viewport. Line and arrow are **click-click**, not
drag-out. Escape is handled in `main.ts`'s global keydown: it calls `resetDrawSession()` and
returns the tool to `select`. Tools stay armed after a commit (`drawCommit` does not reset
`state.tool`) — matching Survey.

**Changes.**

1. Add a **drag-out** path for line, arrow, rectangle and circle alongside the existing
   click-click path: pointerdown arms, pointermove previews, pointerup commits. Keep click-click —
   it is better for precise work — and let a pointerup that travelled less than the gate fall back
   to "first point placed". This is the single biggest feel change.
2. Move `pointermove` / `pointerup` / `pointercancel` for an in-flight draw gesture onto
   `window`, filtered by `pointerId`. Today they are bound to the viewport element, so a drag that
   leaves the desk strands the session.
3. Null the session ref **synchronously** at the top of `finishDraw`.
4. Add the abort paths: `pointercancel` discards; a wheel-zoom or pinch during a stream tool
   commits the ink first (Plot's `nextWheelZoom` in `camera.ts` is the hook point); a second
   touch point cancels.
5. Replace hard throws with silent no-ops for sub-threshold gestures. Plot's
   `requireInkPoints` throws `"… is too short"` and `main.ts` surfaces it via `setStatus(…,
   "error")`. A click with the line tool armed should produce nothing and say nothing. Convert the
   gates to: line/arrow `distance > screenFloor(zoom, 3)`; rect/circle `> screenFloor(zoom, 2)` on
   an axis; keep `MIN_INK_IN` for pen.
6. Add a **click-vs-drag threshold** (5 screen px) and a **post-drag cooldown** (~400 ms) before
   anything can interpret a subsequent click as a double-click. Plot has neither.
7. Make the rect/circle preview call the *same* geometry function the commit uses. Today
   `paintDrawOverlay` builds a synthetic draft `Shape` and calls `svgForShape`, which is close but
   not guaranteed identical to what `applyAction` produces.
8. Match the preview styling: line/arrow preview dashed `5,5` at 0.6 opacity **with no arrowhead**;
   rect/circle preview solid and identical to the commit; pen preview a raw centreline.
9. Keep Plot's snap indicator (`.snap-mark`) — Survey has nothing like it.

### 10.2 Selection and editing

**Today.** This is Plot's largest gap. `desk.ts` handles `pointerdown` on `[data-shape-id]` and
calls `onSelectItems([{ kind: "shape", id }])`. That is the whole of shape selection. There is:

- **no move** — no `moveShape` action exists in `src/document/`;
- **no resize** — `[data-resize-handle]` and `renderResizeLayer` in `src/sheet/select-ui.ts` are
  **Device-only**;
- **no rotate**;
- **no endpoint drag** for lines/arrows;
- **no keyboard nudge** (arrow keys nudge the Underlay only, via `nudgeUnderlay`);
- **bend only** — `[data-bend-handle]`, a `.bend-handle` circle at the midpoint of a selected
  line/arrow, radius `Math.max(7, screenFloor(zoom, 7))`, live-updating the path on pointermove
  (`draw-ui.ts` L303, `desk.ts` L1550–1562 and L1796–1810). Survey's equivalent, including the
  10 px snap-to-straight, already exists as `snapStraight` / `STRAIGHT_SNAP_PX = 10` in
  `geom.ts` and `bendLineGeom` in `shapes.ts`.

Hit testing: `shapeHitsPoint` in `shapes.ts` uses `apertureIn + shape.stroke.weightIn / 2 + 0.06`.
The SVG hit target in `svgForShape` (`draw-ui.ts`) is already screen-aware:
`Math.max(screenFloor(zoom, 14), shape.stroke.weightIn * px + 12)` — note the `+ 12` is in
*pixels* while `weightIn * px` is the scaled stroke, which is correct, and the 14 px floor is
Survey's 12 with a little more margin. **Keep this; it is already right.**

Selection marquee is in good shape: `desk.ts` runs `pickCorner` / lasso with a 0.08 in travel
threshold, and `select.ts` implements `pickByWindow` (fully inside), `pickByCrossing` (overlap)
and `pickByLasso`, with left-to-right vs right-to-left choosing window vs crossing in
`desk.ts` L1923–1929 — the same AutoCAD semantics as Survey.

**Changes.**

1. Add document actions: `moveShapes(ids, dxIn, dyIn)`, `resizeShape(id, box)`,
   `rotateShape(id, deg)`, `setShapeEndpoint(id, which, point)`. `scaleShape` already exists in
   `shapes.ts` and can back the resize action.
2. Build a shape selection overlay, structured like `select-ui.ts`'s device resize layer but
   driven by `shapeBox`. Handle set per geometry kind:
   - `rect`, `circle`, `polyline`(closed), `cloud`, `text`, `callout` → 8 handles + rotation arm;
   - `line`, `arrow` → 2 endpoint handles + the existing bend handle;
   - `polyline`(open), `pen`, `freehand` → bbox handles; per-vertex editing is optional and can
     wait.
3. Port `handleStyle.js` verbatim as a Plot module: white fill, `#4a90e2` ring, 1.5 ring width,
   5.5 primary radius, 4 secondary. Plot's current `.bend-handle` is `#fbfaf7` fill / `#1f4e79`
   stroke / width 2 — reconcile to one palette and put it in `styles.css` next to
   `.shape-text.is-selected`.
4. Port the `sqrt(inverseScale)` sizing and the `clampInverseScale(inv, 3)` cap. In Plot terms
   `inverseScale = 1 / zoom`, so `r = 5.5 * Math.sqrt(1 / Math.max(zoom, MIN_ZOOM))` clamped at
   `sqrt(3)`. Note this is *different* from Plot's existing `screenFloor`, which is a hard
   `px / zoom` — the sqrt version is what makes handles feel right rather than ballooning.
5. Port `getAdaptiveSelectionHandleSpec` culling so a short line or a tiny rect does not drown in
   handles.
6. Port `getCursorForHandle`, including the rotation offset.
7. Add **keyboard nudge** — Survey lacks it and a shop-drawing tool needs it. Suggested:
   arrow = 1/16 in, Shift+arrow = 1/4 in, Ctrl+arrow = 1/64 in, reusing the `moveShapes` action.
   Respect layer lock via `isLayerLocked`.
8. Extend marquee modifiers: Shift unions, Alt subtracts, Alt wins. Today `onSelectWindow` /
   `onSelectCrossing` always replace.
9. Restyle the marquee to Survey's colours: window `rgba(0,100,255,0.15)` fill /
   `rgba(0,100,255,0.8)` solid stroke; crossing `rgba(0,200,100,0.15)` fill /
   `rgba(0,200,100,0.8)` dashed `5,5`; `vectorEffect="non-scaling-stroke"` on both.
10. **Delete is currently modal.** `Delete`/`Backspace` on a selection routes to
    `promptDeleteSelection()` → a resequence-vs-gap dialog, because Devices carry numbering.
    That prompt is correct for Devices and wrong for Shapes. Gate it: if the selection is
    shapes-only, delete immediately with no dialog.
11. Every edit must respect `Group` expansion (`expandGroups`) and `Layer` lock/hidden, the same
    way `pickablesOnSheet` already does.

### 10.3 Arrowheads

**Today.** `arrowHead()` in `draw-ui.ts`:

```ts
const size = Math.max(sizeIn * px, screenFloor(zoom, 10));
const left  = { x: x - Math.cos(angle - 0.4) * size, y: y - Math.sin(angle - 0.4) * size };
const right = { x: x - Math.cos(angle + 0.4) * size, y: y - Math.sin(angle + 0.4) * size };
return `<polygon class="shape-head" points="${x},${y} ${left.x},${left.y} ${right.x},${right.y}" fill="${color}" />`;
```

`DEFAULT_ARROW_IN = 0.18`, `DEFAULT_WEIGHT_IN = 0.015` (`shapes.ts`). `Arrowheads` is
`{ start, end, sizeIn }` — Plot already models both ends, and `defaultHeads()` defaults
`start: false`, `end: true`, matching Survey's tool default.

Differences to fix:

1. **Size is decoupled from weight.** Plot's 0.18 in head on a 0.015 in line is a 12× ratio, where
   Survey uses 3×. Change the default to `sizeIn = max(3 * weightIn, screenFloor(zoom, 8) )`
   evaluated at render, or store `sizeIn` and default it to `3 * weightIn` at creation. The 12×
   ratio is why Plot's arrows read as clip-art.
2. **The tip is the endpoint.** Plot puts the polygon tip exactly at `b`; Survey centres the head
   on the endpoint with the tip `2/3 headSize` beyond and the base `1/3 headSize` behind. Adopt
   Survey's frame.
3. **No body inset.** Plot draws the full-length line under a solid head. Invisible for a solid
   triangle, fatal the moment open heads exist. Add `lineEndingBodyInset` and shorten the path.
4. **`screenFloor(zoom, 10)` makes the head grow as you zoom out**, which is a screen-constant
   floor on a world quantity — deliberate, and it keeps arrows visible on a zoomed-out sheet.
   Survey's floor is in page units instead. Keep Plot's screen floor but lower it to match
   Survey's relative weight (8 px), and cap it so the head cannot exceed the line's own length.
5. Plot has exactly one head shape. Add at least `NONE`, `SOLID_TRIANGLE`, `OPEN_TRIANGLE` and
   `OPEN_CIRCLE`, resolved per end, so a `LineGeom` and an `ArrowGeom` become one geometry with
   two end styles. This also lets the Callout leader (which currently hardcodes
   `DEFAULT_ARROW_IN`) share the code.

### 10.4 Snapping and constraints

**Today, and better than Survey.** `src/document/snap.ts` implements `SnapKind` of
`endpoint | midpoint | center | intersection | perpendicular | nearest`, with `geometryForSnap`
collecting candidates from Shapes *and* Devices, `snapPoint` picking the best by priority, and
`apertureInches(zoom, SNAP_APERTURE_PX = 16)` converting a screen aperture to inches.
`constrainSegmentTo15(from, to, shiftHeld)` in `geom.ts` applies the locked 15° step.
`resolveDrawPoint` in `draw-ui.ts` composes snap then constraint, and `paintDrawOverlay` renders a
`.snap-mark` badge tagged with `data-snap-kind`.

**Changes.** Small and additive:

1. Extend snapping and 15° constraint to **editing**, not just drawing — endpoint drags, moves and
   the bend handle should all run through `resolveDrawPoint`-equivalent logic. Today snapping is
   creation-only.
2. Adopt **soft snapping for rotation**: snap to the nearest 15° only within ±3°, so free rotation
   stays free. Do *not* soft-snap `constrainSegmentTo15` — that is an explicit Shift-held mode and
   should stay hard.
3. Add Shift = aspect lock on corner resize handles, with per-axis sign preserved.
4. Keep the 10 px straighten on bend/endpoint release (`STRAIGHT_SNAP_PX` already equals Survey's
   threshold) and keep it silent — no indicator during the drag.

### 10.5 Stroke and style

**Today.** `StrokeStyle = { weightIn, dash, color }`, `DEFAULT_WEIGHT_IN = 0.015`,
`MIN_WEIGHT_IN = 0.004`, `MAX_WEIGHT_IN = 0.25`, `DEFAULT_DASH = [0.08, 0.05]`, default colour
`#16324f`. `strokeAttrs` in `draw-ui.ts`:

```ts
const width = Math.max(stroke.weightIn * px, screenFloor(zoom, 1.35));
// stroke-linecap="round" stroke-linejoin="round"
```

Caps and joins already match Survey. Dash is stored in inches and scaled — correct, and better
than Survey's unitless arrays.

**Changes.**

1. There is **no opacity and no fill** on `StrokeStyle`. Closed shapes (`RectGeom`, `CircleGeom`,
   closed `PolylineGeom`, `CloudGeom`) render `fill="none"` unconditionally. Add `fill` and
   `fillOpacity`, and compose colour+opacity into rgba at render the way
   `composeAnnotationColor` does. Keep stroke and fill opacity independent.
2. Plot's `screenFloor(zoom, 1.35)` minimum visible stroke is a **deviation from Survey**, which
   lets visible strokes thin freely and floors only the hit target. Plot's choice is right for a
   shop drawing zoomed out to fit — keep it.
3. Adopt the **`drawn-centered-stroke`** convention explicitly: decide once whether a stored rect
   box is the stroke centreline or the outer edge, document it in `CONTEXT.md`, and make preview
   and commit agree. Today `shapeBox` pads by `max(weightIn/2, 0.02)`, which implies centreline —
   but the draw preview does not inset, so a thick rectangle's preview and commit differ.
4. Round committed geometry to a fixed decimal grid, and if scale factors ever enter the model,
   round those on a much finer grid (Survey's `1e-6` lesson).

### 10.6 Eraser and trim

**Today.** Plot has two distinct tools, and they are *different from Survey*:

- **Erase** (`desk.ts` L1616–1626, `eraseSwipe`): a click deletes a whole Shape via the `eraseAt`
  action; a swipe carves Pen strokes via `partialEraseOn` → `carvePolyline` in
  `src/document/ink.ts`, with `ERASE_RADIUS_IN = 0.16` and `MIN_INK_IN = 0.08`. `carvePolyline`
  is a **centreline interval split**: it marks each segment `keep` if it is farther than the radius
  from the swipe, then emits the surviving runs as separate polylines, dropping pieces shorter
  than `MIN_INK_IN`.
- **Trim** (`src/document/trim.ts`, `trimShapeOn`): click the part to throw away, with
  `trimApertureIn(zoom) = max(0.12, apertureInches(zoom, 14))`. This is a CAD trim, which Survey
  has no equivalent of. **Keep it.**

**Changes.**

1. Survey's target semantic is **region subtraction**, not centreline split — the visible
   difference is a shallow rounded scallop versus a square-ended gap. Whether to migrate
   `carvePolyline` is a real decision with real cost. Recommendation: **defer**. Plot's split is
   correct for line-work, the scallop mainly matters for thick highlighter-style ink, and Plot has
   no highlighter. Record it as a known difference.
2. **Do adopt the eligibility policy.** Port `isPartialEraseEligible`: pen/freehand carve;
   everything else whole-deletes. Plot already behaves this way implicitly; make it explicit and
   named so the rule survives the next change.
3. Add a **live eraser cursor ring** sized `ERASE_RADIUS_IN * px` — Survey's `eraserCursorPos` /
   `eraserCursorRef`. Plot's erase is currently invisible until something disappears.
4. Make the eraser radius adjustable (Survey: diameter 20 page units, user-settable) rather than
   the fixed `ERASE_RADIUS_IN`.
5. Keep the SVG surface mounted through the whole erase gesture. Plot already does this by
   construction; do not "optimize" it into a canvas swap.

### 10.7 Rendering

**Today.** Pure SVG, string-built. `renderDeskHtml` in `desk.ts` builds markup; `svgForShape` in
`draw-ui.ts` emits each Shape as a `<g class="shape-mark" data-shape-id="…">` containing an
invisible hit path plus the visible path; `paintDrawOverlay` writes previews into a separate
`[data-draw-overlay]` SVG via `insertAdjacentHTML`. No canvas, no worker, no virtualization.

**Changes.**

1. **Do not add a worker.** Survey's worker exists for hundred-page PDFs with thousands of
   imported ink paths. A Plot sheet has tens to low hundreds of Shapes. SVG is the right surface
   and the interactive one in Survey too.
2. **Do stop re-rendering the whole desk on every frame.** `main.ts`'s `render()` rebuilds markup
   from state. During a drag that is the wrong granularity. Follow the `bending` precedent in
   `desk.ts` L1796–1810, which mutates the live SVG node's `d` attribute directly and only commits
   at pointerup — generalize that into a "live transform" path used by move, resize, rotate and
   endpoint drags.
3. **Coalesce pointer input.** Use `getCoalescedEvents()` for pen/freehand and keep the
   accumulating points in a ref, repainting once per batch. Plot's `appendStreamPoint` currently
   repaints per event.
4. Keep the separate overlay SVG for previews, marquee and handles, all `pointer-events: none`
   except handles.
5. Use `vector-effect="non-scaling-stroke"` on chrome (marquee band, handle rings) instead of
   computing `screenFloor` for it.

### 10.8 Scrollbars

**Today.** Plot uses **native browser scrollbars**. `styles.css` sets `.desk { overflow: auto; }`,
and `desk.ts` drives `scrollLeft` / `scrollTop` through `camera.ts` helpers
(`contentPointUnderPointer`, `scrollToKeepContentPoint`, `centerScroll`, `fitZoom`, `fillZoom`,
with `PX_PER_IN = 96`, `MIN_ZOOM = 0.04`, `MAX_ZOOM = 8`, `ZOOM_STEP = 1.12`). There is no custom
scrollbar code and no scrollbar styling anywhere in `styles.css`.

**This is the cleanest lift in the whole report**, because Survey's bars are a skin over native
scrolling and Plot already scrolls natively.

1. Add the global native-scrollbar suppression to `styles.css` — but **scope it to `.desk`**, not
   to `*`. Survey hides them app-wide; Plot has panels, popovers and the schedule dock where a
   native bar is the right answer.
2. Port `pdfViewportScrollbar.js` as `src/sheet/scrollbar.ts`, unchanged in substance:
   `EDGE_INSET = 6`, `MIN_THUMB_SIZE = 36`, returning `{ start, size, travel, maxScroll }`. It is
   pure, so unit-test it in `test/` the way Survey does.
3. Port `ViewportScrollbars` as a vanilla-TS binder over the existing `.desk` element:
   `SIZE = 12`, `FADE_MS = 200`, `HOLD_MS = 700`; `visible` / `painted` / `hoveredAxis` as local
   state; `ResizeObserver` on the desk and the desk-stack; rails `pointer-events: none`, thumbs
   `pointer-events` only while painted; thumb `#878e97`, `border-radius: 999px`, `cursor: grab`,
   `touch-action: none`; 3 px at rest, 6 px on hover; shared-corner track reduction.
4. Call `showThenFade()` from Plot's existing wheel/zoom/pan handlers in `desk.ts` so the bars
   flash on zoom as well as on scroll.
5. **`z-index` matters.** Survey uses 80. Plot has `.viewport-tools`, `.sheet-tools`,
   `.layers-panel`, `.schedule-dock` and `.context-menu` layered over the desk — pick a value
   below all of those and above the sheet.
6. Add the rails' container to the `startPan` bail-out selector list in `desk.ts` L745, alongside
   `[data-underlay]` and `[data-device]`, so grabbing a thumb never starts a pan.

### 10.9 Undo/redo

**Today.** Plot has **no undo and no redo**. Every action goes `applyAction` →
`persistOpen("Saved …")`, which writes the `.plt`. `state.document` is a single immutable snapshot
with no history either side of it.

**Changes.** The immutability is the gift here — an undo stack over `PlotDocument` snapshots is
straightforward.

1. Add `history: { past: PlotDocument[], future: PlotDocument[] }` to app state, capped
   (50 entries is plenty; the documents are small).
2. Adopt Survey's field by name: every `applyAction` call site passes
   `checkpointPolicy: 'normal' | 'skip'`. Live drag frames pass `'skip'`; the pointerup commit
   passes `'normal'`. **One gesture, one undo entry.**
3. Route multi-item operations (delete a mixed selection, group move) through a single checkpoint
   so one Ctrl+Z restores the whole thing.
4. Bind Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z in `bindGlobalKeys()`, skipping when focus is in an
   input, textarea or select — `main.ts` L2655 already has that guard pattern.
5. Debounce persistence against the history stack, not against the frame loop. `persistOpen` is
   already debounced 280 ms in `nudgeUnderlay`; use the same shape.

---

## 11. Ordered implementation checklist

Each step is independently shippable and leaves the app working.

**Phase A — scrollbars (self-contained, highest feel-per-line)**

1. Scope native-scrollbar suppression to `.desk` in `src/styles.css`.
2. Add `src/sheet/scrollbar.ts` — pure `getViewportScrollbarAxis` port, `EDGE_INSET = 6`,
   `MIN_THUMB_SIZE = 36`.
3. Add `test/scrollbar.test.ts` covering thumb size clamping, `travel`, and the `maxScroll = 0`
   edge case.
4. Add `bindViewportScrollbars(desk)` in `src/sheet/` — rails, thumbs, `ResizeObserver`,
   `showThenFade`, thumb drag with pointer capture, hover thickening, shared corner.
5. Wire `showThenFade()` into the wheel/zoom/pan handlers in `desk.ts`; add the rail container to
   the `startPan` bail-out selector.

**Phase B — undo/redo spine (everything after this depends on it)**

6. Add the history stack and `checkpointPolicy` to `applyAction` call sites in `main.ts`.
7. Bind Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z.
8. Route the existing multi-item delete through one checkpoint.

**Phase C — drawing feel**

9. Move in-flight draw pointer handlers to `window`, filtered by `pointerId`; null the session ref
   synchronously at commit.
10. Add drag-out for line, arrow, rectangle and circle, keeping click-click as the fallback.
11. Replace sub-threshold throws with silent no-ops; add the 5 px click-vs-drag threshold and the
    ~400 ms post-drag double-click cooldown.
12. Add the `pointercancel` / pinch / zoom-mid-stroke abort paths.
13. Make rect/circle preview share the commit geometry function; restyle line/arrow preview to
    dashed `5,5` at 0.6 opacity with no head.

**Phase D — arrowheads**

14. Add a per-end arrowhead style enum (`NONE`, `SOLID_TRIANGLE`, `OPEN_TRIANGLE`, `OPEN_CIRCLE`)
    to `Arrowheads`; default `arrow` to solid-on-end, `line` to none-on-both.
15. Re-base head size on `3 * weightIn` with a `screenFloor(zoom, 8)` floor, capped at the line
    length.
16. Re-centre the head polygon on the endpoint (`+2/3` / `-1/3`).
17. Add `lineEndingBodyInset` and shorten the shaft; point the Callout leader at the same code.

**Phase E — selection and editing**

18. Add `moveShapes`, `resizeShape`, `rotateShape`, `setShapeEndpoint` actions in
    `src/document/`, with `Group` expansion and `Layer` lock enforcement, plus tests.
19. Port `handleStyle` constants and the `sqrt(inverseScale)` sizing with the ×3 clamp; reconcile
    `.bend-handle` onto the same palette.
20. Build the shape selection overlay: per-kind handle sets, `getAdaptiveSelectionHandleSpec`
    culling, `getCursorForHandle` cursors.
21. Implement move / resize / rotate / endpoint drags with live DOM mutation and a single
    `'normal'` checkpoint at pointerup.
22. Run edit-time points through snapping and the 15° constraint; add soft ±3° 15° rotation snap
    and Shift aspect-lock on corner handles.
23. Add keyboard nudge (1/16 in, Shift 1/4 in, Ctrl 1/64 in).
24. Add Shift-union / Alt-subtract to the marquee; restyle it to the blue-window /
    green-crossing palette with `non-scaling-stroke`.
25. Make Delete immediate for shapes-only selections; keep the resequence/gap dialog for Devices.

**Phase F — eraser and rendering polish**

26. Name and enforce the partial-erase eligibility policy; add the live eraser cursor ring; make
    the radius adjustable.
27. Generalize the `bending` live-mutation pattern so drags never call the full `render()`.
28. Coalesce pointer events for pen/freehand and repaint once per batch.
29. Add `vector-effect="non-scaling-stroke"` to marquee and handle chrome.

**Deliberately not doing:** the annotation canvas worker, region-subtraction erase, Survey's 45°
steps, and Survey's app-wide native-scrollbar suppression.
