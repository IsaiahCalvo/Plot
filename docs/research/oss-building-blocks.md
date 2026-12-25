# Open-source building blocks for Plot

Checked 2026-09-25 against official docs, READMEs, licenses, and published embed APIs. Plot is a local Vite + TypeScript browser app (`package.json` has no React). A Sheet is Arch D paper with a company title block. A Viewport is the window inside that title block. The file is `.plt`. Stay Plot: do not become Survey-the-annotator.

Embed means: **yes** (npm into this Vite app), **sidecar** (desktop binary, iframe, or document server), or **steal model only** (no embed API we can run here).

## Already decided in this repo

- **pdf.js rasters the Underlay only.** Own the Sheet. Title block and Devices live in paper space. Do not adopt Survey’s viewer. See `docs/research/sheet-canvas.md`.
- **libvisio (and OPC/XML readers) for Visio import.** A Block is a master, not a picture. See `docs/research/visio-import.md`.
- **Survey disagreement rules for Excel lockstep**, not Survey’s live OneDrive machine. See `AGENTS.md`.
- Paper vs Viewport cameras already map to AutoCAD paperspace vs layout viewport. See `docs/research/autocad-zoom-select-draw.md`.

LibreCAD, diagrams.net, and an Excel engine were never named as Sheet kernels in that plan.

## 1. CAD / viewports

