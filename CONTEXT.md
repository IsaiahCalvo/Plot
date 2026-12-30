# Plot

Shop drawing app for Eastern DataComm. You author contractor sheets. You import the architect or GC plan as background. You do not redraw the building.

## Language

## Suite words on screen (KAL-592, 2026-11-15)

Plot's screen, Schedules, exports and printed set use the Kal Voe suite words. The code, the saved `.plt` and the agent command line keep the old names below until the rename audit (KAL-574), so the entries further down still use them. Read each old entry under its new screen word.

**Page**: what the screen calls a Sheet. "Add Page", "Duplicate Page", "Page in Set", "Patching Page".
_Avoid_: Sheet (on screen).

**Layout**: what the screen calls a Sheet's Template, the paper size and title block a Page is born from.
_Avoid_: Template (for the paper and title block).

**Blocks**: what the screen calls the panel of the Stencil, the job's Categories and Blocks. The left rail's button is "Blocks and Typicals": the panel's tabs are Blocks, Libraries and Typicals.
_Avoid_: Stencil, and Template for the panel.

**Job template**: a whole job saved to start new ones from (Rayon's Templates tab). It keeps the Pages, title block, Template, Layers, Typicals and settings, and leaves out Devices, Pathways, floor plans and the site's details. Saved from the file menu, picked in New Project; kept as PLTs in the "Plot Job Templates" folder in the jobs root (code: `src/document/job-template.ts`).
_Avoid_: Template (alone), Project template.

**Block**: on screen, anything dropped on a Page, the AutoCAD way: what the code calls a Device, and the library entry it is dropped from. A Block with a Category gets a Tag; furniture with no Category does not.
_Avoid_: Device (on screen).

**Annotation**: what the screen calls a Shape: line, arrow, Cloud, Callout, text box and the rest.
_Avoid_: Shape.

**Location**: what the screen calls a Zone, a named room found inside Walls. "Location divider" for a Zone divider. Paging zones, intrusion zones and other system zones keep "zone".
_Avoid_: Zone (for a room).

**Keynote**: what the screen calls a Marker and the numbered Note it points at; the Notes frame is "Keynotes". General Notes stay General Notes.
_Avoid_: Marker, Note (for these).

**Floor**: what the screen calls a building floor.
_Avoid_: building floor.

**Wing**, **suite id**, **library entry**: suite fields Plot keeps on open and save (KAL-589): `Sheet.wing`, `Device.wing`, `Device.suiteId`, `Category.libraryEntryId`, `Block.libraryEntryId`. Plot does not set them yet; another suite app may.

**Plot**: this application. A job file is a PLT.

**PLT**: the self-contained Plot file (`.plt`). It sits in the job folder in the Visio slot. One job folder can hold more than one.

**Project**: one job. Holds many Pages grouped into Sections.
  On screen, as in Survey and Walkthru, the file is a **Document** and a Project is the folder that holds Documents: New / Import, New Document, Open a Document, Open another Document (Isaiah, 2026-12-07: "New Project" read as making a folder but made a file).

**Shared in**: the Survey Project a Plot Project is put in, once you sign in with a Survey account (KAL-580). Everyone in that Survey Project sees the job in their Plot; their Survey role (viewer, editor, owner) says what they may change. The link is kept in the `.plt`, so a job made offline is sent once when Plot is back online. The job file itself stays on the computer that made it until KAL-581.

**Section**: a lettered group of Sheets, copied from Schneider (A cover, B floor plans, C risers, and so on). v1 authors Section B and Schedules. Other letters exist as empty slots.

**Page** (code: Sheet): one page with a company title block. It has a number in the printed set (the cover can be page 1, the first floor plan can be page 4) and a separate building floor. Devices inherit this Sheet's building floor, not the printed page number.

**Duplicate Page**: ask building floor and bring-devices (default yes, remember). Copies are new Devices at the same spots, renamed from the new floor. Title block, Underlay, Notes, Markers, and Shapes on the copy become independent after the copy.

**Sheet in Set**: the Sheet's current place in the issued set, written like `3 of 12`. It counts every Eastern DataComm-authored Sheet in that set: covers, keys, legends, plans, typicals, details, and schedules. It does not count transmittals, manufacturer cut sheets, or other outside attachments. It is not a job number. `Drawing Number` (B01) stays the permanent sheet id.

**Layout** (code: SheetTemplate): the recipe for a kind of Page: paper size, one title block, a Viewport, Categories, Blocks, and Series. It is the paper size and company chrome a Sheet is born from. Version 1 is Arch D landscape, 36 by 24 inches, and the Eastern DataComm title block. A Device is what you drop on a job, not what the Template stores.

**Title block**: the company frame drawn as SVG on our paper, not on an architect PDF. Fields include Systems Description, Sheet in Set, Drawing Size, Drawing Number, Drawing Scale, project, site, address, drawing title, revisions, and company chrome. EDC's own **Job Number** is optional: typed once on the cover's panel, it prints as one line under the address on every title block and on the cover; left empty, neither shows a label or a blank line (decision 7, ruled again 2026-10-02).
_Avoid_: project number, proposal number, quote number, contract number, APP column.

**Page space**: inches on our paper. Title block, Notes, and paper live here.

**Viewport**: the drawing window inside the title-block frame. The Underlay, placed Devices, Shapes, Markers, and text boxes sit here. Double-click in to work them. Double-click outside to work the title block on the Sheet. What sits on the plan belongs inside it: a Device, Shape or Marker is always held whole inside the frame, never cut by it.

**Floor area** (code: FloorArea, `Sheet.floorAreas`): a box on a plan Sheet's Viewport that shows another floor, or another Building, than the Sheet's, for a source page with several floor plans on it (EDC keeps one Sheet per page). A Device in it takes its floor and Building; outside every area a Device takes the Sheet's. A Sheet with no areas is one floor. On the desk: Draw a floor area (command line, or Floors on this Page in the right rail), and in Viewport mode drag its tag or edge to move it and its grabbers to resize it. A run that ends in an area reads its floor for UP or DOWN TO MDF, and a Sheet with an area of a floor is on that floor's key plan.

**Move plan**: slide the Viewport's contents inside the frame. Every unlocked Layer moves together, the Underlay and the work on it. A locked Layer stays: Lock plan (the Underlay's Layer lock) keeps the PDF still while the work moves, and locking the work lines a replaced plan up under it.

