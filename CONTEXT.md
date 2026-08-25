# Plot

Shop drawing app for Eastern DataComm. You author contractor sheets. You import the architect or GC plan as background. You do not redraw the building.

## Language

**Plot**: this application.

**Project**: one job. Holds many Sheets grouped into Sections.

**Section**: a lettered group of Sheets, copied from Schneider (A cover, B floor plans, C risers, and so on). v1 authors Section B and Schedules. Other letters exist as empty slots.

**Sheet**: one page with a company title block. Devices inherit this Sheet’s building floor, not the printed page number.

**Duplicate Sheet**: ask building floor and bring-devices (default yes, remember). Copies are new Devices at the same spots, renamed from the new floor. Title block, Underlay, Notes, Markers, and Shapes on the copy become independent after the copy.

**Template**: the paper size and company chrome a Sheet is born from. Version 1 is Arch D landscape, 36 by 24 inches, and the Eastern DataComm title block.

**Viewport**: the drawing window inside the title-block frame. The Underlay, placed Devices, Shapes, and Markers sit here. Double-click enters it.

**Drawing Scale**: how many inches on our paper represent how many feet in the building. It is a transform on Viewport contents only — never on paper inches or the title-block strip. The title-block field shows the real scale, or `None` until two points on the Underlay are calibrated to a typed length.

**Page space**: inches on our paper. Title block, Notes, and paper live here.

**Placed-Underlay space**: the source file's own units, plus the placement that sits that file in the Viewport.

**Title block**: the company frame drawn as SVG on our paper, not on an architect PDF. Fields include Systems Description, Sheet in Set, Drawing Size, Drawing Number, Drawing Scale, project, site, address, drawing title, revisions, and company chrome.
_Avoid_: job number, project number, proposal number, quote number, contract number, APP column.

**Sheet in Set**: `n of m` among Eastern DataComm-authored Sheets (covers, keys, legends, plans, typicals, details, schedules). Not transmittals, cut sheets, or outside attachments.

**Issue**: printing the Project to one PDF of our Sheets, whole set or a page range. Every page is Arch D. Floor plans and Patching Schedule Sheets share that size. No mixed page sizes.
_Avoid_: export (that is not a second format), mixed page sizes, letter paper.

**PLT**: the self-contained Plot file (`.plt`). One job folder can hold more than one. It sits in the Visio slot in the job folder.

**Underlay**: the architect or GC PDF or image sitting behind our work on a sheet. It is background, not the page.

**Block**: a reusable named drawing you drop (camera, door, switch). It has a drop point, a default size, and a Figure.

**Stencil**: the library of Blocks in the left rail. Includes a Visio stencil file when we import one.

**Shape**: a drawn thing on the Sheet that is not a Device. No tag. Not on the Schedule. Lives in the Viewport with Underlay, Devices, and Markers. Pen stroke, freehand curve, Cloud, Callout, and text box are Shapes.
_Avoid_: annotation, Block geometry.

**Pen**: ink in the Viewport. A Shape. Partial erase carves it. Entire-object erase and Delete still remove it.

**Partial erase**: a swipe that carves Pen only. A swipe across a Line or a Device must not destroy it.

**Freehand**: Takeoff-style curve. Stream points, fit cubics. A vector Shape you can Trim. No hotkey.

**Cloud**: scalloped revision-cloud outline around an area. A Shape, not a Marker. Not a Puff.

**Text box**: free text in the Viewport. Not a numbered Note.

**Callout**: leader plus text in the Viewport. Not a numbered Note and not a Marker.

**Trim**: cut a vector Shape at intersections with other Shapes. Pick the part to throw away. Does not cut Devices, title block, Notes, or Underlay.

**Polygon**: a closed polyline. Not an AutoCAD POLYGON n-gon.

**Figure**: the drawing on a Block. Version 1 ships placeholder Figures. Isaiah draws the real symbols later.

**Device**: a numbered drop of a Block. It can sit on a Sheet, or only on the Schedule until placed (Unplaced). Plan and Schedule are the same object.

**Unplaced**: a Device that exists on the Schedule with no Viewport location.

**Category**: a named bucket (Cameras, Doors). It holds Blocks and Series. It can be marked IP. IP is a yes-or-no on the Category or a solo Block, not a product catalog.

**Series**: a name recipe. Pieces that stay put, pieces that follow building floor, and a 01/02/03 index. Many Blocks can share one Series.

**Tag**: the Device identity. The plan label in version 1 shows only the Device name.

**Cable**: reserved on the Device. Not drawn in version 1.

**Typical**: reserved on the Device. Not drawn in version 1.

**Schedule**: the table that stays in lockstep with Devices, including Excel paste.

**Camera Schedule**: the Schedule filtered to camera Devices. One row is one Device.

**Door Schedule**: the Schedule filtered to door Devices. One row is one Device.

**IP Device**: a Device whose Category (or solo Block) is flagged IP. Cameras, intercoms, switches, WAPs, and ACP are IP. Doors, contacts, motions, and push buttons are not.

**Patching Schedule**: the Project-wide Schedule of IP Devices. Columns are tag, description, location, switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, and MAC. The table sits in the Viewport of generated Arch D Patching Sheets. Excel next to the `.plt` updates Devices by tag and never places on the plan.
_Avoid_: passwords, licenses, BACnet, servers, Github as a column name (that is gateway).

**Patching Sheet**: a generated Arch D Sheet that holds one slice of the Patching Schedule. Twenty-one IP Devices fill one Sheet. A few leftover rows tighten onto the previous Sheet instead of a lonely last page.

**Notes**: one movable, resizable frame per Sheet. `Note:` plus a numbered list. No banner. Wrapping text. Sits in page space (paper), not Viewport space. The list owns the number.

**Marker**: triangle plus number, optional puff, in the Viewport. Points at a Note. One Note can own many Markers. Change the Note number and every Marker that points at it updates. Retarget one Marker and do not rename the list.

**Puff**: a Marker halo. Not the Cloud / revision-cloud draw tool.

**Layer**: named set on the Project for show, hide, and lock. Each Device, Shape, Note, Marker, or Underlay sits on exactly one Layer. A Sheet can hide or lock a Layer without renaming it. Not a Category. Category numbers Devices. Layer hides or locks them.

**Group**: a saved bundle after a pick. Not numbering. Groups are flat: a pick cannot sit inside another Group. Grouping items that already belong to a Group moves them into the new bundle.

**Resize**: drag is this Device. Right-click can resize that Block on this sheet, or everything on this sheet by ratio. Title block, notes, and Underlay do not follow.

_Avoid_: drawing (too vague), annotation (that is Survey), pin (that is Walkthrough), takeoff (that is measuring), key (not on a plan Sheet).
