# Plot version 1

Isaiah Calvo is the only day-one user. Version 1 is a local browser app on this PC (localhost). There is no public site and no Electron wrapper. The real app is built in a later Cursor Cloud session. This document is the build contract for that session. Do not implement from a planning chat. Linear copy: https://linear.app/kal-voe/issue/KAL-458/plot-version-1-spec.

Visual contract for one sheet: `prototype/sheet-sketch.html`. Geometry and type sizes: `prototype/ref/source-inventory.md`. Logo: `prototype/assets/edc-logo.svg`. Glossary: `CONTEXT.md`.

The earlier research note that recommended `Issue Date` in place of Job Number is superseded. The locked field is `Sheet in Set`.

## Problem Statement

Eastern DataComm authors contractor shop drawings. Today that work lives in Visio plus Excel plus a customer floor-plan PDF or a Google Earth screenshot. Isaiah needs an app that authors our sheet: paper, title block, movable notes, numbered devices, and schedules built from those devices. The architect or GC plan is only background. The issued set leaves as a PDF. The app must not become a PDF markup tool like Survey.

## Solution

Plot is a Project of Sheets in lettered Sections. Version 1 authors Section B (floor plans) and Schedules. Other Section letters exist as empty slots. Each Sheet is Arch D landscape paper with one Eastern DataComm title block modeled on Schneider Electric. You place a PDF or image Underlay in a Viewport, calibrate Drawing Scale on that Viewport only, drop Devices from Blocks, draw Shapes (pen, line, arrow, polyline, polygon, rectangle, circle, arc, freehand curve, revision cloud, callout, text box), number Devices from a Series, keep a movable Notes frame on the Sheet, hide or lock work on Layers, and build camera, door, and one unified Patching Schedule of IP Devices. One Plot file sits in the existing job folder, in the Visio slot. File print writes one Arch D PDF of the Sheets, all of them or a page range. The Patching Schedule is Sheets in that same PDF, and also writes Excel. Ctrl+wheel zooms the paper, not the architect PDF. The device Key stays off the plan Sheet until a later version.

## User Stories