**Location** (code: Zone): a named room on the plan, found by one click inside Walls or Zone dividers. Its name is the Location a Device inside it shows on the Schedules.

**Location divider**: a thin line that bounds Zones the way a Wall's face does, for open areas with no wall between two named spaces. Drawn across a Zone it splits it. It does not print.

**Placed-Underlay space**: the source file's own units, plus the placement that sits that file in the Viewport.

**Drawing Scale**: how many inches on our paper inside the Viewport stand for how many feet in the building. It is a transform on Viewport contents only (Underlay, Devices, Shapes, Markers) — never on paper inches, paper size, the title-block strip, or Sheet zoom. The title-block field shows the real scale (a standard architectural scale whenever the plan allows), `NTS` for a plan with no scale, and stays blank on a Schedule Sheet. Device symbols and tags are annotation: they keep one paper size on every Sheet whatever the Drawing Scale.

**Underlay**: the architect or GC PDF, or a raster image (JPEG, PNG, and other common still formats), sitting behind our work on a Sheet. A Google Earth screenshot is an Underlay. It is background, not the page.

**Block**: a reusable named drawing you drop (single dome, PTZ, door contact, switch). It has a drop point, a default size, and a Figure. It belongs to one Series. It may sit in a Category.

**Figure**: the drawing on a Block — the geometry inside it. Not a synonym for Block. Not a Shape. Version 1 ships placeholder Figures. Isaiah draws the real symbols later.

**Template** (code: Stencil): the job's Categories, Blocks and Series, shown in the Blocks panel from the left rail. Includes a Visio stencil file when we import one.

