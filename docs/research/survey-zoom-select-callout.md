# Survey zoom, select, callout — steal notes for Plot

Local Survey path `C:\Users\icalvo\Projects\Survey` was missing. Findings are from [Kal-Voe/Survey](https://github.com/Kal-Voe/Survey) at `9a5260c` (2026-08-20). Survey's product is annotation on a PDF. Plot authors a contractor Sheet: paper, title block, Viewport, Underlay, Notes, Markers, and Text boxes.

Plot terms follow `CONTEXT.md`. Do not import Survey's word "annotation."

## 1. Cursor-centric zoom

Survey wheel-zoom holds the content point under the cursor. It does not zoom about the page center, except as a fallback when the document already fits inside the scroller.

### Who owns what

| File | Owns | Does not own |
|---|---|---|
| `src/components/PdfjsViewerContainer.jsx` | Live wheel / pinch gesture, cursor capture, CSS preview, settle scroll | Fit-mode preference |
| `src/utils/pdfZoomMath.js` | Scale-from-delta (`getWheelZoomScale`) and document min-scale | The live cursor-anchor path |
| `src/utils/zoomController.js` | `fitPage` / `fitWidth` / `fitHeight` / `manual` + localStorage | Cursor, wheel, CSS transform |

`PdfjsViewerContainer` file header states the point of owning the renderer: "cursor-anchored zoom that holds (CSS-transform during the gesture, re-raster on settle)" (`PdfjsViewerContainer.jsx:10-11`). Overlay hosts live inside the transformed content node, so markup rides the same preview.

`zoomController.js` is explicit: "Pure scale math only — does not own SVG viewBox zoom rendering" (`zoomController.js:1-7`). `PDFViewer.jsx` uses it for toolbar fit / persist (`PDFViewer.jsx:22535`). It never sees `clientX`.

`pdfZoomMath.js` exports `getClampedZoomTranslation` (`pdfZoomMath.js:8-31`), which computes `(1 - factor) * anchor` and only recenters when the projected content is smaller than the viewport. **Nothing in `src/` imports it.** The live viewer reimplements anchoring as page-fraction math in `resolveGesturePreview` / `applyAnchoredScale`. Steal the *idea* (keep the cursor's content point), not that unused helper.

### Exact wheel path

1. **Modifier gate.** Plain wheel scrolls. Zoom only starts if `ctrlKey` or `metaKey` is down (`PdfjsViewerContainer.jsx:1221-1223`). Browser pinch usually arrives as Ctrl+wheel.

2. **Cursor in scroller space.** `cursorX/Y = clientX/Y - scrollerRect` (`PdfjsViewerContainer.jsx:1224-1226`). First tick of a gesture stores:
   - `originCursorX/Y` — where the pointer sits in the viewport
   - `originContentX/Y` — `scrollLeft/Top + cursor` — the content point under that pointer (`PdfjsViewerContainer.jsx:1227-1234`)

3. **Scale from delta.** `getWheelZoomScale` multiplies current scale by `exp(-cappedDelta * log(1.1)/100)`: one 100 px notch ≈ ×1.1, clamped to 0.01–40 (`pdfZoomMath.js:76-89`, used at `PdfjsViewerContainer.jsx:1251-1258`). Live preview is `liveZoom = previewScale / committedScale`, not an immediate re-raster.

4. **Preview.** Content node gets `transform: translate(...) scale(...)` with `transformOrigin` at the captured content point (`PdfjsViewerContainer.jsx:2075-2206`). Comment at `2201-2205`: overflowing axes are cursor-anchored; a fitting axis stays pinned to the viewport centre so a short document does not drift.

5. **Anchor math.** `resolveGesturePreview` (`PdfjsViewerContainer.jsx:1035-1079`) finds the page under `originContentY`, stores the cursor as fractions of that page (`fracX`, `fracY`), then maps those fractions through the new scale. Target scroll is `newContentPoint - cursor`, clamped to future scroll bounds. `applyAnchoredScale` (`PdfjsViewerContainer.jsx:1082-1115`) does the same for toolbar / keyboard zoom, writing `pendingAnchorRef`.

6. **Settle.** 110 ms after the last wheel tick (`SETTLE_MS`, `PdfjsViewerContainer.jsx:69`), `commitGesture` (`PdfjsViewerContainer.jsx:1150-1178`) commits `preview.left/top` into `pendingAnchorRef`. A `useLayoutEffect` (`PdfjsViewerContainer.jsx:971-993`) writes `scrollLeft` / `scrollTop` after the new scale lays out. That is why the point under the cursor does not jump.

**For Plot:** steal "content point under the pointer stays under the pointer." Apply it to **Sheet zoom** (how big our paper is on the monitor), not to Underlay PDF user-space. If the wheel zooms the architect page and the title block scales as ink on that page, Plot became Survey.

## 2. Selection: window vs crossing (not a lasso)

Survey has **no freeform lasso**. `lasso` does not appear under `src/`. The pick gesture is an AutoCAD-style **rectangular marquee**. Group is a later `groupId` stamp (`src/utils/annotationGroups.js:1-17`), not the pick itself. That matches Plot: Group is a saved bundle; the pick is Window / Crossing / (Plot-wanted) Lasso.

### Exact behavior

Pure math: `src/utils/marqueeSelection.js`. Pointer wiring: `src/hooks/useSVGInteraction.js`. Paint: `src/components/SVGAnnotationLayer.jsx`.

Direction is **only** start-X vs end-X (`marqueeSelection.js:44-46`):

| Drag | Direction | Hit test | Paint |
|---|---|---|---|
| Left → right (`endX >= startX`) | `window` | Object must be **fully inside** the rect | Solid blue fill `rgba(0, 100, 255, 0.15)`, stroke `0.8` (`SVGAnnotationLayer.jsx:5040-5061`) |
| Right → left (`endX < startX`) | `crossing` | Object **intersects** the rect (bbox reject, then geometry) | Dashed green (`strokeDasharray="5,5"`), fill `rgba(0, 200, 100, 0.15)` |

Rect is always normalized (`getMarqueeRect`, `marqueeSelection.js:48-54`). Dragging down vs up does not change the mode.

**Window** uses `isObjectFullyInRect` after converting the stored Fabric JSON to a shape (`marqueeSelection.js:215-222`). **Crossing** first requires AABB overlap, then `doesRectIntersectObject` (`marqueeSelection.js:223-235`). Callouts are a separate list: window needs tip + knee + text-box corners all inside; crossing hits if the box or either leader segment intersects (`marqueeSelection.js:154-171`, `238-260`).

Min drag is **5 page px** (`MIN_DRAG_PX`, `marqueeSelection.js:42`). Below that, release is a click: unmodified empty click deselects (`useSVGInteraction.js:2716-2721`).

### How you switch modes

There is **no toolbar toggle**. You pick the Select tool, press on empty SVG space, and drag (`useSVGInteraction.js:1104-1130`). Crossing vs window flips live as the pointer crosses the start X.

Modifiers (`useSVGInteraction.js:1111-1123`, `2782-2828`):

- **None** — replace the selection (empty marquee clears).
- **Shift** — union (add hits). Empty + Shift is a no-op.
- **Alt** — subtract. Alt wins if both Shift and Alt are held.
- **Escape** cancels an in-flight marquee (`useSVGInteraction.js:291-299`).

Viewers never marquee: `ReadOnlyGate` kills pointer events on the SVG root (`marqueeSelection.js:265-275`).

**For Plot:** steal Window / Crossing by drag direction, the 5 px threshold, and Shift/Alt. If Isaiah wants a Lasso, Plot must author it — Survey does not have one. Do not steal Survey's collab `filterMarqueeHits` / author-id gate.

## 3. Callouts, arrows, Text boxes

Three different objects. None of them is a Plot Note or Marker.

### Callout (leader + box)

A Survey callout is its own record, not a Fabric shape. `createCallout` (`src/components/Callout/types.js:210-223`) stores **normalized 0–1 page fractions**:

- `arrowTip` — where the head sits
- `knee` — bend
- `textBoxPosition`, `textBoxWidth`, `textBoxHeight`
- `text`, `style` (border, fill, font, 6 arrowhead styles, solid/dashed/dotted leader)

**Draw.** Callout tool + pointer-down on empty SVG (`SVGAnnotationLayer.jsx:4675-4691`) starts a drag. Down = tip. Drag places the box. Knee is auto: 40 page px from the tip toward the box center (`SVGAnnotationLayer.jsx:1121-1142`). Short clicks (< 4 px) cancel (`SVGAnnotationLayer.jsx:1113-1117`). Ghost while dragging: dashed box + two leader segments + solid triangle (`SVGAnnotationLayer.jsx:4906-4946`).

**Paint.** `renderCallout` (`svgAnnotationRenderers.jsx:1322-1515`) denormalizes to page px, runs `calculateCalloutConnection` (`calloutGeometry.js:241`) so line 1 hits the box edge (not the center), line 2 runs knee → tip, and the arrowhead uses the same six styles as the Arrow tool. Parts are tagged `data-callout-part` (`arrowTip`, `knee`, `textBox`, `line1`, `line2`) for later drag.

This is markup **on the source PDF page**. It is not a numbered Note in a NOTES list, and it is not a Marker (Plot's triangle that retargets a Note).

**Plot adds more arrows (2026-11-17).** Survey's callout has one tip. Plot's can have more, as AutoCAD's multileader does (MLEADEREDIT Add leader, Remove leader), so one note like "(4) WAPs MOUNTED AT 10'-0" AFF" points at every device it covers. The extra tips sit in `more` on the Callout (absent on older jobs). Each extra arrow leaves the box edge nearest its own tip and looks the same on the desk and in the PDF. Right-click a Callout: Add arrow, then click where it points (snaps apply); on an arrow, Remove arrow. Each tip has its own grip to drag, and Delete or Alt-click on it takes that arrow away. Code: `src/document/callout-arrows.ts`, `src/sheet/callout-arrow-ui.ts`.

### Arrow (and Line)

A Fabric `Line` with `tool: 'arrow'` (or `'line'`). Commit: `buildLineCommitJSON` (`annotationCreationCommit.js:202-257`). Drag start → end on the SVG (`SHAPE_CREATION_TOOLS` includes `'arrow'`, `SVGAnnotationLayer.jsx:261`). Length under 3 pt is discarded.

Storage is center-relative `x1..y2` plus `left/top/width/height` — Fabric's line contract. Optional `data.midpoint` bends it into a quadratic (`svgAnnotationRenderers.jsx:523-534`). Arrow tool stamps `data.arrowheadStyle`; Line must not inherit the toolbar default or every line grows a head (`annotationCreationCommit.js:245-253`).

**Paint.** `renderLine` (`svgAnnotationRenderers.jsx:546+`): `<line>` or curved `<path>`, then `buildArrowheadRenderSpec` for the six heads.

### Text box

A Fabric `Textbox` in the page annotation list (`type: 'Textbox'`). **Not** a callout. An old `viewerShared.js:37` comment still says the text tool creates "text-only callouts." That path is gone: `Callout/` now only has `types.js`. Current path:

1. Text tool mounts a page-sized overlay in `PDFViewer.jsx:31445-31545`.
2. Click-to-place, or drag > 10 CSS px to set wrap width (dashed blue preview).
3. `setEditingAnnotation({ isNewText: true, clickPosition, textBoxWidth })`.
4. `TextEditOverlay` is a same-surface `contentEditable` (`TextEditOverlay.jsx:1-13`).
5. Commit via `buildNewTextCommitJSON` (`textEditCommit.js:118-165`): page-space `left/top/width/height`, Helvetica 16, optional stroke. Blank text discards.

**Paint.** `renderText` (`svgAnnotationRenderers.jsx:1138-1293`): wrapper `<g>` translated to `left/top`, optional fill/border rects, glyphs in a `foreignObject` with a 6 px gutter (`TEXT_PADDING`). Double-click / text-tool hit on an existing box re-enters the overlay.

Plot's **Text box** is the analog (free text on the plan, not a numbered Note). Steal the *object* (box + wrap + type-in-place), not Survey's overlay-on-PDF-page glue.

## 4. What Survey must not become in Plot

Survey is an annotation-on-PDF product: the source page *is* the page, wheel zoom magnifies that page, and every callout, arrow, and text box is stored in that page's user space so it can be baked back onto the same file. Plot authors a contractor Sheet. The architect or GC plan is an Underlay inside a Viewport; Notes live in the NOTES list; a Marker points at a Note; a Text box is free text on our plan. If Plot copies Survey's viewer — cursor-zoom the Underlay, store leaders and boxes in Underlay PDF units, treat the title block as chrome that rides their page — we shipped Survey with a different name. Sheet zoom belongs on our paper. The Underlay is a placed background we can nudge. Callout-like leaders, if we take them, are Sheet or Viewport objects, not markup on their PDF.

## Steal for Plot

- **Cursor-centric Sheet zoom.** Capture the content point under the pointer (`originContent = scroll + cursor`), preview with CSS `translate + scale`, settle scroll so that point stays under the pointer. Owner: one viewer, not the overlay.
- **Overlay rides the zoomed parent.** Put Markers, Devices, and Text boxes inside the transformed Sheet root so they cannot drift from the paper (`PdfjsViewerContainer.jsx:2189-2206` pattern; parent is paper, not the Underlay).
- **Window vs Crossing by drag direction.** L→R = fully inside, solid. R→L = intersects, dashed. No mode button. 5 px threshold. Shift union, Alt subtract.
- **Arrow as a two-click (or drag) shaft + head.** Separate Line tool with no head by default. Shared head styles if we want them later.
- **Text box as type-in-place wrap box.** Click or drag a width, same-surface editor, discard if blank. This is Plot's Text box, not a Note.
- **Callout geometry as a recipe, not a product.** Tip + knee + box, leader to the box *edge*, auto knee ~40 units toward the box. Only if Plot decides a leader is distinct from Note + Marker.

## Do not steal

- **The PDF is the page.** `PDFViewer.jsx`, portal / `zoomGeneration` machinery, annotation JSON as the document model.
- **`zoomController` fit-to-PDF-page** as Plot's zoom. Fit-width of an Underlay is not fit-width of a Sheet.
- **`getClampedZoomTranslation` as the live path.** Unused in production; the container's page-fraction math is the real one.
- **Ctrl/Cmd+wheel as the only zoom.** Survey leaves plain wheel for scroll because it is a PDF reader. Plot's Sheet may want plain wheel or a middle-button / toolbar zoom like CAD — decide in grilling, do not copy the modifier by default.
- **Callout-as-annotation.** Do not store leaders in Underlay user units. Do not replace Note + Marker with a Survey callout.
- **Text-only callouts / `CalloutCanvas`.** Deleted. Stale comments lie.
- **PDF text-select / form fields / eraser / pen / highlighter / survey-marker / region tools.** Annotator surface.
- **A lasso that is not there.** Survey's marquee is a rectangle. If Plot wants Lasso, write Lasso.
- **Collab author filters, Yjs, Fabric display canvas, bake-onto-source export.**

## Sources

Kal-Voe/Survey @ `9a5260c` (2026-08-20):

- `src/components/PdfjsViewerContainer.jsx`
- `src/utils/pdfZoomMath.js`
- `src/utils/zoomController.js`
- `src/utils/marqueeSelection.js`
- `src/hooks/useSVGInteraction.js`
- `src/components/SVGAnnotationLayer.jsx`
- `src/utils/svgAnnotationRenderers.jsx`
- `src/utils/calloutGeometry.js`
- `src/components/Callout/types.js`
- `src/utils/annotationCreationCommit.js`
- `src/utils/textEditCommit.js`
- `src/components/TextEditOverlay.jsx`
- `src/PDFViewer.jsx` (text-tool overlay ~31445)
- `docs/ARCHITECTURE.md`
- `src/utils/annotationGroups.js`

Companion in this repo: `docs/research/sheet-canvas.md` (why the Underlay must not own zoom).
