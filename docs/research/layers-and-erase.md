# Layers and erase — steal notes for Plot

**Checked:** 2026-08-24  
**Primary sources only.** AutoCAD from help.autodesk.com (2026 Core Help unless noted). Visio from Microsoft Support and Microsoft Learn. Survey from [Kal-Voe/Survey](https://github.com/Kal-Voe/Survey) at `9a5260c` (2026-08-24). No blogs, forums, or third-party tutorials.

Plot words in this note: **Sheet**, **Viewport**, **Underlay**, **Device**, **Shape**, **Figure**, **Note**, **Marker**, **Category**, **Layer**. Layer is new: a user-created show / hide / lock set. It is not a Category. Category is how Devices are numbered (Cameras, Doors). Do not call Plot markup "annotation."

Isaiah already locked: Category stays numbering. Layer must not replace Category.

---

## How the three products word this

| Product | Their word | Plot analog |
|---|---|---|
| AutoCAD | Layer (one per object) | **Layer** — hide / lock. Not Category. |
| AutoCAD | Layout viewport + VP Freeze | Plot already has one **Viewport** per Sheet. Per-viewport freeze is later, if a Sheet ever has more than one Viewport. |
| Visio | Layer (a shape can sit on many, or none) | Same Plot **Layer**, but Visio’s multi-assign is not the v1 model. |
| Visio | Active layer | Current Layer when you drop a Device or draw a Shape. |
| Survey | Eraser tool (`partial` / `entire`) | Erase tool. Whole object vs carved freehand. |
| Survey | Delete / Backspace on a selection | Delete key. Removes the whole selected Device, Shape, Note, or Marker. |
| Survey | `data.midpoint` quadratic | Bend a line at its midpoint handle. Not a Layer fact. |

---

## Part A — AutoCAD layers

### What a layer is

Layers are the primary way AutoCAD organizes objects by function or purpose. They cut visual clutter and can speed display by hiding what you do not need right now. Autodesk’s house-plan example: foundation, floor plan, doors, fixtures, electrical. You make a useful set before you draw, then save it in a template.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm)

The LAYER command opens the Layer Properties Manager. Use layers to control visibility and to assign properties such as color and linetype.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-9123091A-2DCB-4DE8-983C-F7CA38FA67BE.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-9123091A-2DCB-4DE8-983C-F7CA38FA67BE.htm)

### On / off vs freeze vs lock

Three different knobs. Official Help treats them as separate columns.

| Setting | What Autodesk says | Shop-drawing read |
|---|---|---|
| **On / Off** | When on, the layer is visible and available for plotting. When off, it is invisible and not plotted, even if the Plot column is on. Switch this when you flip visibility often, so the drawing does not regenerate. | Hide cameras. Flip back. |
| **Freeze / Thaw** | Frozen layers are not displayed, plotted, or regenerated. Freeze what should stay invisible for a long time. Objects on a frozen layer are not considered during ZOOM EXTENTS. A frozen layer cannot be current. | Hide the GC plan for a long stretch of placing Devices. |
| **Lock / Unlock** | Objects on a locked layer cannot be modified. They stay visible, appear faded, and show a small lock icon on hover. Grips do not appear. Fade does not change the plot. Object snaps still work. | Lock the Underlay so you do not drag the architect plan. |

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-20F2558A-E1DE-414F-BED2-692066E8E9DA.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-20F2558A-E1DE-414F-BED2-692066E8E9DA.htm)

Plot v1 does not need both Off and Freeze. One **visible** flag is enough. Steal **lock** as a separate flag: still see it, cannot move it.

### Color, linetype, lineweight by layer

Every object has general properties including its layer, color, linetype, linetype scale, lineweight, transparency, and plot style. You can set those either **ByLayer** or as an explicit override on the object.

If an object’s color is BYLAYER, it shows the layer’s color. If the object’s color is Red, it stays red no matter what the layer says. Same pattern for linetype and lineweight. You can leave lineweight on ByLayer, or pick a value that overrides the layer.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-627B3F47-0184-45C7-8C46-631C84BAB82B.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-627B3F47-0184-45C7-8C46-631C84BAB82B.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-0621F211-3587-4932-BB3D-4D92ECB58042.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-0621F211-3587-4932-BB3D-4D92ECB58042.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-9123091A-2DCB-4DE8-983C-F7CA38FA67BE.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-9123091A-2DCB-4DE8-983C-F7CA38FA67BE.htm)

