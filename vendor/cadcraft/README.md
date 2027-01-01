# CADCraft curve geometry (ported)

Plot's curve fillet, tangent circles, Tangent and Quadrant snaps, a Callout's extra arrows, the DXF writer and the DXF floor plan reader port single algorithms, with their tests, from [CADCraft](https://github.com/storytold/cadcraft) (v0.6.2), MIT OR Apache-2.0, Copyright (c) 2026 the ArtCraft Team and the CADCraft contributors. Plot uses it under MIT (see `LICENSE`). No CADCraft code ships as-is: each piece below was rewritten in TypeScript in Plot's paper inches, and each ported file starts with a header line naming its source.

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
| `src/document/dxf-tags.ts` | `crates/dxf/src/lib.rs` (`parse_ascii`, `unescape_unicode`, `sections`, `records`) |
| `src/document/dxf-read.ts` | `crates/io/src/dxf_read.rs` (`read`, `header`, `tables` for layers, `parse_entities`, the INSERT arm with MINSERT) |
| `src/document/dxf-entities.ts` | `crates/io/src/dxf_read.rs` (`entity`: LINE, CIRCLE, ARC, ELLIPSE, LWPOLYLINE, SOLID, LEADER, MLINE, and the mirrored-OCS rules) |
| `src/document/dxf-text.ts` | `crates/io/src/dxf_read.rs` (`text_from`, the MTEXT arm), `crates/io/src/dxf_read/mtext_dxf.rs` (`decode_contents`) |
| `src/document/dxf-spline.ts` | `crates/io/src/dxf_read.rs` (the SPLINE arm), `crates/geom/src/spline.rs` (`Spline::eval`) |
| `src/document/dxf-binary.ts` | craft-libs `crates/dxf/src/lib.rs` (`parse_binary`, `legacy_binary_layout`, `kind_of`), the DXF reader CADCraft v0.6.2 moved there, MIT |
| `src/document/dxf-mleader.ts` | `crates/io/src/dxf_mleader.rs` (`parse`, `read`, `attach_point`) |
| `src/document/dxf-hatch.ts` | `crates/io/src/dxf_read.rs` (`hatch`: the boundary loops only) |
| `src/document/dxf-geom.ts` | `crates/geom` (bulge arcs, `Ellipse`) |
| `src/document/polyline-arcs.ts` | `crates/geom/src/curve.rs` (`bulge_to_arc`, `arc_to_bulge`, `LwPolyline::area`), `crates/engine/src/cmd/draw/line_pline.rs` (`tangent`, `tangent_bulge`: PLINE's Arc option) |

## Arc sides in Polylines (PLINE Arc)

A Polyline side can be an arc, as in AutoCAD's PLINE. Each point keeps a bulge, as LWPOLYLINE does: 0 is straight, 1 is a half circle, and the sign says which way it bends. Old files have none and open unchanged.

- **Draw:** while a Polyline is under way, press A to draw arcs and L to go back to lines, or click Arc and Line in the command bar. Each arc leaves the last side smoothly (tangent). Each new Polyline starts with lines. Before the first point, L still switches Once and Loop.
- **Edit:** pick the Polyline. Ctrl-drag (Cmd on a Mac) a straight side's middle grip to bend it into an arc through the pointer. An arc side's middle grip sits on the arc, and a plain drag reshapes it. A plain drag on a straight side's middle grip still adds a point. Right-click a side for Make arc (a quarter circle) or Make straight. Each is one undo step.
- **Works with arcs:** the desk, the issued PDF, picking, snaps (Endpoint, Midpoint on the arc, Center, Nearest, Tangent, Quadrant), Length, area, Offset (an arc stays an arc on the same center), Explode (arcs become Arcs), and Export as DXF (LWPOLYLINE bulges, code 42).
- **Not yet:** Trim, Join, Break and Divide work on the arc as fine straight pieces. Fillet, Lengthen and Extend refuse an arc end and say so. A stretch that is not even both ways keeps the bulges, which is close but not exact. A first side drawn as an arc heads east. Plot reads DXF only as a floor plan, so there is no DXF import into Shapes.

Files: `src/document/polyline-arcs.ts`, `src/sheet/polyline-command.ts`. Tests: `test/polyline-arcs.test.ts`.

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

## Open a DXF floor plan

Place floor plan takes a `.dxf` as well as a PDF or a picture: pick it, or drop it on the Viewport. `plot sheet plan <job> B01 --file /full/path/plan.dxf` does the same from the command line.

- Plot reads the DXF's model space and draws it as a one-page PDF of thin black lines and words, named for the DXF. From there it is a PDF plan like any other: Faded and Color, opacity, Set scale, snapping to the plan's own lines, saved in the PLT, and printed when you Issue.
- The PDF is drawn at a standard scale and stores it, the way AutoCAD's plot to PDF does. A scale note in the drawing's own words ("SCALE: 1/8" = 1'-0"") wins. Without one, Plot takes the largest architect's scale at which the drawing fits an ANSI D sheet (36 x 24 in less an inch round), then an engineer's scale for a big site. Place floor plan then offers the largest standard scale that fits the Viewport, as for any scaled PDF.
- Units come from the DXF ($INSUNITS). A file that does not say is read in inches when it shows feet and inches ($LUNITS or $DIMLUNIT architectural), else in inches (millimeters when it says it is metric), and Plot says so: set the scale off two points if the size looks wrong. $INSUNITS is only the unit for inserting blocks, and a plan started from a metric template can say millimeters while it is drawn in inches. So when three or more of its dimensions show feet and inches that match their measured length in inches (or feet), Plot takes that unit and says so (`dxf-units.ts`, Plot's own).
- Layers that are off, frozen or set not to plot stay out, and so does paper space. Blocks are drawn in place, nested, scaled, turned and mirrored. Hatches show their outline only. Tables, multileaders (the note, its leader and arrowhead) and multilines draw too. Words in a mirrored block read the right way round, on the spot the mirrored words cover. Colors are not kept: the plan draws black, like an architect's PDF.
- Plot opens text and binary DXF, R12 to 2018, and DWG, R12 to 2018 and later (see "Open a DWG floor plan" below). A file that is not a DXF at all gets "Plot can't read that file as a DXF." A DXF with lines only on a layout says it has nothing in model space.
- A huge file stops at 250,000 lines and 25,000 words and says so. A stray shape far off the plan (an old block a mile away) is left out, so it can't shrink the floor to a dot, and Plot says how many.

Files: `src/document/dxf-read.ts` (the reader) and its helpers `dxf-tags.ts`, `dxf-binary.ts`, `dxf-units.ts`, `dxf-mleader.ts`, `dxf-entities.ts`, `dxf-text.ts`, `dxf-spline.ts`, `dxf-hatch.ts`, `dxf-geom.ts`, `dxf-extents.ts`; `src/document/dxf-to-pdf.ts` and `dxf-pdf-text.ts` (the PDF); `src/sheet/dxf-plan.ts` (the desk). Tests: `test/dxf-read.test.ts`, `test/dxf-to-pdf.test.ts`, `test/dxf-binary.test.ts` (with ezdxf's own R12 and R2000 binary samples, MIT), `test/dxf-real.test.ts` (bugs found opening real plans), fixture `test/fixtures/dxf/room-feet.dxf`. On screen: `node scripts/dxf-plan-walk.mjs <out dir>` places the fixture, snaps a Line to its wall corners, issues the set and tries a broken binary DXF, a DWG named .dxf, an empty file and a layout-only DXF, in light and dark.

## Open a DWG floor plan

Place floor plan, a drop on the Viewport and `plot sheet plan --file plan.dwg` take a `.dwg` too. Plot reads it into a DXF with acadrust (MPL-2.0, unmodified, built to WebAssembly: `vendor/dwg/README.md`), then places that DXF exactly as above, so units, scale, snaps and Issue are the same. Plot looks at the file's first bytes, so a DWG someone renamed `.dxf` opens too.

- The 3 MB reader loads only when you open a DWG, in a worker of its own, and turns a typical plan into a DXF in about a third of a second.
- It reads DWG R12 through 2018 (AC1009 to AC1032, the format AutoCAD 2018 and later save). Parts of the drawing it can't read are left out, and Plot says how many.
- A damaged or cut-off DWG gets "Plot can't read that DWG. It may be damaged. Open it in CAD, run Recover, save it, and try again." A newer version gets "That DWG is newer than Plot can read…", an old one (R10 and before) "Plot can't open DWG files from AutoCAD R9…". A DWG with nothing 2D in model space says so, as a DXF does.
- A SPLINE that keeps only its fit points (how a DWG stores a spline drawn through points) is drawn through them as the cubic CAD draws (`dxf-spline-fit.ts`, Plot's own, after The NURBS Book 9.2.2), so it matches AutoCAD's own DXF of the same drawing.

Files: `src/document/dwg-read.ts`, `src/document/dwg-worker.ts`, `vendor/dwg/`. Tests: `test/dwg-read.test.ts` (a DWG saved by AutoCAD against its DXF twin, from ACadSharp, MIT; the same drawing as DWG 2000 and 2004; damaged, too new and too old files), `test/dxf-spline-fit.test.ts`. On screen: `node scripts/dwg-plan-walk.mjs <out dir> [plan.dwg ...]` places each DWG, snaps a Line to it, undoes, reloads and issues, in light; then in dark tries a cut-off DWG, a too-new and a too-old one, an empty file and a DWG named .dxf, and places one from the command line.

Tests ported with them: `test/curve-geom.test.ts`, `test/fillet-curves.test.ts`, `test/curve-actions.test.ts`, `test/snap-curves.test.ts`. Path array's own tests: `test/edit-path-array.test.ts`, `test/agent-cli-path-array.test.ts`. Array with rows: `test/edit-grid-array.test.ts`, `test/agent-cli-grid-array.test.ts`. Plot's own tests for the Layer sets and the command history: `test/layer-sets.test.ts`, `test/command-history.test.ts`.
