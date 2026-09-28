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

## Recommended steal-first map

No new engines until the job is named.

1. **Viewport camera.** Steal QCAD’s layout + viewport (and AutoCAD paperspace): paper stays put; the hole shows model space at a scale; the hole is not a copy of the geometry. Own that camera in Plot. LibreCAD cannot run in this Vite app and does not ship paperspace.
2. **Draw tools.** Own SVG on our paper. Steal Visio tool modes and Survey pen/erase *patterns* only. Consider maxGraph later for stencil/glue. Do not iframe draw.io or tldraw as the Sheet.
3. **Stencil import.** Keep the decided path: `.vssx` / `.vsdx` as OPC/XML; libvisio for old binary; Block = master + ports + props.
4. **Schedules / tables.** SheetJS CE for file bytes. Own a thin grid that locksteps with Devices, using Survey’s keep-mine / take-theirs rules. Univer only after we accept React. Never stand up ONLYOFFICE or Collabora.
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