**Category**: a named bucket on the Template (Cameras, Doors). It holds Blocks and as many Series as you make; each Block in the Category is assigned one of those Series. It can be marked IP. IP is a yes-or-no on the Category or a solo Block, not a product catalog.

**Series**: a name recipe for Devices in a Category (or on a solo Block). Pieces that stay put, pieces that follow building floor, and a 01/02/03 index. Many Blocks can share one Series, so a dome and a PTZ can both be `C-1-01`, `C-1-02`.

**Tag**: the Device identity. The plan label in version 1 shows only the Device name.

**Tag grammar**: how a Series names a Device. Ordered pieces: typed text that never changes, and fields bound to the Project, the Sheet, the Device, or the series counter. Not a fixed list of company schemes. v1 default for EDC cameras is `C`, floor, sequence. Cable and Typical sit under the Device name later, the way Schneider does.

**Block, placed** (code: Device): a numbered drop of a Block. On screen it is just a Block. It can sit on a Sheet, or only on the Schedule until placed. Plan and Schedule are the same object.

**Unplaced Block**: a Device that exists on the Schedule with no location in a Viewport. Excel can create these. Excel cannot place or move a Device on the plan.

**Resize**: drag is this Device. Right-click can resize that Block on this Sheet, or everything on this Sheet by ratio. Title block, Notes, and Underlay do not follow.

**Shape**: a drawn thing on the Sheet that is not a Device: line, polyline, polygon, rectangle, circle, arc, arrow, Callout, pen stroke, freehand curve, Cloud, text box. No tag. Not on the Schedule. Lives in the Viewport with Underlay, Devices, and Markers.
_Avoid_: Block geometry. (On screen this is an Annotation; see Suite words above.)

**Pen**: ink in the Viewport. A Shape. Partial erase carves it. Entire-object erase and Delete still remove it.

**Partial erase**: a swipe that carves Pen only. A swipe across a Line or a Device must not destroy it.

**Freehand**: Takeoff-style curve. Stream points, fit cubics. A vector Shape you can Trim. No hotkey.

**Polygon**: a closed polyline. Not an AutoCAD POLYGON n-gon.

**Trim**: cut a vector Shape at intersections with other Shapes. Pick the part to throw away. Does not cut Devices, title block, Notes, or Underlay.

**Cloud**: scalloped revision-cloud outline around an area. A Shape, not a Marker. Not a Puff.

**Callout**: a Shape. Leader plus text, in the Viewport. Not a numbered Note and not a Marker. One Callout can have several arrows, one note pointing at every thing it covers ("TYP. OF 3"): right-click it for Add arrow and Remove arrow.

**Text box**: free text in the Viewport. Not a numbered Note.

**Notes**: one movable, resizable frame per Sheet. `Note:` plus a numbered list. No banner. Wrapping text. Sits in page space (paper), not Viewport space, so it can sit in empty paper on an L-shaped plan. It does not pan with the Underlay. The list owns the number.

**Note**: one numbered instruction in that list. The list owns its number and its text.

**Keynote** (code: Marker): triangle plus number, optional puff, in the Viewport. Points at a Note. One Note can own many Markers. Change the Note number in the list and every Marker that points at it updates. Retarget one Marker — change that Marker's number — and do not rename the list.

**Puff**: a Marker halo. Not the Cloud / revision-cloud draw tool.

**Window**: a rectangular pick drawn left to right. Only things fully inside are selected.

**Crossing**: a rectangular pick drawn right to left. Anything inside or touched is selected.

**Lasso**: a freeform pick. Same inside-versus-touching rule as Window and Crossing. Temporary. Not a Group.

**Group**: a saved bundle after a pick. It is not the selection itself. Not numbering. Groups are flat: a pick cannot sit inside another Group. Grouping items that already belong to a Group moves them into the new bundle.

**Layer**: named set on the Project for show, hide, and lock. Each Device, Shape, Note, Marker, or Underlay sits on exactly one Layer. A Sheet can hide or lock a Layer without renaming it. Not a Category. Category numbers Devices. Layer hides or locks them.

