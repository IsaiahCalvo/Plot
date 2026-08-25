# Plot

Shop drawing app for Eastern DataComm. You author contractor sheets. You import the architect or GC plan as background. You do not redraw the building.

## Language

**Plot**: this application.

**Project**: one job. Holds many Sheets grouped into Sections.

**Section**: a lettered group of Sheets, copied from Schneider (A cover, B floor plans, C risers, and so on). v1 authors Section B and Schedules. Other letters exist as empty slots.

**Sheet**: one page with a company title block.

**Template**: the paper size and company chrome a Sheet is born from. Version 1 is Arch D landscape, 36 by 24 inches, and the Eastern DataComm title block.

**Viewport**: the drawing window inside the title-block frame. The Underlay sits here. Devices will live here later. Double-click enters it.

**Drawing Scale**: how many inches on our paper represent how many feet in the building. It is a transform on Viewport contents only — never on paper inches or the title-block strip. The title-block field shows the real scale, or `None` until two points on the Underlay are calibrated to a typed length.

**Page space**: inches on our paper. Title block and paper live here.

**Placed-Underlay space**: the source file's own units, plus the placement that sits that file in the Viewport.

**Title block**: the company frame drawn as SVG on our paper, not on an architect PDF. Fields include Systems Description, Sheet in Set, Drawing Size, Drawing Number, Drawing Scale, project, site, address, drawing title, revisions, and company chrome.
_Avoid_: job number, project number, proposal number, quote number, contract number, APP column.

**Sheet in Set**: `n of m` among Eastern DataComm-authored Sheets (covers, keys, legends, plans, typicals, details, schedules). Not transmittals, cut sheets, or outside attachments.

**PLT**: the self-contained Plot file (`.plt`). One job folder can hold more than one. It sits in the Visio slot in the job folder.

**Underlay**: the architect or GC PDF or image sitting behind our work on a sheet. It is background, not the page.

**Block**: a reusable master you place on a sheet (camera, device symbol, title graphic).

**Stencil**: a library of blocks. Includes a Visio stencil file when we import one.

**Shape**: the geometry inside a block. Not a synonym for block.

**Device**: a placed block that belongs to a numbering series (for example cameras).

**Schedule**: the table that stays in lockstep with devices, including Excel paste.

_Avoid_: drawing (too vague), annotation (that is Survey), pin (that is Walkthrough), takeoff (that is measuring).
