# CADCraft curve geometry (ported)

Plot's curve fillet, tangent circles, Tangent and Quadrant snaps, a Callout's extra arrows and the DXF writer port single algorithms, with their tests, from [CADCraft](https://github.com/storytold/cadcraft) (v0.6.2), MIT OR Apache-2.0, Copyright (c) 2026 the ArtCraft Team and the CADCraft contributors. Plot uses it under MIT (see `LICENSE`). No CADCraft code ships as-is: each piece below was rewritten in TypeScript in Plot's paper inches, and each ported file starts with a header line naming its source.

| Plot file | CADCraft source |
|---|---|
| `src/document/callout-arrows.ts` | `crates/engine/src/cmd/mleader_edit.rs` (`add_leaders`, `remove_leaders`, `nearest_leader`) |
| `src/document/curve-geom.ts` | `crates/geom/src/intersect.rs` (`line_line_infinite`, `line_circle`, `circle_circle`), `crates/geom/src/curve.rs` (`Circle::tangent_points`, `Circle::common_tangents`) |
| `src/document/curve-tangent.ts` | `crates/engine/src/cmd/curves.rs` (`TanObj`, `ttr`) |
| `src/document/curve-ttt.ts` | `crates/engine/src/cmd/curves.rs` (`ttt`, `solve3`) |
| `src/document/fillet-curves.ts` | `crates/engine/src/cmd/modify2.rs` (`fillet_curves`, `trim_for_fillet`) |
| `src/document/fillet-polyline-all.ts` | `crates/engine/src/cmd/modify2.rs` (`fillet_polyline`) |
| `src/document/path-chain.ts` | `crates/engine/src/cmd/curves.rs` (`Chain::of`, `Chain::len`, `Chain::at_length_in`) |
| `src/document/edit-path-array.ts` | `crates/engine/src/cmd/modify2/patharray.rs` (`arraypath`) |
| `src/document/edit-grid-array.ts` | `crates/engine/src/cmd/array.rs` (`arrayrect`: columns, rows and a spacing for each) |
| `src/document/snap-curves.ts` | `crates/engine/src/snap.rs` (Quadrant, Tangent, deferred tangent, `resolve_deferred`) |
| `src/document/snap.ts` (`apparentHits` only) | `crates/engine/src/snap.rs` (Apparent Intersection, `mode::APP`); tracking ports are in `vendor/cadcraft-snap-tracking/README.md` |
| `src/document/layer-sets.ts` | `crates/engine/src/cmd/layer.rs` (`run_state_save`, `run_state_restore`, `run_state_rename`, `run_state_delete`, `restore_layers`) |
| `src/document/dxf-out.ts` | `crates/io/src/dxf_write.rs` and `dxf_write/{sections,layout,common,entity,objects}.rs` (the R2000 file skeleton: header, tables, the root dictionary and layouts, handles) |
| `src/document/dimension-figure.ts` | `crates/render/src/dim/variants.rs` (`draw_angular`, `draw_radius_or_diameter`), `crates/engine/src/cmd/annotate/angular.rs` (the quadrant a two-line DIMANGULAR measures) |
| `src/shell/command-history.ts` | `crates/ui-egui/src/cmdline.rs` (the command line's history, stepped by Up and Down) |

## Path array (ARRAYPATH)

Path array places Blocks along a Line, Polyline, Arc, Circle or Pathway. Pick one or more Blocks, then type `ARRAYPATH` (or `ME` for AutoCAD's MEASURE, which starts in Spacing), or choose Path array in Modify or in the right-click Transform menu. Click the path near the end where the tags should start, type a count or a spacing (`20'`, `20'-6"`), and press Enter. The preview shows each spot and the message line says how many and how far apart.

- **Half gap at ends** (the default) leaves half a gap at each end, the way installers space speakers, strobes and WAPs down a corridor. A spacing stays exactly what you type; what is left over splits between the two ends.
- **Block on each end** puts one on each end. With a spacing, the rest sit evenly between, never farther apart than the spacing.
- The picked Blocks move to the first spot and copies fill the rest. Each copy is a new Device with the next tag in its Series, so tags run in order down the path and the Schedules fill in. Blocks keep their own turn; they do not turn to follow the path.
- It is one undo step. The agent command line has it as `plot device along`.

## Array with rows (ARRAYRECT)

Array (`AR`) makes a grid as well as a row, for ceiling speakers, WAPs in an open office or a grid of smoke detectors. Pick the Blocks and Annotations, choose Array, and click the base point. Then set **Rows** above 1 in the pills beside **Columns**.

- With the gaps blank, the pointer sets the grid: it marks the corner of the next cell, the way AutoCAD's Unit cell does. In **Distribute** (D) it marks the far corner of the whole grid instead. The preview shows every spot as you move.
- Or type the gaps: **Distance** is the gap between columns and **Row gap** the gap between rows (`25'`, `20'-6"` on a scaled Page). Type one and leave the other blank for a square grid. Columns run across the page and rows run down, toward the side the pointer is on; **Angle** turns the whole grid.
- Rows 1 is the straight Array it always was.
- Each copied Block is a new Device with the next tag in its Series, handed out in reading order: top row first, left to right, the way Path array numbers down its path. Annotations copy too. It is one undo step, and up to 400 spots at once.
- The agent command line has it as `plot device grid`.

## Export as DXF

Right-click a page tab and choose Export as DXF… to save a drawn Page as a DXF an architect or engineer opens in AutoCAD. `plot page dxf <job> B01` does the same from the command line. The file is R2000 (AC1015) ASCII: older R12 has no lightweight polylines, multi-line text, true colors or line weights, and every CAD program since 2000 reads R2000.

- A Page with a Drawing Scale is in real inches of the building (INSUNITS inches, shown as feet and inches), so a 20 ft wall measures 20'-0". A Page with no scale is in paper inches. Up is up.
- Each Plot Layer is a DXF layer in its color, off where the Page hides it. Each Block is a DXF block, inserted at its spot with its Tag, Cable and Typical as attributes. Shapes keep their color, weight and dash. Walls, Locations and clouds are outlines; Dimensions are lines and words.
- The floor plan, title block, Notes, Markers and view cones are not in the file. Plot says so, and a note at the drawing's foot repeats it.

Files: `src/document/dxf-out.ts` (the writer), `dxf-shapes.ts`, `dxf-devices.ts`, `dxf-page.ts`, `src/sheet/dxf-export.ts`. Tests: `test/dxf-export.test.ts`.

Tests ported with them: `test/curve-geom.test.ts`, `test/fillet-curves.test.ts`, `test/curve-actions.test.ts`, `test/snap-curves.test.ts`. Path array's own tests: `test/edit-path-array.test.ts`, `test/agent-cli-path-array.test.ts`. Array with rows: `test/edit-grid-array.test.ts`, `test/agent-cli-grid-array.test.ts`. Plot's own tests for the Layer sets and the command history: `test/layer-sets.test.ts`, `test/command-history.test.ts`.
