# Visio draw tools, for Plot

Question: what does Microsoft Visio actually give a shop-drawing author for drawing, dropping, grouping, line format, and glue — and what should Plot steal now versus leave for Blocks or for Visio import (v2)?

Checked 2026-08-23 against Microsoft Support and Microsoft Learn. File-format detail (masters as XML, Geometry rows, `Connect` edges) lives in `docs/research/visio-import.md`. This note is the authoring surface.

Plot language (from `CONTEXT.md`):

| Plot | Visio word this maps to |
| --- | --- |
| **Block** | Master on a stencil. The reusable drawing you drop. |
| **Device** | Instance of that master on a page (or an unplaced Schedule row — Visio has no Schedule). |
| **Stencil** | A library of masters (`.vssx` / My Shapes / Document Stencil). |
| **Figure** | Geometry inside a Block (Visio `Shape` / Geometry / grouped subshapes). Plot used to call this Shape. Not a synonym for Block. |
| **Shape** | A drawn line, rectangle, circle, arc, freehand, arrow, or callout on the Sheet. Not a Device. |
| **Group** | Saved bundle on the sheet after a selection (copy, paste, cut, z-order, group, ungroup). Not the pick itself. Not a numbering concept. Not the grouped internals of a master. |
| **Text box** | Free text on the plan that is not a numbered Note. |
| **Cable** | Reserved on the Device. Not drawn in v1. Visio glue and connectors are the later analog. |

Primary sources: Microsoft Support Visio help and Microsoft Learn ShapeSheet / VBA. URLs at the bottom.

## 1. Drawing tools