**IP Block**: a Device whose Category (or solo Block) is flagged IP. Cameras, intercoms, switches, WAPs, and access control panels are IP. Doors, contacts, motions, and push buttons are not. Only IP Devices get a row on the Patching Schedule.

**Patch**: where a Device lands on the closet side: switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, and MAC. Switch, switch port and patch-panel port show where the Device's data Cable lands; typing them moves the Cable. VLAN, IP, mask, gateway and MAC are fields on the Device.

**Schedule**: a table view of Devices that stays in lockstep with them. One row is one Device. Camera and door Schedules are filtered views. Excel is how you edit the rows after they exist; paste and `.xlsx` update a Schedule by tag.

**Custom table**: a table you make yourself for a list Plot does not model (owner-furnished equipment, a door hardware set, a training schedule). It lives on its own Sheet, opens in the same grid as the Schedules, goes to and from Excel by row number, and prints in the schedule style, running on to more Sheets when long. The Schedules pane calls it "Your table" so nobody takes it for a live view of the Devices.

**Camera Schedule**: the Schedule filtered to camera Devices. One row is one Device.

**Door Schedule**: the Schedule filtered to door Devices. One row is one Device.

**Patching Schedule**: the Project-wide Schedule of IP Devices, one unified table. Columns are tag, description, location, switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, and MAC. The table sits in the Viewport of generated Arch D Patching Sheets and prints in the same issued PDF as the floor plans. Excel next to the `.plt` updates Devices by tag and never places on the plan.
_Avoid_: passwords, licenses, BACnet, servers, Github as a column name (that is gateway).

**Patching Sheet**: a generated Arch D Sheet that holds one slice of the Patching Schedule. Twenty-one IP Devices fill one Sheet. A few leftover rows tighten onto the previous Sheet instead of a lonely last page.

**Cable**: the run pulled to a Device. One per cable in the Device's cable list (`L,D1` is two). It has two ends: the Device, and where it lands (a switch or patch panel port, or a panel). Its tag comes from the Typical's label rule. See `docs/spec/v2/model-linking.md`.

**Closet**: a room that holds equipment (MDF, IDF-2): name, floor, room. Each Device has a home closet: its own choice, else its floor's rule, else the nearest closet on or below its floor.

**Equipment**: a switch, patch panel, panel or power supply in a Closet. A panel drawn on the plan is the same Device.

**Patch cord**: the short cord from a patch panel port to a switch port.

**Links**: the pane that lists every broken link in the job: an id that points at nothing, a cable not landed, two cables on one port.

**Typical**: a standard install detail for a Device. Reserved on the Device. Not authored in version 1.

**Key**: the device legend that says what each Block looks like. It is not on the floor-plan Sheet in version 1. Cover and Key become their own Sheets later.

**Issue**: printing the Project to one PDF of our Sheets, whole set or a page range. Every page is Arch D. Floor plans and Patching Schedule Sheets share that size. No mixed page sizes. The Patching Schedule also writes Excel.
_Avoid_: export (that is not a second format), mixed page sizes, letter paper.

_Avoid_: drawing (too vague), pin (that is Walkthru's Node), takeoff (that is measuring), element (say Block), type (say Category), folder (say Category), figure for a line or circle (that is an Annotation), legend (say Key).

**Nightly**: Plot with the features built for Eastern DataComm that are still being tried, such as the Labor estimate. Off for everyone until turned on: `?nightly=1` in the desk, `PLOT_NIGHTLY=1` or `--nightly` on the command line. Off, no Nightly feature or word shows. See `docs/suite/plot-nightly.md`.

**Labor**: a Nightly table of the hours and dollars a job takes, counted at EDC's own calculator rates (Access Control, Intercom, Verkada, i-PRO, Nyquist, LENS). The job picks its calculators and may change a rate for itself; the company table (`plot-labor-rates.json` in the jobs root) holds the rates later jobs start from. Labor never prints on a Sheet.
_Avoid_: estimate (alone), quote.