The Layer Properties Manager Color / Linetype / Lineweight columns set the layer defaults. The Properties palette or CHANGE / CHPROP can override one object.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0D1BC415-5CDC-449D-8019-885F654FB1B5.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0D1BC415-5CDC-449D-8019-885F654FB1B5.htm)

Plot already colors Devices from the Block / Category, not from a Layer. Do not steal ByLayer as the way cameras get their color. Layer in Plot is hide / lock.

### Can an object sit on more than one layer?

**No.** Official Help treats Layer as one property on the object, singular. “Every object has general properties including **its layer**.” The Properties palette has one Layer field. CHANGE’s Layer option “changes **the** layer of the selected objects.” LAYCUR / LAYMCH move an object from one layer to another. COPYTOLAYER makes a **copy** on a different layer; the original stays put. Autodesk never documents a second layer membership on one entity.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-627B3F47-0184-45C7-8C46-631C84BAB82B.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-627B3F47-0184-45C7-8C46-631C84BAB82B.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-D61B8F9F-A844-4194-95A7-AC998671CEDE.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-D61B8F9F-A844-4194-95A7-AC998671CEDE.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0D1BC415-5CDC-449D-8019-885F654FB1B5.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0D1BC415-5CDC-449D-8019-885F654FB1B5.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-DidYouKnow/files/GUID-80C398CF-A91D-4D65-BBB7-361F08910505.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-DidYouKnow/files/GUID-80C398CF-A91D-4D65-BBB7-361F08910505.htm)

A block *definition* can contain objects that live on different layers. That is still one layer property per nested object, not one object on two layers. Plot’s analog is a Block’s Figures, not a Device on two Layers.

Steal AutoCAD here. One Device, one Shape, one Note, one Marker, one Underlay → one Layer.

### Layer Properties Manager columns that matter for a shop drawing

From the official Layer Properties Manager page:

| Column | Shop-drawing use |
|---|---|
| **Name** | “Underlay”, “Notes”, “Cameras”. User-created. |
| **On** | Hide / show. |
| **Freeze** | Same job as On for Plot v1. Skip the extra knob. |
| **Lock** | Lock the Underlay or a finished camera pass. |
| **Color / Linetype / Lineweight** | CAD drafting standards. Plot does not need ByLayer ink in v1. |
| **Plot** | “Show on screen, leave off the issued PDF.” Nice later. Not day one. |
| **New VP Freeze / VP Freeze / VP Color…** | Per-layout-viewport overrides. Plot has one Viewport per Sheet. Later. |
| **Transparency / Plot Style / Description** | Skip. |
| **Status** | Current layer check mark. Useful. |

You cannot delete layer 0, Defpoints, the current layer, a layer used in a block definition, or a layer used by an xref.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm)

### VP Freeze vs global off / freeze

On a layout, AutoCAD can freeze a layer **only in the current layout viewport**. Other viewports still show it. The VP Freeze column appears only when you are on a layout. Double-click inside a layout viewport to make it current. If the layer is already frozen or off in the drawing, you cannot thaw it in that viewport.

New VP Freeze sets the default for **new** layout viewports and does not change existing ones. You can also create a layer already frozen in every existing and new viewport, then thaw it in the one window that should show it.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-LT-MAC/files/GUID-371933EB-F74A-4C90-A19E-CD974275F809.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-LT-MAC/files/GUID-371933EB-F74A-4C90-A19E-CD974275F809.htm)

Plot’s Viewport is the title-block window, not AutoCAD’s many paper-space viewports. Global hide / lock is the v1 steal. VP Freeze waits until a Sheet can hold more than one Viewport.

### Current layer when you draw

All new objects are drawn on the **current layer**. The green check mark in the Layer Properties Manager is that layer. Set Current writes `CLAYER`. A frozen layer cannot be current. An xref layer cannot be current.

Some object types can bypass current layer via system variables (DIMLAYER, TEXTLAYER, HPLAYER, CENTERLAYER, XREFLAYER). That is CAD specialization. Plot does not need it.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm)
- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm)

When no objects are selected, the Home tab Layers panel shows the current layer name.

