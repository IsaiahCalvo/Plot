# Sheet canvas stack for Plot v1

Ticket: [KAL-451](https://linear.app/kal-voe/issue/KAL-451/what-canvas-stack-draws-a-sheet-with-an-underlay)

Question: What rendering stack should Plot version 1 use so a Sheet can show a PDF or image Underlay, a title block, and placed Blocks, at drawing-scale zoom, without becoming Survey-the-annotator?

Local Survey path `C:\Users\icalvo\Projects\Survey` was missing. Findings are from [Kal-Voe/Survey](https://github.com/Kal-Voe/Survey) at `9a5260c` (2026-08-20) plus Mozilla pdf.js docs.

Plot terms follow `CONTEXT.md`: Sheet, Underlay, Block. Survey's product is annotation. Plot's product is an authored contractor sheet.

## 1. How Survey actually layers PDF and overlay

### Files that own the live path

| Role | File |
|---|---|
| App root | `src/AppShell.jsx` |
| Document host (portals, store, zoom lifecycle) | `src/PDFViewer.jsx` (~34k lines, HIGH-RISK) |
| Owned pdf.js engine: raster, scroll, zoom, overlay host | `src/components/PdfjsViewerContainer.jsx` |
| Annotation visual truth | `src/components/SVGAnnotationLayer.jsx` |
| Eraser interaction surface | `src/components/FabricEraserCanvas.jsx` |
| Text content edit | `src/components/TextEditOverlay.jsx` |
| Fit/manual zoom preference math only | `src/utils/zoomController.js` |
| Wheel scale math | `src/utils/pdfZoomMath.js` |
| Export Y-flip (app top-left vs PDF bottom-left) | `src/utils/pdfNativeExport/coordinateSpace.js` |
| Living map | `docs/ARCHITECTURE.md` |

Engine: `pdfjs-dist ^6.1.200` (`package.json`). Survey imports the legacy build (`pdfjs-dist/legacy/build/pdf.mjs`) from `PdfjsViewerContainer.jsx`.

Architecture one-liner (`docs/ARCHITECTURE.md`): own the PDF render and zoom path (pdf.js), keep annotations on one SVG pipeline. Syncfusion is already removed. Do not reintroduce it.

### Layer stack, bottom to top

`PdfjsViewerContainer` is the page engine. Its file header states it only draws pages, exposes page hosts, and answers an imperative-ref contract. Overlay layers are supplied by `PDFViewer`'s per-page portal loop, mounted into those hosts.

1. **Scroller.** Absolute-fill overflow container. Owns pan/scroll.
2. **Content node** (`data-pdfjs-content="true"`). During a live zoom gesture it gets `transform: translate(...) scale(...)`. Overlay hosts live inside this node, so they ride the same transform.
3. **Page div** (`.survey-pdfjs-page-div`). Sized `width: dim.w * scale`, `height: dim.h * scale`. Page metrics come from `page.getViewport({ scale: 1 })` (see load path around `PdfjsViewerContainer.jsx` lines 737-773 and `PDFViewer.jsx` lines 21427-21487).
4. **`PdfPageCanvas`** (private to the container). Calls `page.getViewport({ scale: rasterScale, rotation })` then `page.render({ canvasContext, viewport, annotationMode: pdfjsLib.AnnotationMode.DISABLE })`. The PDF's own annotation appearance is not baked into the raster.
5. **`DetailTile`.** Extra raster for deep zoom so the base canvas can stay cheap above ~2.5x (desktop).
6. **Overlay host.** Empty `div` with `data-pdfjs-page-overlay-host="true"`, `position: absolute; inset: 0; pointer-events: none; z-index: 30`. Exposed as `getPageOverlayHost(page)` (`PdfjsViewerContainer.jsx` lines 2025-2031, 2267-2277).
7. **React portals from `PDFViewer`.** `attachOverlayToPageDiv` (`PDFViewer.jsx` line 6402) finds that host and `createPortal`s the annotation tree into it (portal loop around line 30473). Live children include `SVGAnnotationLayer` and, when the eraser is active, `FabricEraserCanvas`.

`SVGAnnotationLayer` is one `<svg viewBox="0 0 ${width} ${height}" width="100%" height="100%" preserveAspectRatio="none">` per page (`SVGAnnotationLayer.jsx` lines 8-11, 4635-4671). Coordinates are unscaled PDF page space (top-left). The browser scales the SVG when the parent page div changes size.

### Who owns zoom

**`PdfjsViewerContainer` owns viewer zoom.** Wheel, pinch, toolbar, and fit-width/fit-page all change its `scale` state. Gesture path: CSS transform preview on the content node, then settle and re-raster canvases (`PdfjsViewerContainer.jsx` header and lines 1135-1176, 1882-2036, 2075-2277). Imperative API: `magnificationModule.zoomTo` / `fitToPage` / `fitToWidth`.

**`SVGAnnotationLayer` does not own zoom.** File header: "Browser handles zoom scaling automatically via viewBox." `docs/ARCHITECTURE.md` invariant 2: "SVG viewBox owns ALL zoom scaling. Never reintroduce JavaScript zoom coordination here."

**`zoomController.js` does not render zoom.** It is a fitPage / fitWidth / fitHeight / manual state machine plus localStorage. Comment in the file: "Pure scale math only. Does not own SVG viewBox zoom rendering."

**`zoomGeneration` is not a zoom transform.** `PDFViewer` bumps it at zoom-start (`beginPdfjsScaleConfirmPending`, `handlePdfjsZoomPhase`) so in-progress strokes commit before page hosts re-layout. `handlePdfjsZoomPhase` states the overlay no longer needs a per-frame zoom signal because it lives inside the engine's transformed content node.

Survey zoom is **screen magnification of the source PDF page** (scale 1.0 means `getViewport({ scale: 1 })` CSS pixels). It is not architectural drawing scale (for example 1/8 in = 1 ft).

### What Survey's product model implies

The source PDF **is** the page. Overlay geometry is stored in that page's user-space points, Y origin top-left to match the old Fabric convention (`src/utils/pdfNativeExport/coordinateSpace.js`). Print/export reprints or bakes onto that same PDF (`docs/ARCHITECTURE.md` data flow; `.planning/optimization/PRINT-EXPORT-STATE.md`).

That is the annotator. Plot must not copy this ownership.

## 2. Is pdf.js plus an SVG or canvas overlay enough?

**Yes, for v1 display of Underlay + title block + Blocks, if Plot inverts ownership.** pdf.js rasters the Underlay. An SVG overlay draws the title block and placed Blocks. An image Underlay skips pdf.js and uses `<img>` or `drawImage`.

**No, if Plot copies Survey's glue.** Survey's overlay is a child of the PDF page div. Title block and Blocks would then live in underlay-page space, zoom with the architect PDF, and the Sheet would become "markup on their plan." That is Survey.

### Why the pattern is enough (display)

Mozilla's hello-world path is the Underlay raster: `getDocument` → `getPage` → `getViewport({ scale })` → `page.render` onto a canvas. Official walkthrough: [PDF.js examples](https://mozilla.github.io/pdf.js/examples/). API: [`PDFPageProxy.getViewport` / `render`](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html).

Survey already proved the overlay trick that Plot should steal as a *pattern*, not as a product:

- Size the parent to the page (or, for Plot, to the Sheet).
- Put a 100% × 100% SVG on top with `viewBox` in unscaled page units.
- Let CSS / viewBox do zoom. Do not rewrite overlay coordinates on every wheel tick.

A canvas overlay is not required for v1 Blocks. Survey itself moved display off Fabric canvas onto SVG; Fabric remains a leftover name on the eraser file. Plot v1 has no pen, eraser, callout, or text-markup. SVG hit-testing is enough to place, select, and move Blocks.

### What is *not* required for that display

Do not take these Survey pieces into Plot v1:

- `src/PDFViewer.jsx` and its portal / zoom-generation / proxy-overlay machinery
- `src/PageAnnotationLayer.jsx` (legacy Fabric PAL, `?renderer=canvas`)
- `fabric`, Yjs, callouts, survey markers, space regions, text-select, form fields
- Survey annotation JSON as the document model
- Treating `annotationMode` and imported PDF markups as a product surface

pdf.js can also paint the PDF's own annotation layer. Survey disables it (`AnnotationMode.DISABLE`) so the app owns markup. Plot should disable it too: the Underlay is background, not an annotation editor.

## 3. What we still need for print-accurate Sheets

Display-on-screen is not print. Survey's print path proves the gap: it rasters pdf.js pages to a pixel budget (900 or 2000 CSS px wide) and drops them into HTML with `@page` rules (`PDFViewer.jsx` `PAPER_DIM_INCHES` and `handlePrintPanelPrint` around lines 29189-29314). Named sizes include letter, legal, tabloid, A4, A3, Arch D (24 × 36 in), Arch E (36 × 48 in). That pipeline **fits a source PDF onto paper**. Plot must **author paper**, then place an Underlay on it.

### Paper size is the Sheet, not the Underlay MediaBox

A Sheet is "one page with a company title block" (`CONTEXT.md`). Its size is company paper (often Arch D). The architect PDF may be 36 × 48, 30 × 42, or a cropped scan. If Plot uses `page.getViewport({ scale: 1 })` as the Sheet, the title block sits on *their* page, not ours.

pdf.js page size is user space, not inches of Plot paper:

- `PDFPageProxy.view` is `[x1, y1, x2, y2]` in user-space units.
- `userUnit` is "the default size of units in 1/72nds of an inch" ([API](https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html)).
- Examples text: a viewport at scale 1 is "size in pixels (72DPI)", and the transform flips PDF origin (bottom-left) to canvas origin (top-left) ([examples](https://mozilla.github.io/pdf.js/examples/)).
- Current pdf.js also defines `PixelsPerInch.CSS = 96`, `PDF = 72`, `PDF_TO_CSS_UNITS = 96/72` ([`src/display/display_utils.js`](https://github.com/mozilla/pdf.js/blob/master/src/display/display_utils.js)). CSS "1in" is 96px. pdf.js scale 1 is 72 CSS px per default user unit. Those are different. Plot must pick one paper unit and convert on purpose.

`PageViewport` multiplies scale by `userUnit` and builds the flip/rotate matrix ([`src/display/page_viewport.js`](https://github.com/mozilla/pdf.js/blob/master/src/display/page_viewport.js)). Use `convertToViewportPoint` / `convertToPdfPoint` only when talking to an underlay PDF page. Do not use them as Sheet coordinates.

### Page space versus world space

Keep two spaces. Mixing them is how Plot becomes Survey.

**Page space (paper).** Origin at a Sheet corner. Units: inches (or 72 pt per inch of *our* paper). Lives here:

- Sheet rectangle
- Title block (fixed to paper edges, does not pan when the Underlay is nudged)
- Sheet-level chrome (north arrow box, notes, revision table) if it is part of the title block
- Print / PDF export page box (`MediaBox` of the *output* file)

**World space, or "placed Underlay" space.** A transform that sits the architect plan inside the drawing window of the title block. Lives here:

- PDF or image Underlay (translate, rotate, scale)
- Blocks that belong on the plan (cameras, devices)
- Later: calibration (Takeoff's job in Isaiah's other app). Drawing scale such as 1/8 in = 1 ft is a property of this transform, not of screen zoom.

v1 can store Blocks in page space (inches on the Sheet) if placement is "drop on the plan as shown." That is enough to feel like Plot. World-space calibration can wait. What v1 must not do is store Blocks in underlay PDF user units as the only space.

### Screen zoom versus drawing scale versus print DPI

Three different numbers:

1. **Sheet zoom.** How big the paper is on the monitor (fit, 50%, 100% paper). This is Plot's zoom control. Implement as a CSS transform on the Sheet root, the same "overlay rides the parent" idea as Survey, with the parent being paper, not the Underlay.
2. **Drawing scale.** How many paper inches represent how many building feet. Shown in the title block. Implemented by the Underlay placement matrix. Not the wheel-zoom percentage.
3. **Print / export DPI.** Screen canvases are device-pixel rasters (`devicePixelRatio` in the [pdf.js examples](https://mozilla.github.io/pdf.js/examples/); Survey caps DPR at 2 in `PdfjsViewerContainer.jsx`). Those bitmaps are not print-accurate. Export should embed the original PDF page (or re-raster at print DPI) into a Sheet-sized PDF, then draw title block and Blocks in page space. Survey already uses `pdf-lib` for bake/export (`package.json`, `src/utils/pdfNativeExport/`). Steal the library, not the "bake annotations onto the source file" product.

Y-axis: PDF output is bottom-left. Screen SVG is top-left. Survey's `appRectToPdfPoints` in `coordinateSpace.js` is the reminder. Plot export will need the same flip, but from **Sheet** page space, not from underlay annotation space.

## 4. Recommend for version 1

**Own a Sheet viewport. Use pdf.js only as the Underlay rasterizer. Use SVG for the title block and Blocks. Do not adopt Survey's viewer.**

### Stack

1. **Sheet root.** A box whose unscaled size is paper inches converted to CSS pixels with an explicit constant (prefer 96 px/in so CSS `in` matches, or 72 px/in if we stay aligned with pdf.js scale 1). Sheet zoom is `transform: scale(sheetZoom)` on this root (plus pan). One zoom owner: Plot, not pdf.js.
2. **Underlay layer (bottom).** For PDF: `pdfjs-dist` `getDocument` / `getPage` / `page.render` onto a canvas, `annotationMode` disabled, sized and transformed inside the title block's drawing area. For images: `<img>` or canvas `drawImage` with the same transform. Virtualize later if multi-page underlays matter; v1 can be one Underlay page per Sheet.
3. **Title block layer.** SVG in page space, `viewBox` in paper units, `width/height: 100%` of the Sheet. Does not move when the Underlay is panned.
4. **Blocks layer.** Second SVG (or a group in the same SVG, above the title block's drawing window / below its frame if we need the frame to clip). v1 placement in page space. Select and move only. No pen, no eraser, no callouts.
5. **Export (can trail first paint).** `pdf-lib` (or print CSS `@page` with the Sheet's inch size) composing a new page. Do not print "the underlay PDF plus markup."

### Steal from Survey, stop there

Steal:

- pdf.js as a page rasterizer, not Mozilla's full viewer demo
- Overlay host inside the zoomed parent so overlay and background cannot drift
- SVG `viewBox` as the overlay scale (no JS zoom rewrite)
- Disable native PDF annotations on the Underlay
- Awareness of Y-flip and 72-vs-96 when we export

Do not steal:

- `PDFViewer.jsx`
- Annotation types, Fabric, Yjs, `zoomGeneration` as a product concept
- "The PDF is the page"
- Survey print-as-reprint

### Why this is Plot, not Survey-the-annotator

Survey north star (`docs/ARCHITECTURE.md`): own PDF render plus zoom, keep *annotations* on one SVG pipeline. Plot north star (`CONTEXT.md`): author contractor Sheets, import the plan as background, do not redraw the building.

If the wheel zooms the architect PDF and the title block scales as if it were ink on that PDF, we shipped Survey. If the wheel zooms our paper, the title block stays glued to the Sheet edge, and the Underlay is a placed background we can nudge inside the drawing window, we shipped Plot.

## Sources

### Survey (Kal-Voe/Survey @ `9a5260c`)

- `docs/ARCHITECTURE.md`
- `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STACK.md`, `.planning/codebase/STRUCTURE.md`
- `.planning/optimization/RENDERING-LAYER-MAP.md` (2026-06-10; useful for names, stale on Syncfusion-as-default)
- `.planning/optimization/PRINT-EXPORT-STATE.md`
- `src/components/PdfjsViewerContainer.jsx`
- `src/components/SVGAnnotationLayer.jsx`
- `src/components/FabricEraserCanvas.jsx` (header)
- `src/PDFViewer.jsx` (`attachOverlayToPageDiv`, portal loop, `PAPER_DIM_INCHES`, `beginPdfjsScaleConfirmPending`)
- `src/utils/zoomController.js`
- `src/utils/pdfNativeExport/coordinateSpace.js`
- `package.json`

### pdf.js (primary)

- https://mozilla.github.io/pdf.js/examples/
- https://mozilla.github.io/pdf.js/api/draft/module-pdfjsLib-PDFPageProxy.html
- https://github.com/mozilla/pdf.js/blob/master/src/display/page_viewport.js
- https://github.com/mozilla/pdf.js/blob/master/src/display/display_utils.js (`PixelsPerInch`)
