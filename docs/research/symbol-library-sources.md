# Symbol library sources

Checked 2026-09-28. This is the record for the Stencil's **Libraries** tab (Rayon's "Libraries" beside "My blocks"). Every set Plot ships is here with its source, licence and author. The licence text ships next to the files in `vendor/<set>/`.

## Shipped

| Set in Plot | Source files | Author | Licence | What we took |
|---|---|---|---|---|
| draw.io Floorplan | `src/main/webapp/stencils/floorplan.xml`, `src/main/webapp/shapes/mxFloorplan.js` in https://github.com/jgraph/drawio | JGraph Ltd, draw.io AG | Apache License 2.0 (`vendor/drawio/LICENSE`, `vendor/drawio/NOTICE`) | 46 furniture, plumbing, appliance and structure stencils; 15 doors and openings and 5 windows, stairs and stairs with landing, painted by draw.io's own shape code |
| draw.io Rack | `src/main/webapp/stencils/rack/general.xml` in the same repo | JGraph Ltd, draw.io AG | Apache License 2.0 | 16 rack elevation pieces: 12U, 26U, 42U and 48U racks, 24, 48 and 96 port patch panels, two switches, a hub, 1U to 3U servers, blank panels, a tower server |

84 symbols, about 100 KB of path data in `src/library/drawio-symbols.ts`. Rebuild with `node scripts/build-symbol-library.mjs`.

draw.io's README adds one restriction on top of Apache 2.0: no use in Atlassian products. Plot is not one.

### How the geometry was converted

- Stencil XML is read shape by shape. Path, rect, roundrect and ellipse become absolute `M L C Z` paths (arcs and quads become cubics). The background shape and each `fillstroke`, `stroke` or `fill` become one part.
- Doors, windows and stairs are not stencils; they are JavaScript shapes. The build runs `mxFloorplan.js` unchanged against a recording canvas, at the sizes draw.io's own sidebar (`Sidebar-Floorplan.js`) uses.
- Colour is dropped. A fill is either **paper** (white, hides what is under it) or **ink** (near-black fills, used by the rack stencils for server faces). Text, alpha and dashes are dropped.
- Real size: draw.io floorplan units are read as centimetres (a door is 80, a double bed 200 by 180). Rack units are 19 inches per 161.9 units, the width of a rack-mount face in the stencil.

## Looked at and not shipped

| Library | Why not |
|---|---|
| Plan-view rack footprints, IDF/MDF cabinets in plan | No free set with a commercial licence draws these in plan. draw.io's racks are front elevations (shipped as such). Skipped rather than drawn by hand. |
| draw.io `cabinets.xml` | DIN rail breakers and contactors for panel layouts, not something a low-voltage floor plan places. |
| Electrical symbols (basverdoes/ElectricalSymbolLibrary, CC0) | Schematic marks for riser sheets. Plot has no riser Sheet yet. Revisit then. |
| GSStnb/dxfBlocks | README is CC BY-NC-SA, non-commercial. |
| Sweet Home 3D furniture | GPL, cannot be linked into Plot. |
| Rayon KITS, ConceptDraw, paid CAD block sites | Not free to ship. |

## How it behaves in Plot

A library symbol is a Shape (`geom.kind === "symbol"`), not a Device. It gets no tag and no Schedule row. The drawing is copied into the `.plt` when placed, so a Project opens the same without the library. It sits on a Layer by its category (Doors and Windows on Openings, Structure on Walls, Network (racks and IT) on Shapes, the rest on Furniture) and can be moved to any other in the right panel.