- [https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-81585857-F1B1-44F4-B7D0-B707386CA721.htm](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-81585857-F1B1-44F4-B7D0-B707386CA721.htm)

**For Plot:** the current Layer receives the next Device drop, the next Shape, the next Marker, the next Note (if Notes live on a Layer), and a newly placed Underlay. Changing current Layer does not move things already on the Sheet.

---

## Part B — Visio layers

### Add a layer. Assign shapes. One shape on many layers?

A Visio layer is “a named category of shapes.” Microsoft’s office-layout example: walls / doors / windows on one layer, outlets on another, furniture on a third. Lock the others while you work electrical.

Home → Editing → Layers → **Layer Properties** → New. Type a name.

Home → Layers → **Assign to Layer**. Check the layers. Ctrl+click to assign more than one. A shape can be assigned to **multiple layers or to no layers**. Many stencil shapes already carry a layer; dropping them adds that layer to the page.

You can make one or more layers **Active**. A shape with no predefined assignment lands on every active layer. You cannot activate a locked layer.

- [https://support.microsoft.com/en-us/visio/add-a-layer](https://support.microsoft.com/en-us/visio/add-a-layer)
- [https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes](https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes)
- [https://support.microsoft.com/en-us/visio/video-manage-shapes-by-adding-layers](https://support.microsoft.com/en-us/visio/video-manage-shapes-by-adding-layers)

VBA confirms multi-assign: `Page.Layers` is a collection; `Layer.Add shape, 1` twice puts one rectangle on two layers; `Shape.LayerCount` reports 2.

- [https://learn.microsoft.com/en-us/office/vba/api/visio.page.layers](https://learn.microsoft.com/en-us/office/vba/api/visio.page.layers)
- [https://learn.microsoft.com/en-us/office/vba/api/visio.layer](https://learn.microsoft.com/en-us/office/vba/api/visio.layer)
- [https://learn.microsoft.com/en-us/office/vba/api/visio.layers](https://learn.microsoft.com/en-us/office/vba/api/visio.layers)

Microsoft’s video note: a shape is visible if **any** of the layers it belongs to are visible.

- [https://support.microsoft.com/en-us/visio/video-manage-shapes-by-adding-layers](https://support.microsoft.com/en-us/visio/video-manage-shapes-by-adding-layers)

That OR-visibility is why multi-assign is dangerous for Plot. Hide “Cameras” and a camera also on “Notes” would stay up. Do not steal multi-assign.

### Visible, print, lock, snap, glue, color

Layer Properties columns, from Microsoft Support:

| Property | Microsoft’s words |
|---|---|
| **Visible** | Show or hide a layer. |
| **Print** | Include or exclude a layer when the diagram is printed. |
| **Active** | Automatically assign new shapes to this layer. |
| **Lock** | Shapes on a locked layer cannot be selected, moved, or edited. Shapes cannot be added to a locked layer. |
| **Snap** | Turn snap to shapes on that layer on or off. |
| **Glue** | Turn glue to shapes on that layer on or off. |
| **Color** | Temporary override color (and a transparency slider) so you can see who is on the layer. Shapes on more than one layer keep their original color. Turn Color off to restore. Layer color prints. |

- [https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes](https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes)

Steal Visible and Lock. Print is later (same idea as AutoCAD’s Plot column). Snap / Glue belong to Plot’s later visual-aids work, not to Layer v1. Color-as-debug is optional later; do not recolor Devices from the Layer.

### What happens if you delete a layer

Three official answers, slightly different. Report them as written.

Microsoft Support *Use layers*: removing a layer “also deletes all shapes that are assigned to that layer from the diagram.” To keep the shapes, Assign to Layer them off that layer first, then remove the layer.

- [https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes](https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes)

Microsoft Support *Add a layer*: if the layer has shapes, reassign them, then Layer Properties → select → Remove. Tip: check **Remove unreferenced layers** to drop unused ones.

- [https://support.microsoft.com/en-us/visio/add-a-layer](https://support.microsoft.com/en-us/visio/add-a-layer)

The video: reassign first, then Remove, then Yes.

- [https://support.microsoft.com/en-us/visio/video-manage-shapes-by-adding-layers](https://support.microsoft.com/en-us/visio/video-manage-shapes-by-adding-layers)

VBA `Layer.Delete(fDeleteShapes)`: if `fDeleteShapes` is true, **only shapes assigned solely to that layer** are deleted. Otherwise the shapes stay and lose that assignment.

- [https://learn.microsoft.com/en-us/office/vba/api/visio.layer.delete](https://learn.microsoft.com/en-us/office/vba/api/visio.layer.delete)

`Layer.Remove` takes a shape off a layer and does **not** delete the shape.

- [https://learn.microsoft.com/en-us/office/vba/api/visio.layer.remove](https://learn.microsoft.com/en-us/office/vba/api/visio.layer.remove)

**For Plot:** deleting a Layer must not delete the Devices. Reassign them (to a default Layer, or to “no Layer” if we allow that). Confirm before wipe. Visio’s “Remove also deletes the shapes” is the trap, not the steal.

### Per-page vs document-wide

**Per page.** “Each page in a drawing can have its own set of layers.” A new layer is added only to the current page. A new page does not inherit layers from the previous page. Copy a shape with a layer assignment onto another page and that layer is added there; a same-name layer on the destination absorbs the shape.

- [https://support.microsoft.com/en-us/visio/add-a-layer](https://support.microsoft.com/en-us/visio/add-a-layer)

VBA: `Layers` lives on a **Page** or a **Master**, not on the document.

- [https://learn.microsoft.com/en-us/office/vba/api/visio.layers](https://learn.microsoft.com/en-us/office/vba/api/visio.layers)
- [https://learn.microsoft.com/en-us/office/vba/api/visio.page.layers](https://learn.microsoft.com/en-us/office/vba/api/visio.page.layers)

**For Plot:** Layers belong on the **Template** (and therefore every Sheet of that kind), not per Sheet as a private list. Isaiah’s “Underlay / Notes / Cameras” is a job-wide recipe. A Sheet can still hide a Layer locally later; the names live on the Template. Do not make the author rebuild Cameras on every floor.

---

## Part C — Survey erase

Survey’s product is markup on a PDF. Plot authors a contractor Sheet. Steal the three *gestures*. Do not steal Survey’s word “annotation,” the PDF as the page, or the collab confirm modal.

Live path at `9a5260c`: press **E** for Eraser (`KeyboardShortcutsOverlay.jsx:68`). `PDFViewer.jsx` mounts `FabricEraserCanvas` while the eraser is active (diag comment: “eraser-active → FabricEraserCanvas mounts”). `eraserMode` is `'partial' | 'entire'`, persisted as `localStorage.eraserMode`. Toolbar tooltips: “Partial erase” vs “Full stroke erase.” Legacy `PageAnnotationLayer.jsx` still has a Fabric eraser (`eraserMode` default `'partial'`, `PageAnnotationLayer.jsx:2768`) for the non-pdf.js renderer. The successor for the live viewer is `FabricEraserCanvas.jsx`.

### Delete key vs Erase tool vs partial / stroke eraser

Three different actions.

**1. Delete / Backspace — whole selected object.**

`SVGAnnotationLayer.jsx:788-899` attaches a window `keydown`. Only `Delete` or `Backspace`. If focus is in an input, textarea, contentEditable, or Fabric’s hidden textarea, it returns. Otherwise `preventDefault`, then:

- selected Shapes / Devices-analog objects → `deleteSelected()` (`useSVGInteraction.js:4325-4393`), which splices whole objects out of `annotations.objects`
- selected callouts → `onDeleteSelectedCallouts`
- both at once → one batch undo checkpoint

A second listener (`SVGAnnotationLayer.jsx:2517-2533`) does the same keys for a selected survey marker.

Viewers never reach these handlers: `body[data-readonly]` plus a capture-phase swallow (`useSVGInteraction.js:50-51`).

This is **not** a stroke. Nothing is carved. The whole object leaves.

**2. Erase tool, entire / full mode — swipe deletes whole objects.**

`FabricEraserCanvas.jsx:270` defaults `eraserMode = 'partial'`. Commit reads `'entire'` / `'full'` vs `'partial'` (`FabricEraserCanvas.jsx:1829-1847`) and calls `erasePageAnnotations` in `pageSpaceEraser.js`.

`getEraserOperation` (`eraserPolicy.js:64-67`): if the requested mode is not `'partial'`, the operation is `'entire'`. A swipe that **touches** an object removes it whole.

Non-path objects (line, rect, text, and everything that is not a Fabric `path`) always whole-delete when the stroke hits them (`pageSpaceEraser.js:1140-1147`).

**3. Erase tool, partial / stroke eraser — carve freehand ink only.**

`eraserPolicy.js:34-67`: “Only true free-hand ink may be changed geometrically by the partial eraser. Everything else remains an atomic annotation and is deleted as a whole.” Eligible: `type === 'path'` whose tool is `pen` or `highlighter`, or PDF `/Ink`, or legacy PencilBrush ink / `paperInkGeometry === 'v1'`. Lines, arrows, rects, callouts, counters, imported non-ink paths: **entire**, even in partial mode.

`paperInkEraser.js:1-19`: the eraser is a swept circle (capsule per pointer segment). It removes the parts of the stroke **centerline** the capsule covers. Survivors stay ordinary stroked path pieces, possibly several subpaths in **one** object. Curves stay quadratics (De Casteljau split). Not a pixel eraser. Not a raster wipe.

Live preview: partial-eligible ink gets a carve mask; everything else **ghosts** as a whole-delete (`FabricEraserCanvas.jsx:1588-1639`).

The eraser **does not** go through the Delete-key confirm path. Cross-author ink is skipped under `canModify`; a contributor who wants someone else’s stroke gone must select it and press Delete (`FabricEraserCanvas.jsx:1509-1518`). Plot has no collaborators in v1. Steal the geometry, not the permission split.

### What each removes

| Gesture | Removes | Leaves |
|---|---|---|
| **Delete / Backspace** | The whole selected object (and selected callouts / survey markers on their own path) | Everything not selected |
| **Erase, entire** | Every touched object, whole | Untouched objects |
| **Erase, partial, on pen / highlighter / PDF ink** | Path segments under the swept disk. One object may split into multiple surviving subpaths | The rest of that stroke |
| **Erase, partial, on a line / rect / Device-like / callout** | The whole object (policy forces `entire`) | Neighbors |

`pageSpaceEraser.js:1149-1152` adds one PDF-import wrinkle: full erase of a PDF appearance group is atomic (touch one companion, all authorized companions go). Partial erase only clips companions the disk actually crosses. Plot has no PDF appearance composites on Devices. Ignore.

### How Survey bends a line at a midpoint

Confirmed. The gesture is **select a line or arrow, grab the third (smaller) handle on the chord, drag off the line**. It is not a dedicated Bend tool and not an eraser.

1. **Handle.** A selected line/arrow paints a third handle at the geometric midpoint if straight, or at `data.midpoint` if already bent. `handleId === 'midpoint'`. Smaller than the endpoints (`r=5` vs `r=7`). `SVGAnnotationLayer.jsx:5382-5450`, `lineDragMath.js:86-101`.

2. **Pointer down.** `useSVGInteraction.js:3974-4010` stores `mode: 'midpoint'`, the two endpoints, and `originalMidpoint` (`data.midpoint` or `getMidpoint(start, end)`).

3. **Drag.** `deriveMidpointFromPointer` translates that point by the pointer delta (`lineDragMath.js:23-27`). Endpoints stay put. If the handle comes within **10 page px** of the chord, the live midpoint clears (snap to straight). `useSVGInteraction.js:2014-2107`, `lineGeometry.js:57-60`.

4. **Release.** If still off the chord, write `data.midpoint: {x, y}`. If snapped, delete `data.midpoint`. One undo entry, action `'midpoint-move'`. `useSVGInteraction.js:3010-3028`.

5. **Paint.** No `data.midpoint` (or within 1 px of the chord) → SVG `<line>`. Otherwise a quadratic: `M start Q control end`, where the control point is solved so the curve **passes through** the midpoint at t=0.5: `C = 2*midpoint - 0.5*start - 0.5*end`. `lineGeometry.js:62-84`, `svgAnnotationRenderers.jsx:526-529`.

That is a Shape edit for Plot’s Line / Arrow, not a Layer fact. It lives here because Isaiah asked to confirm the gesture in this note.

---

## Steal for Plot

- **User-created Layers** with a name, **visible**, and **lock**. Seed the Template with Underlay, Notes, Cameras. The author can add more (Doors, riser markup, leftover GC text).
- **One membership.** A Device, Shape, Note, Marker, or Underlay sits on one Layer. AutoCAD’s model.
- **Current Layer.** New drops and new draws land there. Changing current Layer does not move existing work.
- **Lock means visible but untouchable.** Steal AutoCAD’s fade-or-not as a later polish; v1 can skip the fade.
- **Hide Cameras / hide Notes / lock the Underlay** as the day-one jobs. That is why Layer exists.
- **Category stays numbering.** Cameras the Category still issues `C-1-01`. Cameras the Layer hides those Devices. A door Device can live on a “Doors” Layer and still number from the Doors Category. They can share a name; they are not the same object.
- **Delete / Backspace** removes the whole selection (Device, Shape, Marker; Note from the list is already its own delete). Focus guard so typing in a text box does not wipe the Sheet.
- **Erase tool with two modes**, Survey’s split: **entire** (swipe deletes whole objects) and **partial** (carve freehand Shapes only; a swipe across a Device or a straight Shape still deletes the whole thing).
- **Line midpoint handle** if Plot’s Line / Arrow ships in the same phase: third handle, drag off the chord, quadratic through `data.midpoint`, snap back to straight inside 10 px.

## Do not steal

- **Visio multi-assign** and “visible if any layer is visible.” Hiding Cameras must hide cameras.
- **Visio “Remove layer deletes the shapes.”** Deleting a Layer reassigns. It does not delete Devices.
- **Visio per-page layer lists.** Layers live on the Template / Project, not a private list per Sheet.
- **Visio Snap / Glue / Color columns** as Layer features.
- **AutoCAD Freeze as a second hide**, layer filters, layer states, ByLayer color / linetype / lineweight, Plot column, xref layers, layer 0 / Defpoints rules.
- **AutoCAD VP Freeze** until a Sheet has more than one Viewport.
- **Survey’s word “annotation.”** The PDF as the page. Yjs, author-id gates, collaborator confirm modal, `canModify` vs `canDelete` split.
- **Survey pixel / bitmap erase.** Partial erase is vector path surgery on freehand, not a raster wipe of the Underlay.
- **Partial-erasing a Device, a Block Figure, a Note, or a Marker.** Those are atomic. Entire erase or Delete key.
- **Layer as a substitute for Category, Series, or Schedule.** Hiding cameras is not renumbering cameras.

## Recommended v1 cut vs later

Isaiah wants user-created Layers (Underlay on one, Notes on one, Cameras on one, hide / lock) and Survey’s full erase + partial erase + Delete key. That is the v1 cut. Everything else waits.

### v1

| Feature | Why now |
|---|---|
| User-created Layers on the Template | Isaiah’s list. Author can add “Doors” or “GC leftover.” |
| Seed Underlay, Notes, Cameras | Matches how he talks about the Sheet. |
| Visible + Lock per Layer | The two jobs. |
| One Layer per object | AutoCAD. Predictable hide. |
| Current Layer for new work | You should not have to reassign every camera after drop. |
| Layer ≠ Category | Locked. Numbering stays on Category / Series. |
| Delete / Backspace on the selection | Whole object. Survey `SVGAnnotationLayer.jsx:788-899`. |
| Erase tool, entire mode | Swipe-delete. Survey `eraserMode === 'entire'`. |
| Erase tool, partial mode | Carve freehand Shapes only. Survey `eraserPolicy.js` + `paperInkEraser.js`. |
| Focus guard on Delete | Do not delete while typing a Text box or Note. |

Default assignment, if we do not ask again: new Underlay → Underlay Layer; new Note / Marker → Notes Layer; a Device inherits a default Layer from its Category if the author set one, else the current Layer. A Shape uses the current Layer.

### Later

| Feature | Why wait |
|---|---|
| Off vs Freeze | One hide flag is enough. |
| ByLayer color / linetype / lineweight | Devices already get color from the Block. |
| Plot / Print column | “Show on screen, omit from the issued set.” Real, not day one. |
| VP Freeze | One Viewport per Sheet today. |
| Visio multi-assign, layer color, snap, glue | Wrong hide semantics; glue is Cable later. |
| Per-Sheet layer overrides of a Template list | Only if a floor must hide Cameras while the next floor shows them without changing the Template. |
| Layer filters / states / xref | CAD scale. Not a contractor Sheet. |
| Partial erase of imported Underlay ink | That would edit the architect PDF. The Underlay is background. Lock it. |
| Survey collab erase permissions | No collaborators in v1. |
| Midpoint bend | Ship with Line / Arrow, not with Layer. Already specified above if that tool lands in the same wave. |

---

## Sources

### AutoCAD (help.autodesk.com)

- [About Layers](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-6B3E3B5D-3AE2-4162-A5FE-CFE42AB0743B.htm)
- [LAYER (Command)](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-9123091A-2DCB-4DE8-983C-F7CA38FA67BE.htm)
- [Layer Properties Manager](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm)
- [To Lock or Unlock a Layer](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-20F2558A-E1DE-414F-BED2-692066E8E9DA.htm)
- [About Object Properties](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-627B3F47-0184-45C7-8C46-631C84BAB82B.htm)
- [About Object Properties Tools](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-81585857-F1B1-44F4-B7D0-B707386CA721.htm)
- [Properties (Getting Started)](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-GettingStarted/files/GUID-0621F211-3587-4932-BB3D-4D92ECB58042.htm)
- [To Change the Layer of Selected Objects](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-D61B8F9F-A844-4194-95A7-AC998671CEDE.htm)
- [CHANGE (Command)](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-Core/files/GUID-0D1BC415-5CDC-449D-8019-885F654FB1B5.htm)
- [About Freezing Specified Layers in Layout Viewports](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-LT-MAC/files/GUID-371933EB-F74A-4C90-A19E-CD974275F809.htm)
- [Layers Tips and Tricks](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-DidYouKnow/files/GUID-80C398CF-A91D-4D65-BBB7-361F08910505.htm)

### Visio (Microsoft Support / Learn)

- [Add a layer](https://support.microsoft.com/en-us/visio/add-a-layer)
- [Use layers to set properties for multiple shapes](https://support.microsoft.com/en-us/visio/use-layers-to-set-properties-for-multiple-shapes)
- [Video: Manage shapes by adding layers](https://support.microsoft.com/en-us/visio/video-manage-shapes-by-adding-layers)
- [Layer object](https://learn.microsoft.com/en-us/office/vba/api/visio.layer)
- [Layers object](https://learn.microsoft.com/en-us/office/vba/api/visio.layers)
- [Page.Layers](https://learn.microsoft.com/en-us/office/vba/api/visio.page.layers)
- [Layer.Delete](https://learn.microsoft.com/en-us/office/vba/api/visio.layer.delete)
- [Layer.Remove](https://learn.microsoft.com/en-us/office/vba/api/visio.layer.remove)

### Survey (Kal-Voe/Survey @ `9a5260c`)

- `src/components/FabricEraserCanvas.jsx` (live eraser surface; `eraserMode` at 270; commit at 1821-1847; Delete-vs-eraser comment at 1509-1518; ghost vs carve at 1588-1639)
- `src/utils/eraserPolicy.js:34-67` (partial only for pen / highlighter / PDF ink)
- `src/utils/pageSpaceEraser.js:1055-1203` (apply gesture; non-path whole-delete at 1140-1147)
- `src/utils/paperInkEraser.js:1-19` (swept-capsule centerline carve)
- `src/utils/eraserHitTest.js:1-7` (stroke hit-test)
- `src/components/SVGAnnotationLayer.jsx:788-899` (Delete / Backspace), `2517-2533` (marker), `5382-5450` (midpoint handle)
- `src/hooks/useSVGInteraction.js:3974-4010` (midpoint pointer-down), `2014-2107` (drag), `3010-3028` (commit), `4325-4393` (`deleteSelected`)
- `src/utils/lineGeometry.js:57-84` (10 px snap; quadratic through midpoint)
- `src/utils/lineDragMath.js:23-101` (delta, apply/clear, handle position)
- `src/utils/svgAnnotationRenderers.jsx:526-529` (straight `<line>` vs `Q` path)
- `src/components/KeyboardShortcutsOverlay.jsx:68` (E = Eraser)
- `src/PDFViewer.jsx` (mounts `FabricEraserCanvas`; `eraserMode` `'partial' | 'entire'`)
- `src/PageAnnotationLayer.jsx:2768` (legacy Fabric eraser; same two modes)

Companion in this repo: `CONTEXT.md` (Layer vs Category), `docs/research/survey-zoom-select-callout.md`, `docs/research/visio-draw-tools.md`.
