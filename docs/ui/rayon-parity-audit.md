# Rayon parity audit — what we copy, what we skip, how it meshes

Audited 2026-09-25 from Rayon’s own docs (`docs.rayon.design`, `llms.txt`) and their public marketing chrome. The live editor refused this browser (Electron 42). Icons: Lucide is already Plot’s set (`src/shell/icons.ts`, MIT, 16px, 2px stroke). Keep it. Add glyphs from [lucide.dev](https://lucide.dev/) when a new tool needs one.

Plot product stays: local `.plt`, EDC title block, Viewport, Device tags, Patching Schedule. Rayon is the **look and the CAD verb list**.

## Chrome we copy

Rayon puts tools in a **bottom dock**, not a 48px top bar. A dark pill sits under the paper. When a command is live, a thin **command bar** shows modes and arguments (distance, angle) and a Done key. Properties open on the right only when something is selected or a command is running. Layers and libraries are a side panel, not a second website.

Plot’s v2 spec forbade chrome on the drawing. Isaiah just overrode that. The bottom dock is allowed. It must stay thin so the title block is never covered.

**Type and space.** Steal their density: 12px UI, 14px titles, 4px grid, 28px controls, 8–12px dock radius. Keep our blue (`--accent #1f6ca8`) and white paper. Their marketing orange is not ours.

**Fonts.** They use a clean geometric sans. We stay on `system-ui` / Segoe until a licensed face is picked. No third web font without a file in the repo.

**Sheet tabs.** They have pages in a panel. We add Visio/AutoCAD **page tabs** across the set.

## Feature list

Verdicts: **Copy** (do it like them), **Mesh** (same job, Plot words), **Later**, **Skip**.

### Layout (copy)

| Rayon | Verdict | Plot |
|---|---|---|
| Model canvas | Mesh | Plan / Underlay space |
| Paper canvas | Mesh | Sheet |
| View (crop, origin, scale, lock) | Copy | Viewport |
| Page (size, scale, PDF set) | Mesh | Sheet + Issue |
| Page panel | Mesh | Page tabs + a pages list |
| Layers | Already | Layers rail |
| Ctrl+K command palette | Copy | Same |
| Wheel zoom, middle pan | Copy | Sheet vs Viewport cameras we already split |

### Draw (copy)

Polyline, Line, Arc, Curve, Circle, Rectangle, Guideline. Modes and typed distance/angle in the command bar.

We already have line, arrow, polyline, arc, rectangle, circle, polygon, cloud, pen, freehand, text, callout. **Add** guideline, curve, and the live argument bar.

### Edit (copy the ones we lack)

We have trim, group, erase, move-by-drag, rotate handles.

**Add from Rayon:** Copy, Move (point to point), Offset, Scale, Join, Mirror, Fillet, Chamfer, Explode, Extend, Align, Boolean, Array, Polar array, Bucket, Break, Divide.

Same rule they use: select then command, or command then select, then Done.

### Annotate (mesh)

Dimensions, leaders, text, associative dimensions, distance and area. We have text box, callout, notes, markers. **Add** real dimensions and a measure tool. Notes/Markers stay ours (numbered shop notes, not a Rayon comment thread).

### Blocks and tables (mesh)

Rayon blocks and 4000-item furniture libraries → our Stencil and Visio import. Parametric blocks later.

Rayon tables / custom properties → Device fields and Schedules. Their schedule is procurement. Ours is camera / door / patching. Same chrome (a table on the paper or in the rail). Different columns.

### Import / export (mesh)

PDF and image import → Underlay. DWG/DXF later (v2 after Visio). Export PDF of our Arch D set. Skip their public share link.

### Walls, furniture, and openings (copy, from free libraries)

Walls are a draw tool: a double line you can offset, with doors and windows that cut a hole. Furniture, fixtures, racks, and doors come from libraries, not from drawing each one by hand.

Do not copy Rayon’s paid KITS art. Vendor only sets whose license allows a commercial shop-drawing app. Full notes: `docs/research/free-symbol-libraries.md`.

### Cloud (skip)

AI panel, AI visuals, AI tracing, realtime multiplayer, comments, version history in their cloud, workspaces, team billing, public models. Plot is localhost.

## How it meshes

1. **Restyle first.** Bottom Lucide dock, command bar, 12px type, our blue. Paper and title block geometry stay the prototype.
2. **Viewport = Rayon View.** Double-click enters. Wheel and pan stay inside the hole. Esc leaves.
3. **Page tabs.** One tab per Sheet, plus `+`.
4. **Then the missing CAD verbs.** Offset, fillet, dimensions, array — one at a time, same command-bar pattern.
5. **Stencil and schedules stay Plot.** Restyle the rails to their spacing. Do not replace Devices with furniture kits.

## Live editor, 2026-09-26

Clicked the open Rayon app (signed-in model “Copy of Onboarding model”). The bar is two rows. Each group has a more menu. This is that list, not the docs.

| Menu | Commands |
|---|---|
| Building | Wall, Opening, Zone, Zone divider |
| Draw | Polyline, Line, Arc, Curve, Circle, Rectangle, Polygon, Guideline |
| Modify | Copy, Move, Rotate, Offset, Trim, Group, Ungroup, Block, Unblock, Scale, Join, Mirror, Fillet, Chamfer, Explode, Extend, Align, Boolean, Array, Polar array, Bucket, Break, Divide |
| Annotate | Dimension, Angular dimension, Leader, Arrow, Text, Tag, Revision cloud, Page number |
| Layout | Page, View, Table |
| Measure | Comment, Annotate, Distance, Area |

Left rail, top to bottom: menu, layers, pages, blocks, paint, tables, properties, comments, AI. Right side stays open on the model (wireframe, grid, axis, view borders, units). Skip comments, AI, Share, and the credits box. Plot still lacks opening, zone, curve, guideline, the modify list after Offset, and real dimensions.

Used the tools on 2026-09-26, then undid. The bar above the dock is 12px, and the current word is bold. Done sits on the right. A selected object’s panel shows anchor, X Y, width, height, rotation, and a percent scale. Stroke on that model was 0.15 mm.

| Tool | What it asked, in order |
|---|---|
| Line | Set first point. Then Distance, Angle, and “Set another point or type distance.” Typing `3` filled Distance as `3 m`. |
| Copy, Move | Select the objects. Then pick a start point. |
| Rotate | Select the objects. Pick the center. Then “Pick start point or type angle.” |
| Offset | Select the objects. Then “Set offset distance.” |
| Scale | Select the objects. Then pick the first point. |
| Mirror | Select the objects. Then pick the first point of the mirror line. |
| Array | Select the objects. Then set the first point. |
| Polar array | Select the objects. Then set the rotation point. |
| Align | Select the objects. Then pick the first source point. |
| Fillet | Pick the first segment, the second segment, then the radius. The arc drew and showed its radius. |
| Chamfer | Pick the first segment, the second segment, then the distance. |
| Trim, Extend | “Pick paths to trim” / “Pick paths to extend,” and the command stays on. |
| Break | Select the objects. Then add the break points. |
| Boolean | “Select entities to union.” |
| Bucket | Pick an insertion point. It makes a filled shape and shows the area. |

## Open items, checked 2026-11-16

Rechecked on the Sample School at 1440 x 900. Most of the list above is built: Wall, Opening, Location, Spline, the whole Modify list except Boolean, Dimension, Measure with Area, page tabs with a list of every Page, and Ctrl+K. These are the gaps a daily user still felt, fixed one commit each (polish lane 3). Test: `test/polish-3-rayon.test.ts`.

| Item | Status |
|---|---|
| Offset ignored a Shape picked first and asked for it again. Rayon: "Select the objects. Then set offset distance." | **Done.** One Shape Offset can copy, picked first, goes straight to "Click the side for the copy". |
| An edit command's Distance pill cut its hint to "feet, or", so you could not tell a bare number means feet. | **Done.** The pill with the feet hint is 184 px wide and shows `feet, or 6"` whole. |
| Typing a length (Line, Polyline, Arrow, Polygon, Pathway) left the rubber band on the pointer: "10" still showed 69'-11" until Enter. | **Done.** While you type, the preview and its pill show the typed length (and a typed angle) toward the pointer; the next point follows the pointer again. |
| The page tabs' list of every Page was 180 px wide and cut names: "C01 · Security Systems…", "G02 · Wall Layouts and…". | **Done.** The list is 360 px wide, drops from under the list button, and shows every name whole. |
| The zoom menu's Minimap row sat 17 px in from every other label, and read as part of "Zoom to 400%". | **Done.** Every label in the menu lines up with Minimap's, as Rayon's checked menus do, and a rule sets the toggle apart. |
| A right-click menu opened by the mouse drew the focus ring round "Select all" when a key had been pressed before, so the menu looked half picked. | **Done.** Opened by the mouse, no row is ringed or filled; the first arrow key shows the ring and the fill as before. |
| Command prompts spelled the word two ways: "Click the Annotation to offset" but "Click the annotation to divide" (Break, Divide). | **Done.** Every edit prompt says Annotation, Plot's word for a drawn mark. |

Fixed after that pass (polish lane 5, same day). Tests: `test/polish-5-panel.test.ts`, `test/polish-5-units.test.ts`.

| Item | Status |
|---|---|
| A drawn Shape's panel showed X,Y in paper inches beside Width and Height in feet, and only Text had a Rotation row. | **Done.** On a Page with a Drawing Scale all four read in the building's feet and inches, X and Y from the Page's top-left corner. With no scale all four read paper inches. A Shape that keeps its turn has a Rotation row, and a turned Shape shows its own Width and Height. |
| Wall Thickness read `6" in` and Opening Width `3'-0" ft/in`. | **Done.** A value with its own marks has no unit word beside it. A Dimension's Offset had the same fault and is fixed too. |
| A Block's Tag could not be typed in the Block panel. | **Done.** The Tag is a field. It runs the Schedule's rename checks. Clear it and Plot numbers the Block again. |

Still open, biggest first:

- **Guideline, Boolean and Angular dimension** from Rayon's menus are not built. Angular dimension is not a small addition: a Dimension keeps two points and one straight line (`src/document/dimension.ts`), and an angle needs its own kind of Shape with an arc, a saved form in the `.plt`, and its own drawing on the desk and in the PDF.
- **An Arc and a Cloud drawn from two corners** have no Rotation row. Plot does not keep their turn, so the field would read 0 after every turn.
- **Rayon's percent scale** in the Shape panel is not built.

## Sources

- https://docs.rayon.design/llms.txt
- https://docs.rayon.design/documentation/design/shape-tools
- https://docs.rayon.design/documentation/design/editing-tools
- https://docs.rayon.design/documentation/layout-and-present/canvases
- https://docs.rayon.design/documentation/layout-and-present/views
- https://docs.rayon.design/documentation/layout-and-present/pages
- https://docs.rayon.design/documentation/rayons-basics/navigation-and-command-access
- https://lucide.dev/
- `src/shell/icons.ts`
- `docs/ui/design-spec-v2.md` (chrome sizes we are amending)
