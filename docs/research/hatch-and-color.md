# Hatches and color pickers

Checked 2026-10-06. Isaiah asked for a fill color, an outline color and real hatch patterns on every closed shape, taken from an open-source tool rather than drawn by us. Plot is a closed commercial app, so only MIT, BSD, ISC, Apache-2.0 or public-domain code and data may ship. GPL tools are studied for behaviour only (`docs/research/oss-building-blocks.md`, section 5).

## Hatch patterns

Every CAD program uses the same pattern model: AutoCAD's `.pat` text file. Each pattern is a few families of parallel lines; a line is `angle, x-origin, y-origin, delta-x, delta-y, dash, gap, ...`. Scale multiplies every number; rotation adds to every angle. The standard names (ANSI31 to ANSI38, AR-CONC, BRICK, INSUL, ...) come from `acad.pat` and every program ships a copy.

| Source | License | Ships patterns? | Verdict |
|---|---|---|---|
| **LibreCAD** | GPLv2 (code and `support/patterns/*.dxf`) | Yes, as DXF blocks | **Not shippable.** GPL would cover Plot. Study only. |
| **QCAD** CE | GPLv3 with exceptions; Pro is commercial | Yes, `patterns/*.pat` | **Not shippable** (GPL). |
| **FreeCAD** TechDraw | LGPL-2.1+ (`Mod/TechDraw/PAT/FCPAT.pat`) | Yes | Possible, but LGPL data inside a bundled closed app is a grey area. Skip. |
| **ezdxf** (Python) | **MIT** | Yes: `tools/_iso_pattern.py`, 150+ patterns in mm, plus a `.pat` parser (`tools/pattern.py`) | **Use.** MIT, has every name Isaiah listed, and the parser is 40 lines to port. |
| **dxf-parser / three-dxf** (JS) | MIT | No pattern tables; they read HATCH entities only | Nothing to take. |
| **AutoCAD `acad.pat`** | Autodesk's file | Yes | Do not copy the file itself. The numbers are the industry standard, and we take them through ezdxf's MIT table. |

**Picked: ezdxf's pattern table and its `.pat` compiler.** `vendor/hatch-patterns/plot.pat` holds 20 patterns in inches (24 since hatch v2, below), converted from ezdxf (its MIT notice beside it). `src/document/hatch.ts` ports ezdxf's `PatternFileCompiler` and lays each family of lines across a shape's box. The desk clips them with an SVG `clipPath`; the PDF clips the same segments with a `W n` clip path, so screen and paper match line for line. Size: about 5 KB of text, no runtime dependency.

Scale follows AutoCAD: 1 is the `.pat` size on paper (ANSI31 lines 1/8 in apart). Plot refuses 0 and anything outside 0.01 to 20. AutoCAD draws AR-CONC, AR-SAND and GRAVEL at a building's size, so a new hatch of those starts 0.05 to 0.15 times smaller to read like the rest on paper. When a huge shape at a tiny scale would need more than 20,000 strokes, it spaces the lines out evenly instead, the same on the desk and the PDF.

## Hatch v2: CADCraft's sweep, four patterns and pick-point hatching (2026-10-13)

[CADCraft](https://github.com/storytold/cadcraft) (MIT OR Apache-2.0, a clean-room AutoCAD clone in Rust) carries 22 patterns (`crates/doc/src/library.rs`), a hatch line generator (`crates/render/src/hatch.rs`) and a pick-point boundary tracer (`crates/geom/src/region.rs`). Compared with Plot:

- **Patterns.** 18 of its 22 are ones Plot already had from ezdxf, with the same numbers (CADCraft's AR-CONC and AR-SAND are its own drawings, so Plot keeps ezdxf's). Plot took the four it lacked: DASH, NET3, ZIGZAG and GRASS. SOLID is Plot's Solid fill.
- **Generator.** Both use AutoCAD's model the same way: the pattern's origin at the drawing's 0,0, the family origin turned by the hatch angle and scaled, the step in the line's own frame, dashes anchored one shift further along each line. On a box, every stroke matched within 0.00001 in, for every pattern at three scales and angles. The difference was clipping: Plot drew each family across the shape's whole box and left the clip to SVG and the PDF's `W n`. Plot now sweeps each family across the rings and cuts it at their edges and holes (even-odd) first, as CADCraft does. Desk and PDF still draw the same list, inside the same clip. A round or slanted area takes a third to half fewer strokes, and a dot on an edge is whole or absent instead of cut in half.
- **Pick point.** `region.rs` splits every segment where it crosses another, merges ends within a tolerance, and traces the face around the click by always taking the sharpest left turn; every closed group inside that face that does not touch it is an island. Plot ported it with its 13 tests (`src/document/hatch-region.ts`) and builds the graph once per Sheet version, so hovering stays quick. One change: a long slanted segment registers in the grid cells along it, where CADCraft samples a coarse band of its box and can miss a crossing.

The Hatch tool (H) uses it: `docs/ui/hatch-v2/README.md`.

## Color picker

| Picker | License | Size (min+gzip) | Notes |
|---|---|---|---|
| **vanilla-colorful** 0.7.2 | **MIT** | **~2.7 KB** | Web component (`<hex-color-picker>`), no dependencies, keyboard and touch, styled through `::part`. Last release 2022: finished, not abandoned. |
| Pickr (`@simonwep/pickr`) | MIT | ~8 KB plus its CSS theme | Swatches and a hex field built in, but it brings its own look we would have to undo. |
| iro.js | MPL-2.0 | ~9 KB | File-level copyleft; canvas-drawn wheel that does not match Rayon. |
| Native `<input type="color">` | Browser | 0 | Opens the operating system's dialog: a different look on every PC, no presets, no recent colors, cannot sit in a popover. Plot used it for "Next shape" until now. |

**Picked: vanilla-colorful**, vendored in `vendor/vanilla-colorful` (only the HEX picker's files). Plot wraps it in a small popover (`src/shell/color-popover.ts`) in Rayon's style: a row of drafting presets, the last colors you used, the saturation square and hue bar, and a hex field. The swatch beside each Fill and Outline row opens it.

## Sources

- https://github.com/mozman/ezdxf (LICENSE, `src/ezdxf/tools/_iso_pattern.py`, `src/ezdxf/tools/pattern.py`)
- https://github.com/LibreCAD/LibreCAD (README, license)
- https://www.qcad.org/en/license
- https://github.com/FreeCAD/FreeCAD/tree/main/src/Mod/TechDraw/PAT
- https://github.com/web-padawan/vanilla-colorful (LICENSE, README size badge)
- https://github.com/Simonwep/pickr
- https://github.com/jaames/iro.js
- https://help.autodesk.com/view/OARX/2024/ENU/?guid=GUID-AB3B0C6B-F2C5-4A3A-B9D0-3E6A2AE0F7B7 (`.pat` format)
