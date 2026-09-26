# Rayon UI and the opensource.com AutoCAD list

Checked 2026-09-25 against Rayon’s own docs and marketing, plus the 2017 Opensource.com AutoCAD alternatives page. Plot terms stay ours: Sheet, Viewport, Underlay, Device, Schedule.

## Rayon is the look. It is not open source.

[Rayon](https://www.rayon.design/#features) is a paid browser CAD for interior designers and architects. Free plan exists ($0, limited PDF/DWG export, public models, 7-day history). Yearly Pro is $21/editor/month. Team is $38/editor/month. ([pricing](https://www.rayon.design/pricing))

The product source is not public. [github.com/rayonapp](https://github.com/rayonapp) holds helpers and forks, not the editor. “Open source” at Rayon means [KITS](https://www.rayon.design/blog/a-world-of-stuffs), a furniture-block library, not the app.

Do not put Eastern DataComm jobs in Rayon’s cloud. Do not try to embed their editor. Steal the chrome and the paper/view/page model.

## Why it matches Plot

Rayon already ships the split we have been guessing at.

| Rayon word | Plot word | What their docs say |
|---|---|---|
| **Model canvas** | Plan / Underlay space | Feet or meters. Draw the building. ([canvases](https://docs.rayon.design/documentation/layout-and-present/canvases)) |
| **Paper canvas** | Sheet | Inches. Gray desk, white paper. Stroke prints 1:1. |
| **View** | Viewport | A window onto a canvas. Crop, origin, scale, lock. Live, not a copy. Can sit as an underlay. ([views](https://docs.rayon.design/documentation/layout-and-present/views)) |
| **Page** | Issued sheet | Paper size, format, orientation, scale. Export a PDF set. ([pages](https://docs.rayon.design/documentation/layout-and-present/pages)) |
| **Block / library** | Block / Stencil | 4000+ items, or your own. DWG blocks import. |
| **Schedule** | Schedule | Tables from items (procurement). Not our Patching columns. |
| **Title block template** | Title block | They sell/ship title-block templates. Paper canvas is where they live. |

DWG layout spaces become paper canvases. AutoCAD viewports become Rayon views. ([DWG import](https://docs.rayon.design/documentation/import-export/dwg-dxf-import))

Their marketing chrome matches what Isaiah pointed at: left library, thin bottom tools, paper on a dark field, layers in a side panel.

## Page tabs

Rayon has **pages**, not AutoCAD/Visio **sheet tabs**. Pages live in a Page panel and at the top of the Layer panel. Order is left-to-right then top-to-bottom on the canvas, or manual. ([pages](https://docs.rayon.design/documentation/layout-and-present/pages))

Plot already has sheet tabs in the title bar (`B1`). Steal Rayon’s paper + view model, and steal AutoCAD/Visio **bottom page tabs** for the set (B1, B2, cover). That is the missing chrome he asked for.

## What Rayon will not do for us

- Local `.plt` in the job folder
- Visio `.vssx` / `.vsdx` as Blocks
- Device tags, Series, building-floor grammar
- Unified Patching Schedule (switch, VLAN, IP, MAC)
- Eastern DataComm title block as the product
- Offline localhost with no public model

Those stay Plot.

## Opensource.com AutoCAD list (2017)

[opensource.com/alternatives/autocad](https://opensource.com/alternatives/autocad) is a 2016 article updated 2017. It lists **SALOME, BRL-CAD, FreeCAD, LibreCAD**, plus OpenSCAD, QCAD, SolveSpace, OpenJSCAD.

Almost all of that is mechanical or 3D, or a 1990s 2D desktop. None of it looks like Rayon. LibreCAD still has no paperspace. QCAD documents layout viewports in **Professional**, desktop only. Useful as a **model**, not as a UI to copy.

## Steal-first for Plot

1. **Visual contract:** Rayon chrome (library rail, bottom tool strip, paper on graphite) plus our EDC title block. Full steal/skip list: `docs/ui/rayon-parity-audit.md`.
2. **Camera:** Rayon view / QCAD viewport / AutoCAD layout viewport. Same object. Own it in Plot.
3. **Pages:** Keep Sheets. Add Visio-style page tabs across the set.
4. **Engines:** Stay on the map in `docs/research/oss-building-blocks.md` (pdf.js, SheetJS, libvisio, our SVG, maxGraph later). Rayon is the look, not the kernel.

## Sources

- https://www.rayon.design/#features
- https://www.rayon.design/pricing
- https://docs.rayon.design/documentation/layout-and-present/canvases
- https://docs.rayon.design/documentation/layout-and-present/views
- https://docs.rayon.design/documentation/layout-and-present/pages
- https://docs.rayon.design/documentation/import-export/dwg-dxf-import
- https://github.com/rayonapp
- https://opensource.com/alternatives/autocad