1. As Isaiah, I want to open Plot in a local browser on this PC, so that I can work a job without a public site or a store install.
2. As Isaiah, I want one Plot file per job drawing in the existing Eastern DataComm Projects folder, so that Plot replaces the Visio file instead of inventing a new home.
3. As Isaiah, I want a job folder to hold more than one Plot file, so that a job like Adelphi can keep two drawings the way it keeps two Visios.
4. As Isaiah, I want the Plot file to be self-contained, so that placing an Underlay copies that PDF or image into the file.
5. As Isaiah, I want the Plot file to use the `.plt` extension, so that a job file is named as a PLT.
6. As Isaiah, I want to create a Project and see lettered Sections, so that the set can grow like Schneider (A cover, B floor plans, C risers) without authoring every letter in version 1.
7. As Isaiah, I want to author Section B floor-plan Sheets and Schedules in version 1, so that I can issue a floor-plan set.
8. As Isaiah, I want empty slots for other Section letters, so that cover, risers, and typicals can be added later without renaming the model.
9. As Isaiah, I want a new Sheet to be Arch D landscape 36 by 24 inches, so that paper size matches the locked template.
10. As Isaiah, I want paper size to live on the Template, so that later templates can change size without rewriting every Sheet by hand.
11. As Isaiah, I want an infinite desk with the Sheet on it, so that I can pan and zoom the paper the way the throwaway sketch does.
12. As Isaiah, I want Ctrl+wheel to zoom the paper about the cursor, so that the title block stays glued to the sheet edge and the point under the pointer does not jump.
13. As Isaiah, I want the plain wheel to scroll the desk vertically, and a horizontal wheel to scroll it sideways, so that zoom and scroll are different hands.
14. As Isaiah, I want a double-click in the Viewport to work the plan, so that I can nudge the Underlay and drag Devices without leaving the sheet.
15. As Isaiah, I want a double-click on the title block to edit the frame, so that project fields are edited on the Sheet, not in a random form.
16. As Isaiah, I want Esc to return to the sheet, so that I always know which mode I am in.
17. As Isaiah, I want the Underlay to sit in a Viewport inside the title-block frame, so that the architect plan is background, not the page.
18. As Isaiah, I want to place a PDF or a raster image (JPEG, PNG, and other common still formats) as an Underlay and nudge it inside the Viewport, so that a GC PDF or a Google Earth screenshot can both be the plan.
19. As Isaiah, I want pdf.js to raster the Underlay only, with the PDF's own annotations turned off, so that Plot does not become a markup editor.
20. As Isaiah, I want title block and Devices drawn in SVG on our paper, so that they do not live in the architect PDF's coordinate space.
21. As Isaiah, I want the title block to match Schneider's right-hand strip: metadata, project and drawing title, blank area, revisions, then a separate company block, rotated negative 90 degrees so I read it from the right edge.
22. As Isaiah, I want the Eastern DataComm SVG logo and legal line in Schneider's company slot, so that the sheet is ours.
23. As Isaiah, I want company chrome from Eastern DataComm (name, 44 Commerce Way, Hackensack NJ, phone, site) and no Adelphi proposal extras, so that the shop sheet does not look like a proposal.
24. As Isaiah, I want `Systems Description`, `Sheet in Set`, `Drawing Size`, `Drawing Number`, and `Drawing Scale` in the metadata grid, so that the block matches Schneider's field set with our one replacement.
25. As Isaiah, I want `Sheet in Set` to count every Eastern DataComm-authored sheet in the issued set (covers, keys, legends, plans, typicals, details, schedules), so that B01 can read `3 of 12` when cover and key come first.
26. As Isaiah, I want transmittals, manufacturer cut sheets, and outside attachments left out of `Sheet in Set`, so that the count is only our drawings.
27. As Isaiah, I want `Drawing Number` to stay the permanent sheet id (B01), so that package position and sheet identity stay different.
28. As Isaiah, I want Drawing Scale to show the real scale, or `NTS` when there is none, so that we do not invent a scale. (Third review: `NTS`, not `None`; a Schedule Sheet leaves it blank; a PDF that notes its scale is offered the largest standard scale that fits.)
29. As Isaiah, I want no invented job, project, proposal, quote, or contract number on the title block, so that we do not fake an identifier we do not have.
30. As Isaiah, I want revision columns `#`, `DATE`, `DESCRIPTION`, and `BY`, so that we record what changed without an approver we do not have.
31. As Isaiah, I want five equal-height revision data rows and red `For Record`, so that the table matches the locked sketch.
32. As Isaiah, I want revision DESCRIPTION to say what changed or why that revision was issued, so that the table is a change log, not a status stamp.
33. As Isaiah, I want Notes as `Note:` plus a numbered list with no banner, on the Sheet, movable and resizable, with wrapping text, so that I can park the list in empty paper on an L-shaped building and notes still do not pan with the Underlay.
34. As Isaiah, I want Markers as a triangle plus number, optional puff cloud, in the Viewport, so that a note can point at a place on the plan. That puff is not the Cloud tool.
35. As Isaiah, I want one Note to own many Markers, so that retargeting one marker does not rename the list.
36. As Isaiah, I want changing a Note's number in the list to update every marker that points at it, so that the list is the source of the number.
37. As Isaiah, I want a text box on the plan that is not a numbered Note, so that I can write free labels.
38. As Isaiah, I want no device key on the floor-plan Sheet in version 1, so that the Viewport keeps the room the key currently steals on my Visios. Cover and key come later, as their own Sheets.
39. As Isaiah, I want to drop a Block and get a Device with a tag, so that the plan and the Schedule stay the same object.
40. As Isaiah, I want on-plan labels to show only the Device name (`C-2-01`), so that version 1 matches how we label today.
41. As Isaiah, I want Cable and Typical reserved on the Device and not drawn, so that a later split bubble can land without a rewrite.
42. As Isaiah, I want the version 1 stencil to include Camera (C), Card Reader (CR), Access Control Door (D), Door Contact (DC), Motion Detector (MD), Push Button (PB), Access Control Panel (ACP), Intercom (IC), Switch, and WAP, so that floor-plan drops and IP rows share the same Blocks.
43. As Isaiah, I want a Category to hold Blocks and as many Series as I add, so that Cameras and Doors are buckets, not hardcoded types.
44. As Isaiah, I want many Blocks to share one Series, so that a dome and a PTZ can both be `C-1-01`, `C-1-02`.
45. As Isaiah, I want a Block that sits alone to have its own Series, so that I am not forced into a Category.
46. As Isaiah, I want D, DC, and CR as separate Series that can sit in one Doors Category, so that door hardware is not one fake type.
47. As Isaiah, I want tag grammar as ordered pieces (typed text plus fields bound to Project, Sheet, Device, or series counter), so that we are not stuck with two hardcoded company schemes.
48. As Isaiah, I want the default EDC camera recipe to be `C` plus building floor plus sequence, so that a camera on floor 2 is `C-2-01`.
49. As Isaiah, I want Devices to inherit building floor, not page index, so that the first floor plan can be page 4 or 5 and still be floor 1.
50. As Isaiah, I want deleting a Device to ask whether to resequence or leave a gap, and to remember that choice, so that I am not surprised twice.
51. As Isaiah, I want a Group to be a saved bundle after a selection (copy, paste, cut, z-order, group, ungroup), so that grouping is not a numbering concept and not the pick itself.
52. As Isaiah, I want drag-resize to change this Device only, so that a one-off size does not rewrite the Block.
53. As Isaiah, I want a right-click Resize that can resize every drop of that Block on this sheet, or resize everything on this sheet by ratio, so that I can clean a sheet without touching the title block, notes, or Underlay.
54. As Isaiah, I want new drops to use the Block default size, not a one-off, so that the next drop is clean.
55. As Isaiah, I want every Device symbol to keep one paper size (the Project's symbol size, 1/4 inch by default, tags at 9 pt and never under 3/32 inch) on every Sheet whatever the Drawing Scale, with a per-Device override, so that a site plan's Devices are not specks. (Third review: replaces Block default times the scale.)
56. As Isaiah, I want Unplaced Devices on the Schedule, so that Excel can add a row without placing it on the plan.
57. As Isaiah, I want Excel paste and `.xlsx` both ways, so that I can move a Schedule without a live OneDrive machine.
58. As Isaiah, I want Device tag to be identity for Excel, so that `C-2-01` is the same Device on plan and sheet.
59. As Isaiah, I want a new Excel row to become an Unplaced Device, so that Excel never places or moves a Device on the plan.
60. As Isaiah, I want a short Excel file to leave Plot Devices alone, so that a missing row does not delete our work.
61. As Isaiah, I want a same-field clash to ask keep-mine or take-Excel, so that I stay in control.
62. As Isaiah, I want a one-side change to take that side, and different fields to merge, so that I am not asked when the answer is obvious.
63. As Isaiah, I want Survey's disagreement rules and not Graph or OneDrive app sync, so that Plot stays a file on disk.
64. As Isaiah, I want saving a Plot file into an already-OneDrive-backed Projects folder to be fine, so that the job folder can stay where it is.
65. As Isaiah, I want Duplicate Sheet to ask for the new building floor and whether to bring devices (default yes, remember), so that floor 2 is a copy I control.
66. As Isaiah, I want copied Devices to be new Devices at the same spots, renamed from the new floor, so that `C-1-01` becomes `C-2-01` when the copy is floor 2.
67. As Isaiah, I want typed actions that the UI and a local agent can both call, so that later agents can work the same Project I click.
68. As Isaiah, I want version 1 to store a Block as a master (stable id, geometry, drop point, default size, SVG preferred, picture fallback), so that version 2 Visio import has somewhere to land.
69. As Isaiah, I want research on `.vsdx` / `.vssx` during version 1 without blocking the first ship on a full Visio parser, so that we can start drawing now.
70. As Isaiah, I want the Cloud build session to clone IsaiahCalvo/agent-skills and read this spec, so that implementation does not start from chat memory.
71. As Isaiah, I want holding Space to pan, like Photoshop, so that I can move the desk without changing tools.
72. As Isaiah, I want Ctrl+0 (Cmd+0 on a Mac) to show the whole page as it prints wherever I am, a focused Viewport, a panel field and a Text box I am typing in included, so that one press always brings the page back, with a glide, and a trackpad swipe still running does not drag it away. (Changed 2026-12-26, KAL-1007: it used to fit only the plan in a focused Viewport. Glide and swipe added 2026-12-27, KAL-1020.)
73. As Isaiah, I want Fit Viewport and Fit Sheet, Zoom Window, and Zoom Previous, so that I can frame the plan or the paper the way AutoCAD frames what I am in.
74. As Isaiah, I want tools on a top bar and Blocks on a left rail, so that drawing tools sit like Visio and AutoCAD and the stencil sits like Visio's Shapes window.
75. As Isaiah, I want no command line in version 1, so that we do not build a CAD prompt we may never need.
76. As Isaiah, I want V, E, P, L, A, Q, T, Ctrl+G, and Ctrl+Shift+G as the first hotkeys (select, erase, pen, line, arrow, callout, text, group, ungroup), so that daily keys exist without assigning a key to every tool.
77. As Isaiah, I want a Pen tool that draws ink like Survey, so that I can sketch on the plan the way a PDF pen does, which Visio and AutoCAD do not.
78. As Isaiah, I want partial erase to carve only a Pen stroke, so that a swipe does not destroy a Device or a vector Shape.
79. As Isaiah, I want an Erase mode (E) that click-removes a Shape or Device, and Delete to remove the selection, so that both gestures work.
80. As Isaiah, I want Line, Arrow, Polyline, and Polygon (closed polyline, not a side-count n-gon), so that I can draft vector paths.
81. As Isaiah, I want a midpoint handle on a Line or Arrow that bends it into a curve and snaps straight when close, so that Survey's bend is available without a Bézier pen.
82. As Isaiah, I want Rectangle, Circle, and Arc (including Takeoff's circle and arc constructions), so that I can draft those Shapes.
83. As Isaiah, I want a freehand curve that streams points and fits cubics like Takeoff, with no hotkey, so that a smooth path is a vector Shape I can trim.
84. As Isaiah, I want a Cloud tool that draws a scalloped revision-cloud Shape, so that I can outline an area without using a Marker puff.
85. As Isaiah, I want Trim on vector Shapes, so that I can cut a line or polyline the way AutoCAD does.
86. As Isaiah, I want line weight, dash, and arrowheads on Shapes in paper units, so that weight does not change when Drawing Scale changes.
87. As Isaiah, I want snap to our Shapes and Devices (endpoint, midpoint, center, intersection, perpendicular, nearest), so that new points land on our work, not on Underlay pixels.
88. As Isaiah, I want Window, Crossing, and Lasso picks (click-click rectangle, click-drag lasso; left-to-right fully inside, right-to-left touches), so that selection matches AutoCAD and Survey plus a lasso Survey lacks.
89. As Isaiah, I want to calibrate Drawing Scale with two points and a typed length, or reuse a scale, and apply it to this Underlay page, all pages of that PDF, or a typed range, so that Takeoff's scale tool sets the Viewport, never the title block or paper size.
90. As Isaiah, I want Layers I create, one Layer per thing, named on the Project, hide and lock per Sheet, so that I can hide cameras or lock the GC plan without changing how Devices are numbered.
91. As Isaiah, I want Category to stay the numbering bucket when a Device also sits on a Layer, so that hiding Cameras is not renaming C-2-01.
92. As Isaiah, I want holding Shift while drawing a Line, Arrow, or Polyline to snap the segment to 15 degree increments, so that I get the same constrain Takeoff uses.
93. As Isaiah, I want to print the Project to one PDF of our Sheets, or a page range of that set, so that I can issue the whole drawing or just the pages I need. Version 1 does not need another export format.
94. As Isaiah, I want to lay out Devices on the plan first, then build camera, door, and Patching Schedules from those Devices, so that I do not retype tags.
95. As Isaiah, I want a Note in the list and its Markers to stay highlighted together, so that I can see which callout puff belongs to which line item without a second spreadsheet of notes.
96. As Isaiah, I want each Schedule row to be one Device, the way RCH Field Devices used `C-SC-01` and `C-1-01`, so that the tag on the plan is the same row in the table.
97. As Isaiah, I want a camera Schedule to stay a filtered view of camera Devices, so that I can still look at cameras alone.
98. As Isaiah, I want a door Schedule to stay a filtered view of door Devices, so that I can still look at doors alone.
99. As Isaiah, I want one unified Patching Schedule for the Project, so that cameras, intercoms, switches, WAPs, and access control panels that share a closet sit in one table.
100. As Isaiah, I want Patching Schedule columns to include tag, description, location, switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, and MAC, so that closet work has the RCH network facts without importing passwords, licenses, BACnet, or servers.
101. As Isaiah, I want Plot to write the Patching Schedule to an Excel file automatically, so that I can edit it in Excel. Excel updates come back by tag.
102. As Isaiah, I want Patching Schedule Sheets to be Arch D like every other Sheet, and to print in the same issued PDF, so that a set never mixes page sizes.
103. As Isaiah, I want only IP Devices on the Patching Schedule, so that doors, contacts, motions, and push buttons do not get empty rows. A door does not get a row. The access control panel it homes to does.
104. As Isaiah, I want IP to be a yes-or-no on the Category (or on a solo Block), so that I am not maintaining a product catalog of cameras and locks.
105. As Isaiah, I want Patching Schedule type size, row height, cell padding, margins, header, and footer to be adjustable, so that 21 rows do not force a second Arch D sheet that only holds one row.
106. As Isaiah, I want Plot to tighten that layout (down to a readable floor) when the leftover would be a nearly empty last sheet, so that I am not looking at one lonely row on a 36 by 24 page. If the floor still cannot take them, add another Arch D sheet.

## Implementation Decisions

- Version 1 is a local browser app on localhost. No Electron. No public host. No user account.
- Skip `@agent-native/core`. Steal typed actions plus a local MCP. UI clicks and agent calls hit the same functions. The store is the Plot file, not a hosted SQL app.
- One seam: the Plot document. Open, change, and save a Project. Devices, Sheets, Series, Excel apply, duplicate sheet, delete, and resequence are operations on that document. The browser UI is not the test seam. The throwaway HTML is the visual contract, not the app.
- Own a Sheet viewport. pdf.js rasters the Underlay only (`annotationMode` disabled). Image Underlays skip pdf.js. SVG draws the title block, Blocks, and Shapes. Ctrl+wheel zooms a transform on the Sheet root (paper), cursor-centric (steal Survey's content-point-under-pointer math, parent is paper). Plain wheel scrolls the desk. Horizontal wheel scrolls sideways. Space-hold pans. Ctrl+0 follows focus: Viewport contents or whole Sheet. Title block and Notes stay in page space. Underlay, Devices, Shapes, and Markers sit in the Viewport. Drawing Scale is a transform on Viewport contents only.
- Keep page space (paper inches) and placed-Underlay space separate. Do not store Devices only in architect-PDF user units.
- Paper: Arch D landscape 36 by 24 inches, on the Template. Ignore Schneider's printed ANSI B field.
- One Eastern DataComm title block, Schneider floor-sheet layout. Horizontal authoring order: metadata, project and drawing information, blank area, revision table, separate company block. Rotate negative 90 degrees onto the right edge. Thin black rules, rounded boxes, brand block separate from the main strip.
- Type: Arial for title-block `ArialMT`. Arial Narrow for notes. Scale measured ANSI B sizes by 36/17: 6.1 pt labels and revision rows become 12.9 pt; 8.1 pt values become 17.2 pt; 9.2 pt values become 19.5 pt; 10.2 pt titles become 21.6 pt; notes use scaled 6.3 pt Arial Narrow. Do not casually change those sizes.
- Title-block fields: Systems Description; Sheet in Set; Drawing Size (Arch D); Drawing Number; Drawing Scale (real scale, `NTS`, or blank on a Schedule Sheet); project name; site; address; drawing title; company logo, address, phone, site, legal line; REVISION; red For Record; `#`, `DATE`, `DESCRIPTION`, `BY`. No APP. No invented job number. Date on save can stamp a revision row. Drawn by is typed.
- Company legal: "These drawings and designs are the property of Eastern DataComm, LLC. Their use or reproduction without prior consent of the company is strictly forbidden."
- Notes live on the Sheet in one movable, resizable Notes frame per Sheet. Text wraps in that frame. Markers live in the Viewport. List owns the number. Selecting a Note highlights its Markers, and the other way around. Marker puff cloud is not the Cloud tool. No device Key on the floor-plan Sheet in version 1. Cover and Key are later Sheets.
- Block is the named drawing (master). Figure is geometry inside a Block. Device is the drop or the unplaced Schedule row. Shape is drawn work that is not a Device. Category holds Blocks and Series. Series is the name recipe. Group is a saved bundle after a pick. Window / Crossing / Lasso are the pick. Layer is show / hide / lock, one membership, named on the Project, overridable per Sheet. Layer is not Category.
- Top bar: tools. Left rail: Blocks (stencil). No command line in version 1. First hotkeys: V E P L A Q T, Ctrl+G, Ctrl+Shift+G. Not every tool gets a key.
- Version 1 draw tools: Select, Pan, Erase, Calibrate, Pen, Line, Arrow, Polyline, Polygon (closed polyline), Rectangle, Circle, Arc, freehand curve (Takeoff cubic fit, no hotkey), Cloud (revision cloud), Text, Callout. Line/Arrow midpoint bend (Survey, snap straight inside about 10 px). Pen is ink; partial erase carves Pen only. Trim cuts vector Shapes. Line weight in paper units.
- Snap: endpoint, midpoint, center, intersection, perpendicular, nearest on our Shapes and Devices. No Underlay raster snap. Holding Shift while drawing a Line, Arrow, Polyline, or Polygon segment snaps that segment to 15 degree increments (same step as Takeoff).
- Scale: steal Takeoff two-point calibrate, this / all / range of the source PDF. Apply to Viewport contents. Paper size does not change.
- Version 1 stencil: C, CR, D, DC, MD, PB, ACP, plus Intercom (IC), Switch, and WAP. Default camera tag: `C` + building floor + sequence. Figures live inside those Blocks. Cameras, intercoms, switches, WAPs, and ACP start as IP Categories. Doors, contacts, motions, and push buttons do not.
- Plan and Schedule are the same Device. Camera and door Schedules are filtered views. There is one unified Patching Schedule of IP Devices only. Identity is the tag. Excel never places on the plan. A switch or WAP can live as an Unplaced Device if it is not dropped on a floor plan.
- Patching Schedule Excel: Plot writes a `.xlsx` next to the Plot file in the job folder when the schedule is built or the Project is saved. Edits in that workbook come back by tag. Steal Survey disagreement rules, not live OneDrive/Graph. A later version can insert a generic table on a Sheet. Version 1 does not.
- Disk: `C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\<job>`. One self-contained Plot file in the Visio slot. Extension is `.plt`.
- Patching Schedule table sits in the Viewport of an Arch D Sheet (about 31.35 by 22.90 in on the locked sketch). Default type is 10 pt Arial Narrow, which yields on the order of 80 data rows. Twenty-one items is one sheet. Type size, row height, cell padding, margins, header, and footer are adjustable. If the last sheet would hold only a few leftover rows, tighten those down to a readable floor and keep them on the previous sheet. If the floor still cannot take them, add another Arch D sheet.
- Version 1 Blocks ship as simple placeholder Figures. Isaiah draws the real intercom, switch, WAP, and other artwork (from the Visio designs). Plot does not invent those symbols.
- Duplicate Sheet: ask building floor and bring-devices (default yes, remember). Copies are new Devices renamed from the new floor.
- Resize: drag is this Device. Right-click can resize that Block on this sheet, or everything on this sheet by ratio. Title block, notes, and Underlay do not follow.
- Delete Device: ask resequence everywhere or leave a gap; remember the choice.
- Typical: reserved on the Device, not shown on the plan in version 1. Cable: reserved, not drawn. Patch fields live on the Device: switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, MAC.
- After Devices are on the plan, Plot builds camera, door, and one unified Patching Schedule. The Patching Schedule lists IP Devices only. One row is one Device. You do not retype tags. IP is a Category (or solo Block) flag, not a SKU list and not “every Device.”
- Patching Schedule columns steal the network slice of the RCH System Configuration workbook, not the workbook: tag, description, location, switch, switch port, patch-panel port, VLAN, IP, subnet mask, gateway, MAC. "Github" in the conversation is gateway. Do not import passwords, licenses, BACnet, servers, remote access, or changed-by audit columns in version 1.
- Issue: File print writes one PDF of the Project's Sheets, all pages or a page range in issued-set order. Every page is Arch D, including Patching Schedule Sheets. No mixed page sizes. Underlay accepts PDF plus common still images (JPEG, PNG, and other formats the browser can decode). A Google Earth screenshot is a valid Underlay. The issued page prints a PDF Underlay as vector artwork (pdf-lib copies the placed page), placed, clipped and toned to Underlay Grey like the screen; a PDF it cannot read prints a labelled box instead. The Patching Schedule also writes Excel.
- Visio: research and master-shaped Blocks in version 1. Full `.vsdx` / `.vssx` import is version 2 and must not block version 1.
- DWG, multi-user, and Electron stay unspecified.
- Offset, fillet, stretch, explode, hatch, ortho, grid, match-properties, command line, ByLayer color, Visio multi-layer membership, and snap-to-Underlay stay on the catalog.
- Implementation happens in a separate Cursor Cloud session after `/to-tickets`. That session clones [IsaiahCalvo/agent-skills](https://github.com/IsaiahCalvo/agent-skills) via `.cursor/environment.json`. Cloud does not see this PC. Do not start `/cloud` from a planning chat.

Prototype measurements that encode the title-block decision (from `prototype/sheet-sketch.html` and `prototype/ref/source-inventory.md`):

- Right strip width: 2.32 in (Schneider ~80 pt on ANSI B, scaled to 36 in paper).
- Strip length on Arch D: 22.90 in, stood up on the right.
- Band order after rotate: company block at top, revisions, blank, project, metadata at bottom.
- Revision table: four columns 8% / 20% / 60% / 12%; five equal data rows; description left-aligned; `#`, `DATE`, and `BY` centered.

## Testing Decisions

- Test external behavior of the Plot document, not private helpers. If Isaiah can see it (a tag, a Sheet in Set of `3 of 12`, an unplaced Device after Excel paste, a title-block field, a Device that did not move when Excel changed), it is a test. If only the author can see it, it is not.
- One seam: load a Project, apply an action, save, load again, assert the document. Cover: create Sheet, place Device, rename via Series, Excel apply, duplicate Sheet to a new floor, delete with each remember-choice, nudge Underlay without moving Notes, move the Notes frame without moving the Underlay, Sheet in Set after inserting a cover slot, calibrate Viewport without changing paper or title block, hide a Layer without renaming a Device, partial-erase a Pen without deleting a Line, Group after a Window pick, build camera, door, and one unified Patching Schedule of IP Devices only, write the Patching Schedule to Excel, print one Arch D PDF whose page count matches the Sheets including Patching Sheets, and print a page range. A door Device must not appear on the Patching Schedule. An ACP must.
- Do not test pixel-perfect canvas as the first seam. Compare the running Cloud UI to `prototype/sheet-sketch.html` by eye for title-block layout.
- There is no existing app test suite. Survey's Excel disagreement tests are prior art for the paste contract only. Do not import Survey's PDF viewer tests.

## Out of Scope

Cover sheet authoring, Key sheet authoring, drawing list, risers, typicals, rack elevations, split-bubble device labels (name / cable / typical), drawn Cable, DWG import, Visio file parse as a ship requirement, other export formats besides drawing PDFs plus the Patching Schedule Excel and PDF, multi-user, hosting, Electron, public site, ChatGPT hosting, Origin as app host, `@agent-native/core` as the runtime, live OneDrive or Graph sync, inventing a job number, an APP / approver column, Adelphi proposal chrome (Status Proposal, System Summary, Scope Basis, aerials), Photoshop Bézier pen, AutoCAD POLYGON n-gon, Visio multi-layer membership, ByLayer color on Devices, snap to Underlay pixels.

## Further Notes

- Day-one user is Isaiah only.
- Version 2 is Visio import. Keep Blocks as masters so that work has a place to land.
- Schneider reference PDFs are in `references/schneider/`. Start with SE-011. Pointer: `docs/reference/schneider/README.md`.
- Three planning rounds are in this spec: the first map (paper, title block, Devices, Excel, file), the authoring cluster (tools, zoom, scale, snap, layers, erase), and the daily-job cluster (image Underlay, 15 degree Shift snap, movable Notes, Issue to PDF, generate Schedules from placed Devices). That is enough to describe Isaiah's floor-plan day and how a set leaves the machine. It is not AutoCAD or Visio as products.
- Still later: the CAD catalog (offset, fillet, hatch, ortho, grid, Block-from-selection, dimensions), cover and Key Sheets, Visio import (version 2), and the rest of a site-config workbook (enterprise servers, passwords, the Network VLAN plan). Device VLAN on the Patching Schedule is in version 1.
- RCH evidence: Field Devices held 353 rows, mostly cameras tagged `C-SC-01`, `C-1-01`. IP Devices had Switch / Port Number / Patch Panel Port / VLAN / IP / mask / gateway / MAC on the same device row. The Patching Schedule is that network slice, one table for every patched Device.
- Daily-job and Patching Schedule cluster is closed (Isaiah confirmed 2026-08-24): Arch D only, IP is a Category or solo-Block flag, Patching Schedule is IP Devices only, “WAVs” means WAPs, default stencil includes IC / Switch / WAP. Shift snap is 15 degrees. File extension is `.plt`. Block artwork is Isaiah's, not invented placeholders we treat as final.
- Tickets are drafted under `.scratch/plot-v1/issues/` (Linear create failed on the workspace free-issue limit). Publish to project Plot under KAL-458 when the cap is lifted. Code still waits for a separate Cloud session.