Visio does not start you in a CAD-style draw command. Home → Tools puts the window in a **mode**. Microsoft itself says this “can be confusing sometimes,” and tells you to bounce between Pointer (`Ctrl+1`) and Connector (`Ctrl+3`), and to press Esc until you are back on the Pointer. [Add connectors](https://support.microsoft.com/en-us/office/add-connectors-between-visio-shapes-eaa045c8-5ce9-4d4b-bd30-bb87dc8ac65a), [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points).

The Drawing Tools flyout sits on the arrow next to **Rectangle**. Rectangle, Ellipse, Line, Arc, Freeform, and Pencil live there. [Draw a shape](https://support.microsoft.com/en-us/office/draw-a-shape-in-visio-259ed0da-4444-4bf3-9093-33a0a79629e8), [Pencil / Line / Arc / Freeform](https://support.microsoft.com/en-us/visio/draw-lines-and-shapes-with-the-pencil-line-arc-or-freeform-tools).

Keyboard shortcuts from [Keyboard shortcuts for Visio](https://support.microsoft.com/en-us/accessibility/visio/keyboard-shortcuts-for-visio):

| Tool | Shortcut | What Microsoft says it does |
| --- | --- | --- |
| Pointer | `Ctrl+1` | Regular editing. Leave every other tool here. |
| Text | `Ctrl+2` | Click or drag a **text box** on the page. |
| Connector | `Ctrl+3` | Drag a connector from one shape to another. |
| Pencil | `Ctrl+4` | Draw, or edit vertices on an existing shape. |
| Freeform | `Ctrl+5` | Irregular / freehand segment. |
| Line | `Ctrl+6` | Straight segment. |
| Arc | `Ctrl+7` | Curved segment. |
| Rectangle | `Ctrl+8` | Closed rectangle. |
| Ellipse | `Ctrl+9` | Circle or oval (closed). |
| Connection Point | `Ctrl+Shift+1` | Add / move / delete ports on a shape. |
| Text Block | `Ctrl+Shift+4` | Move or rotate a shape’s text independently of the geometry. |

VBA confirms the UI tools: `DrawRectangle` “is equivalent to using the Rectangle tool”; `DrawOval` “is equivalent to using the Ellipse tool.” Arguments are internal drawing units in the page, master, or group. [Shape.DrawRectangle](https://learn.microsoft.com/en-us/office/vba/api/visio.shape.drawrectangle), [Shape.DrawOval](https://learn.microsoft.com/en-us/office/vba/api/visio.shape.drawoval).

### Rectangle and ellipse / circle

Home → Tools → Rectangle flyout → **Rectangle** or **Ellipse**. Drag on the page. Click Pointer when done.

These two tools produce **closed shapes automatically**. Closed shapes get a solid fill by default. Fill only applies to a closed shape. Microsoft’s own example: a filled rectangle is closed; an unfilled triangle that shows the page through it is not. [Draw a shape](https://support.microsoft.com/en-us/office/draw-a-shape-in-visio-259ed0da-4444-4bf3-9093-33a0a79629e8).

There is no separate Circle tool. A circle is an ellipse whose width-height box is square.

### Line, arc, freeform

Same flyout. Draw the first segment. The shape then shows **vertices**. To add the next segment, click the last vertex and drag. You can **switch tools mid-shape** (start with Line, finish with Arc). Undo a segment with `Ctrl+Z` (reverse order). Close the path by dragging the last endpoint onto the first vertex; the shape turns opaque. [Pencil / Line / Arc / Freeform](https://support.microsoft.com/en-us/visio/draw-lines-and-shapes-with-the-pencil-line-arc-or-freeform-tools).

A lone Line is geometry, not a connector. Microsoft: if you want the line to attach to shapes and move with them, use connectors. Extra Line segments started from an existing endpoint **glue to that endpoint** so the pieces act like one shape. [Draw a line](https://support.microsoft.com/en-us/visio/draw-a-line).

### Pencil

Pencil is two jobs:

1. Draw a line (same as Line, from the floating toolbar or the flyout). [Draw a line](https://support.microsoft.com/en-us/visio/draw-a-line).
2. **Edit vertices** on most shapes: select a vertex and press Delete; `Ctrl+click` to add a vertex; drag a vertex to reshape. [Draw a shape](https://support.microsoft.com/en-us/office/draw-a-shape-in-visio-259ed0da-4444-4bf3-9093-33a0a79629e8).

That second job is how you turn a dropped rectangle into a custom outline without starting over.

### Connector

Not in the Rectangle flyout. Home → Tools → **Connector**, or `Ctrl+3`. Click a shape and drag to another shape. Pointer (`Ctrl+1`) to stop. [Add connectors](https://support.microsoft.com/en-us/office/add-connectors-between-visio-shapes-eaa045c8-5ce9-4d4b-bd30-bb87dc8ac65a).

Two other ways Microsoft documents:

- **AutoConnect** (View → Visual Aids). Hover a shape, use the arrows, pick from a four-shape mini toolbar. File-level option; some templates turn it on. [Add connectors](https://support.microsoft.com/en-us/office/add-connectors-between-visio-shapes-eaa045c8-5ce9-4d4b-bd30-bb87dc8ac65a).
- **Connect Shapes** (not on the ribbon by default; add it under File → Options → Customize the Ribbon). Connects selected shapes in selection order.

Connectors only work **on the same page**. Cross-page is an Off-page Reference hyperlink, not a glued line. [Add connectors](https://support.microsoft.com/en-us/office/add-connectors-between-visio-shapes-eaa045c8-5ce9-4d4b-bd30-bb87dc8ac65a).

The default is the **Dynamic connector**, which re-routes around other shapes. Many shapes on More Shapes → Visio Extras → Connectors do **not** auto-reroute. You can Change Shape an existing connector to one of those. [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points). Routing style (right-angle / straight / curved) is Design → Layout → Connectors, or the connector’s right-click menu.

A connector is a 1-D **shape**. It can carry text. Themes can add arrowheads. Format (weight, dash, arrows) is the same Line UI as any other shape. See §4.

### Text box

Two different text tools:

**Text (`Ctrl+2`).** Home → Tools → Text. Click or drag on the page. That creates a **text box**: “a shape you can add to your drawing that lets you place text anywhere,” independent of other shapes. Format it like a shape (fill, line, effects). Pointer-drag moves or rotates it. [Add, edit, move, or rotate text](https://support.microsoft.com/en-us/visio/add-edit-move-or-rotate-text-in-visio), [Add text to a page](https://support.microsoft.com/en-us/visio/add-text-to-a-page).

**Type-into-a-shape.** Select a shape and type. The text belongs to that shape. Double-click to edit. Visio may zoom in while you type (File → Options → Advanced → “Automatically zoom text when editing” set to 0 to stop). [Add, edit, move, or rotate text](https://support.microsoft.com/en-us/visio/add-edit-move-or-rotate-text-in-visio).

**Text Block (`Ctrl+Shift+4`).** Moves or rotates the text **on** a shape without moving the geometry. After you switch back to Pointer, the text keeps that offset. Pointer-dragging the text then moves the whole shape. [Add, edit, move, or rotate text](https://support.microsoft.com/en-us/visio/add-edit-move-or-rotate-text-in-visio).

Plot’s **Text box** is the first of these (free text on the plan). Plot’s Device name on the plan is closer to “text that belongs to the shape.” Plot’s **Note** is a numbered list on the Sheet, not Visio text.

### Callout

Callout is **not** a Drawing Tool. Insert → Diagram Parts → **Callout**. Pick a style. If a shape is selected, the callout is **associated** with it: it moves, copies, and deletes with that shape. If nothing is selected, it lands in the middle of the view, unassociated. Associate later by dragging the yellow control handle onto a shape. Color follows the drawing theme; you cannot recolor one callout without changing the theme. [Annotate a diagram by using callouts](https://support.microsoft.com/en-us/visio/annotate-a-diagram-by-using-callouts).

Microsoft also ships **callout shapes on some stencils**. Those can be connected, but they are **not associated**: they do not move, copy, or delete with the target. Same word, two products. [Annotate a diagram by using callouts](https://support.microsoft.com/en-us/visio/annotate-a-diagram-by-using-callouts).

Plot already decided Notes + Markers (triangle, optional cloud, list owns the number). Do not import Visio’s associated-callout model as Plot’s Note.

## 2. Masters, stencils, and dropping (Block / Device)

This is the Visio idea Plot already named.

Microsoft: “Shapes in Visio stencils are often referred to as **master shapes**. When you drag a master shape onto a drawing page, you create a copy (or **instance**) of the master. The master itself remains on the stencil so that you can use it repeatedly.” [Create a shape](https://support.microsoft.com/en-us/visio/create-a-shape), [Edit a master shape](https://support.microsoft.com/en-us/office/edit-a-master-shape-8b74915c-6ae4-4051-89f2-c1972bd62c87).

That drag is Plot dropping a **Block** and getting a **Device**.

VBA makes the same move: open a stencil, get a `Master` by name, `page.Drop(master, x, y)`. [Programmatically add shapes](https://learn.microsoft.com/en-us/visualstudio/vsto/how-to-programmatically-add-shapes-to-a-visio-document).

### Where masters live

- **Built-in stencil** (comes with a template): not editable. Copy it, then edit the copy. [Create, save, and share custom stencils](https://support.microsoft.com/en-us/visio/create-save-and-share-custom-stencils), [Create a shape](https://support.microsoft.com/en-us/visio/create-a-shape).
- **Custom stencil / Favorites / new stencil**: editable. Title-bar asterisk means you can add, delete, and rename masters. Save as `.vssx` in My Shapes. Share the file. [Create, save, and share custom stencils](https://support.microsoft.com/en-us/visio/create-save-and-share-custom-stencils).
- **Document Stencil**: every master used on the pages of this drawing. Editing a master here is how a drawing’s instances stay related. Microsoft only lets you edit masters on a new stencil, Favorites, Document Stencil, or a custom stencil. [Edit a master shape](https://support.microsoft.com/en-us/office/edit-a-master-shape-8b74915c-6ae4-4051-89f2-c1972bd62c87).

How a drawn outline becomes a master: More Shapes → New Stencil, drag the page shape into the stencil, Rename Master, Save. Or New Master on an editable stencil, then Edit Master Shape and draw inside that window. [Draw a shape](https://support.microsoft.com/en-us/office/draw-a-shape-in-visio-259ed0da-4444-4bf3-9093-33a0a79629e8), [Create a shape](https://support.microsoft.com/en-us/visio/create-a-shape).

`Ctrl+Enter` inserts the selected master(s) onto the page. Arrow keys walk masters in the stencil. [Keyboard shortcuts](https://support.microsoft.com/en-us/accessibility/visio/keyboard-shortcuts-for-visio).

### What a drop inherits

A master is often **many small shapes grouped together**. Ungrouping a master can strip properties; Microsoft tells you not to, and to use Master Explorer on the Developer tab instead. [Edit a master shape](https://support.microsoft.com/en-us/visio/edit-a-master-shape). Those internals are Plot **Shapes** inside a **Block**, not a Plot **Group**.

Shape Data (typed fields: string, list, number, Boolean, date, duration, currency) belongs on the master if every drop should carry the same fields. Microsoft’s example is “name and employee number on the master of a person shape.” [Add data to Visio shapes](https://support.microsoft.com/en-us/visio/add-data-to-visio-shapes). That is the Visio analog of Device / Schedule columns. Plot v1 already stores the Device as the Schedule row. Full Visio `Prop` import is v2 (`docs/research/visio-import.md`).

When you drop onto a **scaled** page, “the shape resizes to match the drawing scale.” If the master’s own scale is wildly off the page scale, Visio does **not** resize it. Building-plan shapes are meant for scaled pages; flowchart shapes are 1:1. [Change the drawing scale](https://support.microsoft.com/en-us/visio/change-the-drawing-scale-on-a-page-in-visio). Plot’s locked rule is close: first drop on a scaled Underlay uses Block default times that scale; later one-off resizes do not rewrite the Block (`docs/spec/plot-v1.md`).

## 3. Group / ungroup

Microsoft: drag a selection (or `Ctrl+click`), right-click → Group → Group, or `Ctrl+Shift+G`. Ungroup is `Ctrl+Shift+U`. “You can do anything to a group of shapes that you can do to a single shape: resize it, rotate it, align it… Visio treats a group as one big shape.” [Group or ungroup shapes](https://support.microsoft.com/en-us/visio/group-or-ungroup-shapes-in-visio). The shortcut page also lists `Ctrl+G` as group. [Keyboard shortcuts](https://support.microsoft.com/en-us/accessibility/visio/keyboard-shortcuts-for-visio).

Add / remove without exploding the group: Home → Arrange → Group → Add to Group / Remove from Group. Nested groups are legal and **slow Visio down**; Microsoft says add/remove instead of nesting deeply. [Group or ungroup shapes](https://support.microsoft.com/en-us/visio/group-or-ungroup-shapes-in-visio).

Two Visio “groups” Plot must not mash together:

1. **Page lasso group** — several Devices (and maybe text boxes) moved as one. This is Plot **Group**. Spec: copy, paste, cut, z-order, group, ungroup. Not numbering.
2. **Grouped master** — the Block’s internal Shapes. Ungrouping this is how people break a camera symbol. Leave it as the Block’s shape tree.

## 4. Line weight, dash, arrows

Same Line UI for rectangles, freehand geometry, and connectors.

Home → Shape Styles → **Line** → Weight / Dashes / Arrows. Or right-click → Format Shape → Line: type, color, transparency, width, dash, cap. Width in the pane is in **0.25 pt** steps. [Format a shape](https://support.microsoft.com/en-us/visio/format-a-shape-in-visio), [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points), [Draw a line](https://support.microsoft.com/en-us/visio/draw-a-line).

ShapeSheet names the cells. [Line Format Section](https://learn.microsoft.com/en-us/office/client-developer/visio/line-format-section): pattern, weight, color, arrowheads, arrow size, rounding radius, cap (round or square).

| Cell | Values Microsoft documents | Source |
| --- | --- | --- |
| `LineWeight` | Number plus unit. If you omit the unit, Visio uses the text unit from Options. **“Line weight is independent of the scale of the drawing. If the drawing is scaled, the line weight remains the same.”** | [LineWeight Cell](https://learn.microsoft.com/en-us/office/client-developer/visio/lineweight-cell-line-format-section) |
| `LinePattern` | 0 none, 1 solid, 2–23 stock dashes. Custom pattern via `USE`. | [LinePattern Cell](https://learn.microsoft.com/en-us/office/client-developer/visio/linepattern-cell-line-format-section) |
| `BeginArrow` / `EndArrow` | 0 none; 1–45 stock ends (Line dialog index). Custom end via `USE`. Size is `BeginArrowSize` / `EndArrowSize`. | [EndArrow Cell](https://learn.microsoft.com/en-us/office/client-developer/visio/endarrow-cell-line-format-section) |

For process diagrams Microsoft prefers **Reverse Ends** (add it to the ribbon) over swapping arrowheads, because that reverses the connector’s flow, not just its cosmetics. [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points).

Themes (Design → Themes, and Variants → Connectors) can put arrowheads on connectors that look plain in the default style. [Add connectors](https://support.microsoft.com/en-us/office/add-connectors-between-visio-shapes-eaa045c8-5ce9-4d4b-bd30-bb87dc8ac65a).

Shop-drawing takeaway: paper line weight should **not** thicken when the Underlay scale changes. Visio already made that choice. Plot should store weight in paper points (or inches), not in Underlay feet.

## 5. Connection points and glue (cables, later)

Do not build this in v1. Store room for it on the Block. Cable stays reserved on the Device.

**Glue** “is what keeps shapes and connectors attached.” Glue on: move a Device, the connector stays. Glue off: the connector detaches. Default for *new* connectors is View → Visual Aids dialog launcher → Snap & Glue → Glue checkbox. Existing connectors do not follow that default. [Glue or unglue connectors](https://support.microsoft.com/en-us/visio/glue-or-unglue-connectors).

A glued endpoint shows **green** dots; unglued shows white or grey. Drag an endpoint off a port to unglue one end. Select connector(s) and press an arrow key to unglue. Drag an endpoint onto a green-highlighted outline or point to glue. [Glue or unglue connectors](https://support.microsoft.com/en-us/visio/glue-or-unglue-connectors).

Two glue kinds, and a connector can mix them:

- **Point / static:** drag port-to-port. The cable stays on that port if the Device moves or rotates.
- **Dynamic / shape-to-shape:** drag center-to-center until a green box wraps the shape. The cable jumps to the nearest port as the Device moves. AutoConnect and Connect Shapes create dynamic glue on both ends.

[Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points), [Glue or unglue connectors](https://support.microsoft.com/en-us/visio/glue-or-unglue-connectors).

**Connection point** = a port you can glue to. Visible when you hover with the Connector tool or drag a connector/line near the shape. You can also glue to vertices, handles, and geometry (Snap & Glue dialog). [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points).

Home → Connection Point tool (`Ctrl+Shift+1`). View → Visual Aids → Connection Points to show them. `Ctrl+click` adds a port; `Ctrl+drag` moves; select (magenta) and Delete removes. Right-click a port: **Inward** (default — connectors glue *to* it), **Outward** (this 2-D shape glues *onto* another inward port), **Inward & Outward**. [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points).

ShapeSheet: one row per port. [Connection Points Section](https://learn.microsoft.com/en-us/office/client-developer/visio/connection-points-section). Cells: `X` / `Y` (local), `DirX` / `DirY` (alignment vector for a dynamic connector; both zero = directionless), `Type` 0 inward / 1 outward / 2 both. [Connection Points row](https://learn.microsoft.com/en-us/office/client-developer/visio/connection-points-row-connection-points-section), [Type / C Cell](https://learn.microsoft.com/en-us/office/client-developer/visio/typec-cell-connection-points-section). XML: those cells live on `master#.xml` and `page#.xml`. [Cell element (Connection Row)](https://learn.microsoft.com/en-us/office/client-developer/visio/cell-element-connection-rowvisio-xml).

You cannot put a label on a port. Microsoft’s workaround is Text Block to slide the shape’s text next to the port, or group several one-port shapes. [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points).

**Snap** is separate from glue. Snap pulls edges to grid, rulers, guides, other geometry. Same Snap & Glue dialog. Default snaps to ruler subdivisions and grid. [Adjust snap strength](https://support.microsoft.com/en-us/visio/adjust-snap-strength-or-turn-snap-off).

Visio **layers** can disable Snap or Glue for a whole category of shapes, and can hide / lock / no-print that category. A shape can sit on many layers. [Use layers](https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes), [Add a layer](https://support.microsoft.com/en-us/visio/add-a-layer). That is not AutoCAD’s layer model (see §6).

For Plot cables later: ports live on the **Block**; glued edges live on the **Sheet**; static vs dynamic is a real product choice (door contact to a fixed jamb vs a run that should re-dock when you nudge a camera).

## 6. Visio vs AutoCAD, for a contractor shop-drawing author

Eastern DataComm authors in Visio today. The architect / GC building is background. You do not redraw the building. Microsoft’s own CAD articles describe Visio as the place you **import** a DWG and “overlay shapes to give it more meaning.” [Import an AutoCAD drawing](https://support.microsoft.com/en-us/visio/import-an-autocad-drawing) (from search snippet; same family as the convert article below).

Facts Microsoft documents, not a marketing comparison.

### What Visio has that AutoCAD does not (for this job)

**A stencil of masters you drop as instances.** AutoCAD has blocks; Visio’s daily loop is the Shapes window: drag master, get instance, master stays. Shape Data, connection points, and grouped internals travel with the master. That is Plot Block → Device. Microsoft never describes CAD import that way. [Create a shape](https://support.microsoft.com/en-us/visio/create-a-shape), [Add data to Visio shapes](https://support.microsoft.com/en-us/visio/add-data-to-visio-shapes).

**Glue that stays attached when you move a Device.** Dynamic connectors re-route. AutoConnect. Static vs dynamic ends. A shop that draws cables as Visio connectors gets “move the camera, the run follows.” AutoCAD lines do not do that unless someone built a constraint system. [Glue or unglue connectors](https://support.microsoft.com/en-us/visio/glue-or-unglue-connectors), [Edit connector lines](https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points).

**Shape Data plus (Professional) Excel / data-source link.** Typed fields on the symbol, optional row-to-shape link, data graphics. Changes in the Shape Data window do **not** write back to the source. [Add data to Visio shapes](https://support.microsoft.com/en-us/visio/add-data-to-visio-shapes), [Import data to shapes](https://support.microsoft.com/en-us/visio/import-data-to-shapes-in-your-drawing). Plot’s Schedule is the honest contractor version of this. AutoCAD attributes exist; they are not Visio’s pane-and-refresh product.

**Diagram annotation that is not CAD text.** Text tool text boxes, Text Block offsets, associated callouts that ride with a shape, themes. [Add, edit, move, or rotate text](https://support.microsoft.com/en-us/visio/add-edit-move-or-rotate-text-in-visio), [Callouts](https://support.microsoft.com/en-us/visio/annotate-a-diagram-by-using-callouts).

**Line weight that ignores drawing scale.** [LineWeight Cell](https://learn.microsoft.com/en-us/office/client-developer/visio/lineweight-cell-line-format-section). On a shop sheet, a 0.5 pt leader stays 0.5 pt at 1/8" = 1'-0" and at 1/4" = 1'-0".

**Per-page drawing scale that resizes dropped masters** (when the master was built for that kind of scale). [Change the drawing scale](https://support.microsoft.com/en-us/visio/change-the-drawing-scale-on-a-page-in-visio).

**Layers as categories, not CAD layers.** Visible / print / lock / snap / glue / color. One shape, many layers. Deleting a layer can delete its shapes. [Use layers](https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes).

### What AutoCAD has that Visio does not (for this job)

**Model space vs paper space, and several viewports at different scales on one sheet.** Microsoft has to teach these CAD words to Visio users. Insert CAD uses “the last saved spatial view.” Paper space may contain rectangular viewports, each at its own scale or angle. Convert-to-Visio-shapes is **one-way**. In paper space, only objects not clipped by the viewport become real Visio shapes; clipped geometry becomes lines (a clipped circle becomes a polyline). [Open, insert, convert, and save DWG and DXF](https://support.microsoft.com/en-us/visio/open-insert-convert-and-save-dwg-and-dxf-autocad-drawings).

**Native DWG entities and CAD layer control.** After insert, the CAD drawing is a CAD Drawing Object. You can change AutoCAD layer properties and crop it; converting layers to Visio shapes is optional and irreversible. Visio SKU limits: Plan 2 imports DWG/DXF through AutoCAD 2017; Standard / Professional stop at AutoCAD 2007. Newer files must be save-as’d down in AutoCAD first. [Open, insert, convert, and save DWG and DXF](https://support.microsoft.com/en-us/visio/open-insert-convert-and-save-dwg-and-dxf-autocad-drawings).

**Plot scale vs drawing units.** If those differ, Visio may not display the drawing as AutoCAD did. Microsoft’s workaround is an adjusted Visio page scale used only for import, not in AutoCAD. [Prepare for an AutoCAD import](https://support.microsoft.com/en-us/visio/prepare-for-an-autocad-import) (from Microsoft’s own import-prep article).

**A multi-page Visio file is not one DWG.** Save as DWG/DXF is **one Visio page per file**. [Open, insert, convert, and save DWG and DXF](https://support.microsoft.com/en-us/visio/open-insert-convert-and-save-dwg-and-dxf-autocad-drawings).

Plot v1 already picked the contractor side of this split: the building is a PDF/image **Underlay** in a Viewport, not a DWG. DWG import is out of scope for v1 (`docs/spec/plot-v1.md`). Visio’s CAD insert is the historical cousin of that Underlay, not something Plot should copy as native geometry.

### What a shop-drawing author actually uses

From Microsoft’s Visio docs plus how EDC works today (Visio + Excel + customer floor-plan PDF):

- Drop device symbols from a company stencil (masters).
- Number them and keep a schedule (Shape Data / Excel — Plot Schedule).
- Draw leaders, clouds, text, and later cables (Line / Connector / Text / Callout).
- Sit that work on top of someone else’s plan (CAD insert in Visio; PDF Underlay in Plot).
- Print a titled sheet at Arch D, not a 1:1 flowchart.

AutoCAD would be the right tool if EDC redrew the building. They do not.

## Steal for Plot

Authoring geometry **inside a Block**, and cheap sheet markup that is not a Device:

- **Mode tools, then Pointer / Esc.** Rectangle, Ellipse, Line, Arc, Freeform, Pencil. Do not invent a CAD command line.
- **Closed = fillable.** Rectangle and Ellipse close themselves. Line / Arc / Freeform close only when the last vertex hits the first.
- **Pencil as vertex editor** (`Ctrl+click` add, Delete remove, drag move). That is how you finish a custom camera outline.
- **Line vs Connector.** Line is Shape geometry. Connector is a 1-D shape that glues. v1 can ship Line for Block authoring and for dumb leaders. Connector is Cable later.
- **Text tool = Plot Text box.** Type-into-shape = Device label. Text Block offset is optional polish (Device name not sitting on the glyph).
- **Line weight / dash / arrows as format on geometry**, stored in paper units, **independent of Underlay scale**.
- **Drop = instance.** The Block stays in the Stencil. A one-off Device resize does not rewrite the Block (already locked; Visio’s master/instance is the reason).
- **First drop on a scaled Underlay scales the Block default** (Visio does this when the master matches the page scale).
- **Group = lasso on the sheet only.** `Ctrl+Shift+G` / `Ctrl+Shift+U` are the Visio keys. Add/remove from group without ungrouping. Do not nest deeply.
- **Do not ungroup a Block** to edit its Shapes.

## Already covered by Plot Blocks

These Visio ideas are already Plot product, under Plot words. Do not re-litigate them as draw-tool work.

- **Master / instance / stencil** → Block / Device / Stencil. Identity, default size, drop point. `docs/research/visio-import.md`, `CONTEXT.md`, `docs/spec/plot-v1.md`.
- **Device name on the plan** → type-into-shape text, v1 shows only the tag (`C-2-01`).
- **Shape Data / Excel link** → Schedule. Excel identity is the tag. Excel never places on the plan.
- **Associated callout** → Notes + Markers. List owns the number. Do not steal Insert → Callout.
- **CAD insert / paper-space viewport** → Underlay in a Viewport. PDF or image. Not DWG in v1.
- **Page drawing scale** → title-block Drawing Scale (real scale or `None`). Paper is Arch D; zoom is the paper.
- **Document Stencil** → the Project’s Blocks actually used.

## Later (Visio import is v2)

Do not block v1 on these. Do not store a Block as a flattened picture so they become impossible.

- **`.vssx` / `.vsdx` parse.** Masters, Geometry, Shape Data, connection points, `Connect` edges. See `docs/research/visio-import.md`.
- **Connection Point tool, glue, static vs dynamic, connectors as Cable.** Ports on the Block; edges on the Sheet.
- **AutoConnect, connector themes, Reverse Ends, line jumps, Off-page Reference.**
- **Snap & Glue dialog** (grid / guides / geometry / snap strength) as a full visual-aids product.
- **Visio layers** (multi-assign, lock, no-print, layer color).
- **Associated callouts and stencil callout shapes** as import fidelity, not as Plot Notes.
- **ShapeSheet formulas, GUARD, SmartShapes, themes as inheritance.**
- **DWG/DXF open-insert-convert**, model vs paper space, SKU version caps.
- **Data graphics and refreshable data links.**

v1 Block still needs: stable id, shape tree, geometry records, default size, drop point, optional connection-point list (even if unused), property bag, SVG preferred / picture fallback. That is enough for a draw-tool to write into, and for v2 import to land on.

## Sources

### Microsoft Support (authoring)

- https://support.microsoft.com/en-us/office/draw-a-shape-in-visio-259ed0da-4444-4bf3-9093-33a0a79629e8
- https://support.microsoft.com/en-us/visio/draw-lines-and-shapes-with-the-pencil-line-arc-or-freeform-tools
- https://support.microsoft.com/en-us/visio/draw-a-line
- https://support.microsoft.com/en-us/visio/video-draw-lines-and-custom-shapes
- https://support.microsoft.com/en-us/office/add-connectors-between-visio-shapes-eaa045c8-5ce9-4d4b-bd30-bb87dc8ac65a
- https://support.microsoft.com/en-us/visio/edit-connector-lines-arrows-or-points
- https://support.microsoft.com/en-us/visio/glue-or-unglue-connectors
- https://support.microsoft.com/en-us/visio/adjust-snap-strength-or-turn-snap-off
- https://support.microsoft.com/en-us/visio/format-a-shape-in-visio
- https://support.microsoft.com/en-us/visio/video-format-connectors
- https://support.microsoft.com/en-us/visio/add-edit-move-or-rotate-text-in-visio
- https://support.microsoft.com/en-us/visio/add-text-to-a-page
- https://support.microsoft.com/en-us/visio/annotate-a-diagram-by-using-callouts
- https://support.microsoft.com/en-us/visio/video-annotate-a-diagram
- https://support.microsoft.com/en-us/visio/create-a-shape
- https://support.microsoft.com/en-us/visio/create-save-and-share-custom-stencils
- https://support.microsoft.com/en-us/visio/edit-a-master-shape
- https://support.microsoft.com/en-us/office/edit-a-master-shape-8b74915c-6ae4-4051-89f2-c1972bd62c87
- https://support.microsoft.com/en-us/visio/group-or-ungroup-shapes-in-visio
- https://support.microsoft.com/en-us/accessibility/visio/keyboard-shortcuts-for-visio
- https://support.microsoft.com/en-us/visio/add-data-to-visio-shapes
- https://support.microsoft.com/en-us/visio/import-data-to-shapes-in-your-drawing
- https://support.microsoft.com/en-us/visio/change-the-drawing-scale-on-a-page-in-visio
- https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes
- https://support.microsoft.com/en-us/visio/add-a-layer
- https://support.microsoft.com/en-us/visio/open-insert-convert-and-save-dwg-and-dxf-autocad-drawings
- https://support.microsoft.com/en-us/visio/import-an-autocad-drawing
- https://support.microsoft.com/en-us/visio/prepare-for-an-autocad-import
- https://support.microsoft.com/en-us/office/import-or-insert-graphics-into-visio-drawings-f05e556d-a158-4e16-9bd8-5d45071c9b8c

### Microsoft Learn (ShapeSheet / VBA)

- https://learn.microsoft.com/en-us/office/vba/api/visio.shape.drawrectangle
- https://learn.microsoft.com/en-us/office/vba/api/visio.shape.drawoval
- https://learn.microsoft.com/en-us/visualstudio/vsto/how-to-programmatically-add-shapes-to-a-visio-document
- https://learn.microsoft.com/en-us/office/client-developer/visio/line-format-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/lineweight-cell-line-format-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/linepattern-cell-line-format-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/endarrow-cell-line-format-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/connection-points-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/connection-points-row-connection-points-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/typec-cell-connection-points-section
- https://learn.microsoft.com/en-us/office/client-developer/visio/cell-element-connection-rowvisio-xml
