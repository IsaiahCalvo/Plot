# PDF layers, page labels and bookmarks in the issued set

Isaiah approved this on 2026-10-13: "each Plot layer becomes a layer in the PDF, so someone can switch Devices or Pathways on and off in Bluebeam, and each PDF page is labelled with its sheet number." The idea comes from the cadcraft review, item 3 (cadcraft's `crates/io/src/pdf.rs`, `assemble`). The code is new and written for pdf-lib. No cadcraft code was copied.

## What the issued PDF carries

- **PDF layers.** Each Plot Layer that a page draws on becomes one PDF layer with the same name: Cameras, Doors, WAPs, Walls, Openings, Zones, Pathways, Notes, Markers, Dimensions, Shapes, Underlay, View cones, Coverage, and any Layer you add. The panel lists them in the job's Layer order, and every layer starts on. The title block, the frame, the north arrow and key plan, the schedules and every table Plot draws are not on any layer, so they always show.
- **Page labels.** Each Sheet page is labelled with its sheet number (A01, B01, D02). Pages from an attached PDF are labelled with the file's name and a page number ("Maker cut sheet 1").
- **Bookmarks.** Each Sheet page has one bookmark made of its number and title, such as "B01 First Floor Plan". Each attached PDF has one bookmark, its file name.

None of this changes what prints. With every layer on, each page draws exactly as before, pixel for pixel.

## The ruling on hidden Layers

A Layer that is hidden on a Sheet does not print today, so it gets no PDF layer. The same holds for a Layer set not to print (the layer flags work): nothing is drawn for it, so the PDF has nothing to switch on. A Layer hidden in one added view draws nothing in that view, so its PDF layer covers only the views where it shows. A reader can switch off what you issued, but cannot switch on what you held back. View cones and Coverage start hidden on every Sheet, so they appear as PDF layers only on Sheets where you turned them on.

This ruling is logged in `docs/spec/v2/typicals-decisions.md` (made by Claude, Isaiah may overrule).

## How it is built

- `PdfPageBuilder.inLayer(layerId, paint)` (`src/document/pdf-write.ts`) wraps one item's drawing in `/OC /PL0 BDC … EMC`. Each printer calls it once for each item: Devices with their glyph, plate, status mark, leader, tag or bubble; Shapes; the wall scene's walls, doors and windows, and rooms; pathways; markers; the notes; dimensions; match-line labels; the Underlay; View cones; and Coverage. Each item's marks sit inside the page's own save and restore, never across them, and never inside another Layer's marks.
- `writeOptionalContent` (`src/document/pdf-layers.ts`) makes one optional content group for each Layer used anywhere in the set, shared by every page. It writes `/OCProperties` with `/OCGs` and a default view `/D` that has `/Order` (the panel's list) and an empty `/OFF`. Each page's `/Resources /Properties` maps `/PL0`, `/PL1`, and so on to those groups.
- `writeSheetNavigation` writes `/PageLabels` and `/Outlines`. `appendAttachments` extends both for attached PDFs. Labels and names are plain literal strings when they are ASCII and UTF-16 text otherwise, because PyMuPDF showed a UTF-16 label as raw hex.
- Walls that join into one outline print as one shape. If the walls on a Sheet sit on different Layers, their shared outline goes on the Walls PDF layer.

## Proof

- `test/pdf-layers.test.ts` reads the PDF with pdf.js. It checks the names, order and starting state of the layers, which layer each word sits in (camera tag in Cameras, room name in Zones, home run label in Pathways, note in Notes, title block in none), that hidden Layers are left out, the nesting, the labels and bookmarks, 11x17 output, and attached PDFs.
- `node scripts/pdf-layers-proof.mjs` uses poppler to draw each page twice for every layer: once with that layer switched off in the file's default view, and once with that layer's marks cut out of the page. The two must match pixel for pixel, and must differ from the page with all layers on. The run on 2026-10-13 passed 27 of 27 layer pages across the Sample School, with View cones on, and a plan with walls, a door, a room, Devices, a home run, a note, a marker and a dimension. A separate PyMuPDF run agreed.
- The Sample School's 25 pages drew identically before and after the change at 20 dpi, with View cones on. `npm run test:rebuild` compares the rebuilt set page by page.

## How to check it in Bluebeam Revu

1. Issue a set and open the PDF in Revu.
2. Open the **Layers** panel (Alt+L, or View > Tabs > Layers). It lists Cameras, Doors, Pathways and the other Layers, all with the eye on.
3. Click the eye beside **Pathways**. The home runs and their "TO IDF-1" words disappear. The Devices, walls and title block stay.
4. Click the eye beside **Cameras**. Each camera's glyph, tag or bubble, and leader disappear. Other Devices stay. The View cones have their own layer.
5. Open **Thumbnails** (Alt+T). Each page is labelled with its sheet number, such as B01. The page box in the status bar shows B01 too.
6. Open **Bookmarks** (Alt+B). There is one entry for each page, such as "B01 First Floor Plan".
7. Print with every layer on. Revu prints what is visible, so switching a layer off before you print leaves it off the paper.

Acrobat shows the same things in the Layers, Page Thumbnails and Bookmarks panes. Firefox's viewer (pdf.js) shows the layers in its sidebar.

## Plan layers: the floor plan's own layers

The PDF layers above are Plot's own. A floor plan brings layers of its own too. An architect's PDF from AutoCAD or Revit usually keeps its CAD layers (furniture, dimensions, hatching, grid bubbles) as PDF layers. A DXF or DWG Plot opens now writes one PDF layer per CAD layer, named like it, all on (`src/document/dxf-to-pdf.ts`). Layers that are off or frozen in the file are still left out.

- **Plan layers** on the Page panel, under Opacity, shows when the plan has layers. It opens a list with an eye per layer, a search box when there are more than eight, and All on and All off. Typing `PLANLAYERS` opens the same list. Each change is one undo step.
- The Page keeps the names you switched off on its floor plan (`Underlay.layersOff`, `src/document/plan-layers.ts`). Old jobs open unchanged.
- The desk draws the plan without them: every pdf.js draw of the plan (main view, sharp zoom detail, enlarged plans, sheet views, thumbnails) passes an optional content config with them off (`src/sheet/plan-layers-pdfjs.ts`). Snap to plan lines skips their lines too.
- The issued set keeps them hidden: the plan's copy starts them off, as it already did for layers the architect's own file starts off (`turnPdfLayersOff`, then `hiddenLayerNames`). They stay in the file, off and out of the reader's list.
- A layer the plan's own file starts off shows dimmed in the list. Plot can't switch it on.
- `plot sheet plan-layers <job> B01 --hide A-FURN,A-ANNO-DIMS` does the same from the command line; `--list` names the layers.
- Proof: `test/plan-layers.test.ts`, `test/dxf-to-pdf.test.ts`, and `node scripts/plan-layers-walk.mjs <out dir> [plan]`, which places the plan, switches layers off, undoes, reloads, types PLANLAYERS and issues, in light and dark at 1440 x 900. It passed on 2026-11-17 with `test/fixtures/dxf/layered-office.dxf` and Autodesk's sample `blocks_and_tables_-_imperial.dwg` (11 layers; used locally, not kept).
- Real architects' PDFs, 2026-11-23 (used locally, not kept): LANL's public example floor plan A-1001 (AutoCAD, 25 layers), LANL's 21-page example warehouse set (382 groups, names repeated on every sheet, a few off from the start, a tree of layers per sheet), and Bellmawr's camera plans (one Adobe Fill & Sign layer). The walk passed on each (`PLAN_PAGE=18` picks a page of a set). Two things broke and are fixed (`test/plan-layers-real.test.ts`):
  - A page of a many-page set placed from the command line lost its layers: the job keeps that page as its own PDF, and pdf-lib's copy left out the file's list of layers. `copyPageKeepingLayers` now carries the page's own layers, each starting as the set started it, and nothing from the other sheets. Walkthru page imports use it too.
  - A page that draws in no layer (Bellmawr's page 1) showed the set's layers anyway. It now shows no Plan layers row. Plot also reads layers from resources a page takes from the page tree above it.