LibreCAD has **no paperspace / layout-viewport product**. The official user-manual Reference has no such chapter. [Issue 2255](https://github.com/LibreCAD/LibreCAD/issues/2255) is still an open request; a maintainer said they plan it, with no date. A 2014 forum post says paperspace “has not been programmed.” LibreCAD is a Qt/C++ desktop app (GPLv2). **It cannot run inside Vite.** There is no LibreCAD web embed API.

QCAD **does** document the model we want, but as a **desktop** product. “Add Viewport” lives under the Professional scripts tree. Community Edition is GPLv3-with-exceptions; Professional is proprietary. QCAD’s server license lets Pro process files on a web server; the application itself may not be offered for direct use. **Not a Vite widget.**

| Tool | Job | License | Embed? | Use for Plot |
|---|---|---|---|---|
| **LibreCAD** | 2D CAD desktop (DXF/DWG, Qt) | [GPLv2](https://github.com/LibreCAD/LibreCAD/blob/master/README.md) | **Steal model only.** No web embed. No paperspace to steal yet. | Do not ship or compile it. Do not guess viewport math from its screen camera (`RS_GraphicView` / `LC_GraphicViewport` is the Qt window, not a title-block hole). |
| **QCAD** | 2D CAD desktop. Pro: layout blocks + viewports | [CE GPLv3+exceptions; Pro commercial](https://www.qcad.org/en/license) | **Steal model only** (or a paid sidecar converter). | **Steal this model:** a layout is paper (border + header). A viewport is a clipped window into model space at a chosen scale. Contents are not copied. Hide the viewport border on print. |
| **AutoCAD** | Commercial CAD (already catalogued) | Proprietary | Steal model only | Same split we already wrote: wheel the Sheet; double-click the Viewport to work the plan. |

## 2. Visio-like drawing

Official diagrams.net embed is an **iframe** to `https://embed.diagrams.net/?embed=1` plus `postMessage`. It is not an npm canvas you drop into the title block. Self-hosting `jgraph/drawio` is still their editor, not our Sheet. mxGraph is **end of life** (2020). maxGraph is the maintained TypeScript successor and ships Vite examples.

| Tool | Job | License | Embed? | Use for Plot |
|---|---|---|---|---|
| **diagrams.net / draw.io** | Full diagram editor | [Apache-2.0](https://raw.githubusercontent.com/jgraph/drawio/dev/LICENSE) | **Sidecar iframe** ([embed mode](https://www.drawio.com/docs/reference/embed-mode/), [integration README](https://raw.githubusercontent.com/jgraph/drawio-integration/main/README.md)) | Do not make this the Sheet. Optional one-off editor only. Host keeps `.plt` storage. |
| **mxGraph** | Old JS diagram lib (powers draw.io) | Apache-style + [Atlassian restriction in LICENSE](https://raw.githubusercontent.com/jgraph/mxgraph/master/LICENSE) | Yes, but **EOL** | Do not start new work here. |
| **maxGraph** | Vertices, edges, stencils, XML, pan/zoom | [Apache-2.0](https://github.com/maxGraph/maxGraph) | **Yes** — `@maxgraph/core`, vanilla TS, Vite samples | Candidate for stencil/glue later. Not the Viewport camera. Not Visio import (that is libvisio / OPC). |
| **tldraw** | Infinite-canvas whiteboard | [tldraw license](https://tldraw.dev/community/license) (dev-only default; production needs a key; not OSS) | Yes in React 18/19. Plot has no React. | Skip. Wrong paper model, wrong stack, paid production. |
| **JointJS** | Interactive diagrams | [Core MPL 2.0](https://www.jointjs.com/license); JointJS+ commercial | **Yes** (vanilla JS). MPL is file-level copyleft on modified JointJS files. | Optional graph widget. Do not take JointJS+ unless we buy it. |

Own SVG draw tools (Visio modes in `docs/research/visio-draw-tools.md`) stay ours. Do not iframe a whiteboard into the title block.

## 3. Excel-like tables

| Tool | Job | License | Embed? | Use for Plot |
|---|---|---|---|---|
| **Univer** | Embeddable spreadsheet SDK; Vite recommended | [Apache-2.0 OSS](https://github.com/dream-num/univer); Pro is separate. **XLSX import/export and print are Pro** | **Yes**, but UI is React 18 | Only if we accept React + a large bundle. Stay on `@univerjs/*`. Use SheetJS for `.xlsx` bytes. |
| **Luckysheet** | Old Excel-like grid | MIT | Yes (jQuery CDN) | **Dead.** Maintainers say use Univer. Skip. |
| **FortuneSheet** | Luckysheet fork, TS | [MIT](https://raw.githubusercontent.com/ruilisi/fortune-sheet/master/LICENSE) | Yes via `@fortune-sheet/react` | Skip unless we already have React. |
| **Handsontable** | Excel-like data grid | [Proprietary](https://handsontable.com/docs/software-license/). Last MIT was 6.2.2 (2018). Commercial production needs a paid key. | **Yes**, vanilla JS | Paid option for a real grid. Evaluation key is not for commercial production. |
| **ONLYOFFICE Docs** | Full office editors | Community [AGPLv3](https://www.onlyoffice.com/license-faq); Enterprise/Developer commercial | **Sidecar server** — `DocsAPI.DocEditor` loads `api.js` from a Document Server | No. Wrong shape for a local one-user `.plt` app; AGPL would follow us if we fold it in. |
| **Collabora Online / CODE** | LibreOffice-in-the-browser | CODE is a [Docker/package server](https://www.collaboraonline.com/code/); production is a subscription. Embed is [WOPI + iframe](https://www.collaboraonline.com/integrate-collabora-online/) | **Sidecar server** | No. Needs `coolwsd` and a WOPI host. |
| **SheetJS CE** | Read/write workbook bytes | [Apache-2.0](https://docs.sheetjs.com/docs/miscellany/license/). Pro is commercial. Install from [cdn.sheetjs.com](https://docs.sheetjs.com/docs/getting-started/installation/frameworks), not stale npm `0.18.5`. | **Yes** — parser, not a grid | **Yes.** Paste and `.xlsx` for the Patching Schedule. Own the grid (or pay Handsontable). Steal Survey’s disagreement rules. |

## 4. Walls, openings, rooms (added 2026-09-28)

| Tool | Job | License | Embed? | Use for Plot |
|---|---|---|---|---|
| **react-planner** (cvdlab) | Wall/hole/area floor-plan model | MIT | **Steal model only** (React) | A wall is a run between two points with a thickness; a door or window is a hole stored on its wall at a distance along it, so it follows the wall. `src/document/walls.ts`. |
| **polygon-clipping** (mfogel) | Polygon union and difference (Martinez-Rueda, the one turf uses) | MIT | **Yes**, npm | Mitred wall pieces are unioned into one outline, then each hole is subtracted. Clean L, T and cross joins with no overlapping strokes. `src/document/wall-geometry.ts`. |
| **polylabel** (Mapbox) | Pole of inaccessibility | ISC | **Yes**, npm | Where a Zone's name and area sit, clear of partitions. `src/document/zones.ts`. |
| **draw.io floorplan stencils** | Door and window plan symbols | Apache 2.0 | Steal the drawing convention | Leaf plus quarter arc, pair, slider panels, sill and glass lines. `src/document/openings.ts`. |

## 4b. Reading words off a scanned plan (added 2026-11-24)

| Tool | Job | License | Embed? | Use for Plot |
| --- | --- | --- | --- | --- |
| **Tesseract.js** | OCR in the browser or Node (WebAssembly build of Tesseract) | [Apache-2.0](https://github.com/naptha/tesseract.js/blob/master/LICENSE) | **Yes**, npm. Its language data (`eng.traineddata`, several MB) loads from a CDN unless shipped with the app | Candidate to read room names off a scanned plan (Hawthorne, blind test set 3 job 04: five scanned pages, so the paging rooms hint had nothing to read). Not in yet: Plot must work offline, so the language data would ship with it. Today `job check` names the plan Sheets it can't read. |

## 5. Inventory of home-made pieces (2026-09-29)

Every hand-built piece in `src/` that a mature library already does well, checked against the code on `claude/gallant-brahmagupta-12ilw6` at `880ded6`. The model is the Schedule grid: Jspreadsheet CE owns the interaction and its edge cases, Plot keeps the data model and the one undo timeline, and the library is restyled with `src/styles/tokens.css`. Only MIT, BSD, ISC, Apache-2.0 or similar may ship. GPL tools (LibreCAD, QCAD CE, draw.io's GPL-era parts, LibreOffice) are studied for behaviour only. Sizes are minified and gzipped, as bundled here or as the package's own build reports.

**Verdicts.** *Swap*: the library replaces our code now. *Swap next*: worth it, not done in this pass. *Steal model*: copy its rules, keep our code. *Keep ours*: no library fits, or ours is the domain.

### Swapped in this pass

| Job | What we had | Library | Licence, size, activity | What it bought |
|---|---|---|---|---|
| Tab and comma text (Excel clipboard, paste dialog, `.csv`) | Two copied `splitDelimited` quote splitters in `document/patching.ts` and `document/schedule.ts` that split lines *before* reading quotes, two copied escapers, and a grid `splitClipboardBlock` that ignored quotes (~90 lines) | **Papa Parse** `papaparse` | MIT; ~7 kB; releases through 2026 | A cell Excel quotes for its line break stays one cell on one row; an inch mark mid-cell (`Mount at 8" AFF`) is a character, not an open quote that swallowed the rest of the row; `""` inside quotes; CRLF and BOM. One `document/delimited.ts`. |
| Reading `.xlsx` | Regex over the sheet XML in `document/xlsx.ts` (~70 lines) | **SheetJS CE** `xlsx` 0.20.3 from cdn.sheetjs.com | Apache-2.0; 160 kB in its own chunk, loaded on the first import only; maintained on git.sheetjs.com | Rows Excel leaves out of the XML no longer shift up; `&#10;` line breaks; rich and shared strings; formula results; formatted numbers (port `007`, dates) as Excel shows them; workbook sheet order; hidden sheets skipped; `.xls` and `.ods`; the first visible sheet with a Tag header, read from its header row, so a cover sheet or title line no longer fails with "Excel needs a Tag column". `.csv` goes to Papa so `01` stays `01`. |
| Where menus, cards and tooltips float | Six hand-written clamps: tooltip, canvas menu, its submenu, Sheet menu, Layer menu, Add Sheet card, paper-item menu (~45 lines of arithmetic, each clamping differently) | **Floating UI** `@floating-ui/dom` | MIT; ~5 kB; very active (Radix, many design systems) | Flip to the side with room (a tooltip at the top edge no longer sits on its own button), slide along the edge, cap a tall menu to the room it has, stay above the phone's bottom bar, follow the anchor on scroll and resize. One `shell/float.ts`. |
| Focus inside dialogs | Nothing. 17 dialogs said `aria-modal="true"` but Tab walked out to the desk and rail | **focus-trap** (+ tabbable) | MIT; ~5 kB; active | Tab and Shift Tab wrap; focus pulled outside comes back; a dialog over a dialog pauses the one under it; focus returns to the opener. One observer, `shell/modal-trap.ts`; no dialog opts in. |

Found while walking: Jspreadsheet CE's document-wide paste listener cancelled a paste into any other field (the phone Device card, Find) while a cell was picked, and threw on an empty clipboard. `schedule-grid.ts` now keeps the engine off pastes that are not the grid's.

Kept on purpose: Plot's `.xlsx` **writer**. SheetJS CE cannot write the bold, frozen header row, and the writer is a fixed template with nothing to parse. ExcelJS (MIT) can, at ~1 MB; not worth it for one header row.

### The rest of the inventory

| Job | What we have (lines) | Candidate | Licence, size, activity | Verdict and why |
|---|---|---|---|---|
| Other tables: `sheet/patching-table.ts` (89), `sheet/sheet-table-view.ts` (134) | Paper tables drawn as SVG and HTML at print geometry | Jspreadsheet CE | MIT; already bundled | **Keep ours.** They are paper, not editors: row heights, type size and rules must match the PDF to the point. Editing happens in the Schedule grid, which already is Jspreadsheet. |
| Pan and zoom camera: `sheet/camera.ts` (205), `wheel.ts` (95), `viewport-camera.ts` (64), `zoom-control` | Two cameras (Sheet and Viewport), Survey's wheel and pinch constants, zoom ladder | d3-zoom; panzoom (anvaka) | ISC ~10 kB; MIT ~8 kB; both mature, slow-moving | **Keep ours.** Neither knows paper space vs a Viewport inside it; the wheel numbers are measured from Survey. Steal d3-zoom's `transform` + constrain model if the camera grows. |
| Scrollbars: `shell/scroll-area.ts` (183), `sheet/scrollbars.ts` (369) | Rayon's ScrollArea, measured, on every scroller | OverlayScrollbars | MIT; ~15 kB; active | **Keep ours.** Already a skin over native scrolling with Rayon's exact numbers; a library would need the same restyling and a wrapper per scroller. |
| Hit-testing: `sheet/hit.ts` (134), `edit-pick.ts`, `stack-pick.ts` | Linear scan per pick | rbush / flatbush (Agafonkin) | MIT / ISC; 2 to 6 kB; mature | **Swap next, if a job outgrows it.** The 500-Device pass is fast enough now (`docs/ui/build-v3/scale-perf`); an R-tree is the answer at thousands of shapes. |
| Snapping and guides: `document/snap.ts` (295), `sheet/smart-guides.ts` (104) | Endpoint, midpoint, intersection, device rules | none that fits | n/a | **Keep ours**, steal LibreCAD's snap order for behaviour only (GPL). The rules (Devices last, never for Walls) are the product. |
| Vertex editing and transforms: `document/vertex-edit.ts` (174), `sheet/handles.ts` (241), `handle-drag.ts` (139), `document/edit-transform.ts` (149) | Grips, rotate, scale, mirror | maxGraph handlers; transformation-matrix | Apache-2.0; MIT ~3 kB | **Keep ours.** maxGraph brings its own model; a matrix library would save ~20 lines. |
| Selection marquee: `document/select.ts` (488), `sheet/select-ui.ts` (369) | Window vs crossing, AutoCAD's rule | none | n/a | **Keep ours.** The rule is AutoCAD's and is the product. |
| Undo and redo: `document/history.ts` (432) | Survey's snapshot history, named steps, one timeline shared with the grid | none worth it (undo-manager-style libs are ~100 lines of stack) | n/a | **Keep ours.** Single timeline across paper, grid and file renames is the point. |
| Menus and popovers still clamped by hand: `clampFlyouts` in `sheet/chrome-ui.ts` | Dock flyouts nudged in place after each paint | Floating UI | as above | **Swapped (round 7).** `shell/flyouts.ts` floats each open in-chrome menu against its button after each paint and chrome change: fixed, so a panel's clipping cannot cut it (the Zoom menu at 1024 did), its room the window less a properties panel beside it, followed on resize. |
| Keyboard shortcuts: 62 `keydown` listeners, `shell/command-registry.ts` (177), `shell/shortcuts.ts` (136) | Per-feature listeners, layered by mode | tinykeys; hotkeys-js | MIT ~1 kB; MIT ~3 kB | **Model stolen (round 7).** `shell/keymap.ts` is the one table, in tinykeys' binding grammar; the chord handlers match against it and every tooltip, menu key and the shortcut sheet spell from it, and `test/keymap.test.ts` fails on a chord spelled by hand. The matcher stays ours (single presses only, reads the event's flags, so tests need no DOM). |
| Drag to reorder: `sheet/sheet-drag.ts` (167), `manage-drag.ts` (138), `layer-move.ts` (85) | Sheets across Sections, tabs and rows, Esc to cancel, grip-only on touch | SortableJS | MIT; ~15 kB; active | **Keep ours.** Sortable has no Esc-cancel or keyboard move, and the Patching Sheet lock and cross-Section drop would be filters on top. |
| Colour picking: Layer swatches in `sheet/layers-menu.ts` | A fixed swatch set | Pickr; vanilla-colorful | MIT | **Keep ours.** Swatches are the design; no free picker is wanted. |
| Text measuring: `document/print-text.ts` (138), `title-block-fit.ts` (102), canvas `measureText` in `schedule-grid.ts` | Helvetica AFM widths for the PDF; canvas for the grid | fontkit; opentype.js | MIT | **Keep ours.** The PDF uses the standard-14 fonts, whose widths are a fixed table; a font parser is for embedded fonts. |
| Geometry: `document/geom.ts` (305), `trim.ts` (447), `fillet.ts` (190), `edit-divide.ts`, `edit-extend.ts` | Intersections, trim, extend, fillet, offset | @flatten-js/core; Clipper2 | MIT; Boost | **Keep ours**, already on polygon-clipping (MIT) and polylabel (ISC) where they fit. Trim and fillet follow AutoCAD's picks, which no library models. |
| Units and scale: `document/scale.ts` (387), `dimension-format.ts` (100), `field-math.ts` (101), `sheet/wall-units.ts` (83) | Feet-inches parsing and formatting, standard scales | js-quantities; mathjs | MIT; Apache-2.0, heavy | **Keep ours.** Neither reads `12'-6 1/2"`. |
| Freehand ink: `document/ink.ts` (217) | Pen strokes | perfect-freehand | MIT; ~2 kB; active | **Steal model**, maybe swap later: its pressure-width outline would replace our smoothing if ink gets pressure. |
| Search: `sheet/block-search.ts` (111), `find-search.ts` (92) | Word-prefix match with tag ranking | uFuzzy; Fuse.js | MIT; Apache-2.0 | **Keep ours.** Typo tolerance would match the wrong tag (C-1-01 vs C-1-10). |
| PDF writing: `document/pdf-write.ts` (696) | Our own object and content-stream writer; pdf-lib (MIT) already embeds PDF Underlays | pdf-lib | MIT; already bundled | **Swapped (round 7), the file only.** pdf-lib writes objects, fonts, images, graphics states and the xref; `PdfPageBuilder`'s operators stay the drawing, stored uncompressed as built. The one test that matched bytes now parses the file. The demo office issued before and after: equal parsed pages and resources, and equal pdf.js renders at 1.5x, every pixel. |
| Zip: `fflate` | Already a library | fflate | MIT | Done. |
| Two-tab lock, save guard: `shell/job-lock.ts`, `shell/save-guard.ts` | Which tab edits a job; server revisions | **Web Locks API** (`navigator.locks`, the platform) | Web standard, every current browser | **Swapped (critique 7 leftovers).** The browser holds the lock for the tab's life with no timer to throttle; BroadcastChannel carries only "take over"; the localStorage heartbeat (`job-lock-heartbeat.ts`) is the fallback where `navigator.locks` is missing. The server revision check stays ours: it is the file contract. |

What is left: an R-tree under hit-testing when a job outgrows the scan. The flyouts, the keymap and the PDF file writer were done in round 7 (`docs/ui/build-v3/round-7`).

## Recommended steal-first map

No new engines until the job is named.

1. **Viewport camera.** Steal QCAD’s layout + viewport (and AutoCAD paperspace): paper stays put; the hole shows model space at a scale; the hole is not a copy of the geometry. Own that camera in Plot. LibreCAD cannot run in this Vite app and does not ship paperspace.
2. **Draw tools.** Own SVG on our paper. Steal Visio tool modes and Survey pen/erase *patterns* only. Consider maxGraph later for stencil/glue. Do not iframe draw.io or tldraw as the Sheet.
3. **Stencil import.** Keep the decided path: `.vssx` / `.vsdx` as OPC/XML; libvisio for old binary; Block = master + ports + props.
4. **Schedules / tables.** Jspreadsheet CE is the grid (`src/sheet/schedule-grid.ts`); SheetJS CE reads workbooks, Papa Parse reads pasted and `.csv` text, and Plot writes its own `.xlsx` (section 5). The grid locksteps with Devices using Survey’s keep-mine / take-theirs rules. Univer only after we accept React. Never stand up ONLYOFFICE or Collabora.
5. **PDF underlay.** pdf.js display layer, annotations off. Image underlays skip pdf.js. Overlay rides the Sheet, not the PDF page.
6. **Print.** Compose our Arch D page (pdf-lib path in `docs/research/sheet-canvas.md`). Do not pass the architect PDF through as the output; place its page inside our Viewport as a greyed vector Underlay (`src/document/print-underlay-pdf.ts`). Do not print through LibreCAD or QCAD.

## Sources

- https://github.com/LibreCAD/LibreCAD/blob/master/README.md
- https://librecad.readthedocs.io/en/latest/ref/
- https://github.com/LibreCAD/LibreCAD/issues/2255
- https://forum.librecad.org/About-paperspace-feature-td5707692.html
- https://www.qcad.org/en/license
- https://www.qcad.org/en/tutorial-working-with-layout-blocks-and-viewports
- https://qcad.org/doc/qcad/latest/reference/en/scripts/Pro/Draw/Viewport/AddViewport/doc/AddViewport_en.html
- https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-FC9DE424-67E0-46E8-BCD7-C08B716F392D.htm
- https://www.drawio.com/docs/reference/embed-mode/
- https://raw.githubusercontent.com/jgraph/drawio-integration/main/README.md
- https://raw.githubusercontent.com/jgraph/drawio/dev/LICENSE
- https://github.com/jgraph/mxgraph
- https://raw.githubusercontent.com/jgraph/mxgraph/master/LICENSE
- https://github.com/maxGraph/maxGraph
- https://tldraw.dev/community/license
- https://tldraw.dev/installation
- https://www.jointjs.com/license
- https://github.com/dream-num/univer
- https://docs.univer.ai/guides/sheets/getting-started/installation
- https://raw.githubusercontent.com/dream-num/Luckysheet/master/README.md
- https://github.com/ruilisi/fortune-sheet
- https://handsontable.com/docs/software-license/
- https://handsontable.com/docs/license-key/
- https://www.onlyoffice.com/license-faq
- https://api.onlyoffice.com/docs/docs-api/get-started/installation/self-hosted/
- https://www.collaboraonline.com/code/
- https://www.collaboraonline.com/integrate-collabora-online/
- https://docs.sheetjs.com/docs/miscellany/license/
- https://docs.sheetjs.com/docs/getting-started/installation/frameworks
- https://mozilla.github.io/pdf.js/getting_started/
- https://raw.githubusercontent.com/mozilla/pdf.js/master/LICENSE
- `docs/research/sheet-canvas.md`, `docs/research/visio-import.md`, `docs/research/autocad-zoom-select-draw.md`, `AGENTS.md`
