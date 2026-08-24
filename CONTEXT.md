# Plot

Shop drawing app for Eastern DataComm. You author contractor sheets. You import the architect or GC plan as background. You do not redraw the building.

## Language

**Plot**: this application.

**Project**: one job. Holds many Sheets grouped into Sections.

**Section**: a lettered group of Sheets, copied from Schneider (A cover, B floor plans, C risers, and so on). v1 authors Section B and Schedules. Other letters exist as empty slots.

**Sheet**: one page with a company title block.

**PLT**: the self-contained Plot file (`.plt`). One job folder can hold more than one. It sits in the Visio slot in the job folder.

**Underlay**: the architect or GC PDF or image sitting behind our work on a sheet.

**Block**: a reusable master you place on a sheet (camera, device symbol, title graphic).

**Stencil**: a library of blocks. Includes a Visio stencil file when we import one.

**Shape**: the geometry inside a block. Not a synonym for block.

**Device**: a placed block that belongs to a numbering series (for example cameras).

**Schedule**: the table that stays in lockstep with devices, including Excel paste.

_Avoid_: drawing (too vague), annotation (that is Survey), pin (that is Walkthrough), takeoff (that is measuring).
