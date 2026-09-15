# Plot

Shop drawing app for Eastern DataComm. You author contractor sheets. You import the architect or GC plan as background. You do not redraw the building.

## Language

**Plot**: this application. A job file is a **PLT** file with the `.plt` extension. It sits in the job folder in the Visio slot.

**Project**: one job. Holds many Sheets grouped into Sections.

**Section**: a lettered group of Sheets, copied from Schneider (A cover, B floor plans, C risers, and so on). v1 authors Section B and Schedules. Other letters exist as empty slots.

**Sheet**: one page with a company title block. It has a number in the printed set (the cover can be page 1, the first floor plan can be page 4) and a separate building floor. Devices inherit the building floor, not the page number.

**Sheet in Set**: the sheet's current place in the issued Drawing Set, written like `3 of 12`. It counts every Eastern DataComm-authored sheet in that set: covers, keys, legends, plans, typicals, details, and schedules. It does not count transmittals, manufacturer cut sheets, or other outside attachments. It is not a job number. `Drawing Number` (B01) stays the permanent sheet id.

**Underlay**: the architect or GC PDF, or a raster image (JPEG, PNG, and other common still formats), sitting behind our work on a sheet. A Google Earth screenshot is an Underlay.

**Block**: a named reusable drawing (single dome, PTZ, door contact). It has a drop point and a default size. It belongs to one Series. It may sit in a Category.

**Stencil**: a library of Blocks on the Template, including a Visio stencil file when we import one.

**Shape**: a drawn thing on the Sheet that is not a Device: line, polyline, polygon, rectangle, circle, arc, arrow, callout, pen stroke, freehand curve, cloud. No tag. Not on the Schedule.

**Figure**: the geometry inside a Block. Not a synonym for Block. Not a Shape.

**Callout**: a Shape. Leader plus text, in the Viewport. Not a numbered Note.

**Device**: a numbered drop of a Block. It can sit on a Sheet, or only on the Schedule until you place it.

**Category**: a named bucket on the Template (Cameras, Doors). Holds Blocks and as many Series as you make. Each Block in the Category is assigned one of those Series. A Category can be marked IP. That mark is not a product catalog.

**IP Device**: a Device whose Category (or solo Block) is marked IP. Cameras, intercoms, switches, WAPs, and access control panels are IP. Doors, contacts, motions, and push buttons are not. Only IP Devices get a row on the Patching Schedule.

**Series**: the name recipe for Devices in a Category (or on a solo Block). Pieces that stay put, pieces that follow the building floor, and the 01, 02, 03 index. Many Blocks can share one Series, so a dome and a PTZ can both be `C-1-01`, `C-1-02`.

**Tag grammar**: how a Series names a Device. Ordered pieces: typed text that never changes, and fields bound to the Project, the Sheet, the Device, or the series counter. Not a fixed list of company schemes. v1 default for EDC cameras is `C`, floor, sequence. v1 labels on the plan show only the Device name. Cable and Typical sit under that name later, the way Schneider does.

**Typical**: a standard install detail for a Device. Not authored in v1. Reserved on the Device.

**Cable**: the run pulled to a Device. Not shown on the plan in v1. Reserved on the Device.

**Schedule**: a table view of Devices. One row is one Device. Camera and door Schedules are filtered views. The Patching Schedule is one unified table of IP Devices only. Plot writes that table to Excel and prints it as Arch D Sheets in the same issued PDF as the floor plans. Excel is how you edit the rows after they exist. Paste and `.xlsx` update a Schedule by tag.

**Patch**: where a Device lands on the closet side: switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, and MAC. These are fields on the Device. They are not a drawn Cable and not a second object.

**Issue**: printing the Project to one PDF of our Sheets, either the whole set or a page range. Every page is Arch D. Floor plans and Patching Schedule Sheets share that size. The Patching Schedule also writes Excel.

**Key**: the device legend that says what each Block looks like. It is not on the floor-plan Sheet in version 1. Cover and Key become their own Sheets later.

**Unplaced Device**: a Device on the Schedule with no location in a Viewport. Excel can create these. Excel cannot place or move a Device on the plan.

**Template**: the recipe for a kind of Sheet: paper size, one title block, a Viewport, Categories, Blocks, and Series. A Device is what you drop on a job, not what the Template stores.

**Viewport**: the window inside the title-block frame. Double-click in to work Underlay, Devices, Shapes, Markers, and text boxes. Double-click outside to work the title block on the Sheet.

**Drawing Scale**: how many paper inches inside the Viewport stand for how many building feet. It belongs to the Viewport contents (Underlay, Devices, Shapes, Markers). It does not change paper size, the title block, or Sheet zoom.

**Layer**: a named set on the Project for show, hide, and lock. Each Device, Shape, Note, Marker, or Underlay sits on exactly one Layer. A Sheet can hide or lock a Layer without renaming it. It is not a Category. Category numbers Devices. Layer hides or locks them.

**Note**: a numbered instruction that lives in the Notes list on the Sheet. The list owns the number and the text. The Notes frame can move and resize on the Sheet so it can sit in empty paper (an L-shaped plan). Text wraps in that frame. Notes do not pan with the Underlay.

**Marker**: a triangle (plus optional puff cloud) in the Viewport that points at one Note. Changing a marker's number retargets that marker to a different Note. Changing a Note's number in the list updates every marker that points at it. The puff is not the Cloud tool.

**Cloud**: a revision-cloud Shape. Scalloped outline around an area. Not a Marker.

**Text box**: free text on the plan that is not a numbered Note.

**Group**: a saved bundle of things on the sheet. You make it after a selection. It is not the selection itself.

**Window**: a rectangular pick drawn left to right. Only things fully inside are selected.

**Crossing**: a rectangular pick drawn right to left. Anything inside or touched is selected.

**Lasso**: a freeform pick. Same inside-versus-touching rule as Window and Crossing. Temporary. Not a Group.

_Avoid_: drawing (too vague), annotation (that is Survey), pin (that is Walkthrough), takeoff (that is measuring), element (say Device), type (say Category), folder (say Category), figure for a line or circle (that is a Shape), legend (say Key).
