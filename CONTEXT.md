# Plot

Shop drawing app for Eastern DataComm. You author contractor sheets. You import the architect or GC plan as background. You do not redraw the building.

## Language

**Plot**: this application.

**Project**: one job. Holds many Sheets grouped into Sections.

**Section**: a lettered group of Sheets, copied from Schneider (A cover, B floor plans, C risers, and so on). v1 authors Section B and Schedules. Other letters exist as empty slots.

**Sheet**: one page with a company title block. It has a number in the printed set (the cover can be page 1, the first floor plan can be page 4) and a separate building floor. Devices inherit the building floor, not the page number.

**Underlay**: the architect or GC PDF or image sitting behind our work on a sheet.

**Block**: a named reusable drawing (single dome, PTZ, door contact). It has a drop point and a default size. It belongs to one Series. It may sit in a Category.

**Stencil**: a library of Blocks on the Template, including a Visio stencil file when we import one.

**Shape**: the geometry inside a block. Not a synonym for block.

**Device**: a numbered drop of a Block. It can sit on a Sheet, or only on the Schedule until you place it.

**Category**: a named bucket on the Template (Cameras, Doors). Holds Blocks and as many Series as you make. Each Block in the Category is assigned one of those Series.

**Series**: the name recipe for Devices in a Category (or on a solo Block). Pieces that stay put, pieces that follow the building floor, and the 01, 02, 03 index. Many Blocks can share one Series, so a dome and a PTZ can both be `C-1-01`, `C-1-02`.

**Tag grammar**: how a Series names a Device. Ordered pieces: typed text that never changes, and fields bound to the Project, the Sheet, the Device, or the series counter. Not a fixed list of company schemes. v1 default for EDC cameras is `C`, floor, sequence.

**Schedule**: the table of Devices in a Series. Excel paste and Excel files update it by tag. A new Excel row is an unplaced Device. A short spreadsheet does not delete Devices Plot already has. Delete a Device on the plan and its Schedule row goes; delete the Schedule row and it leaves the plan.

**Unplaced Device**: a Device on the Schedule with no location in a Viewport. Excel can create these. Excel cannot place or move a Device on the plan.

**Template**: the recipe for a kind of Sheet: paper size, one title block, a Viewport, Categories, Blocks, and Series. A Device is what you drop on a job, not what the Template stores.

**Viewport**: the window inside the title-block frame. Double-click in to work Underlay, Devices, Markers, and text boxes. Double-click outside to work the title block on the Sheet.

**Note**: a numbered instruction that lives in the NOTES list on the Sheet. The list owns the number and the text.

**Marker**: a triangle (plus optional cloud) in the Viewport that points at one Note. Changing a marker's number retargets that marker to a different Note. Changing a Note's number in the list updates every marker that points at it.

**Text box**: free text on the plan that is not a numbered Note.

_Avoid_: drawing (too vague), annotation (that is Survey), pin (that is Walkthrough), takeoff (that is measuring), element (say Device), type (say Category), folder (say Category), group (that is lasso-group on the sheet).
