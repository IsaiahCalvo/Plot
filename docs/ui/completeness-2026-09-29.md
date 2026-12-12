# Completeness matrix, 2026-09-29

Every kind of thing Isaiah makes or manages in Plot, against every verb he would expect to use on it. Each cell was filled by driving the app in Chromium with Playwright against a copy of the Woodland Park Public Library job (`vite --port 5582`, `PLOT_JOBS_ROOT` pointed at a temp copy), not by reading the code. Undo and redo were checked on the saved `.plt` on disk, not only on screen. Sheets (add, delete, reorder) and the History panel were out of scope: another builder owns them.

Owner's ask: "pay attention to all edge cases, to all features I'm going to need to fully interact with this ... proper undo, redo ... attention to detail."

## How to read a cell

- **works**: tried, and it did the thing; where it changes the Project, one Ctrl+Z took it back and Ctrl+Shift+Z put it back.
- **broken → works** or **missing → works**: what the first pass found, and that this pass fixed it (proved again in the app after the fix).
- **broken** / **missing**: still so after this pass; the reason is under *Left, and why*.
- **n.a.**: the verb means nothing for this thing (a Layer has no size; a title block field is not moved).

Columns: **Create**, **Select**, **Edit** (properties), **Move**, **Size** (resize or rotate), **Copy** (duplicate, copy and paste), **Delete**, **Order** (reorder, arrange, sort), **Undo**, **Redo**, **Keys** (the keyboard path), **Menu** (right-click), **Phone** (390 px wide, touch).

## Totals

| | Broken | Missing | Cells fixed |
|---|---|---|---|
| Before this pass | 16 | 41 | |
| After this pass | 0 | 13 | 44 |

The 13 left are listed with reasons at the end. None of them blocks drawing, scheduling or issuing a set.

## The matrix

| Thing | Create | Select | Edit | Move | Size | Copy | Delete | Order | Undo | Redo | Keys | Menu | Phone |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Project | works | works (open) | works (rename) | n.a. | n.a. | missing | missing | n.a. | works | works | works (Ctrl+S) | n.a. | works (File) |
| Section | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. |
| Device | works | works | works | works | broken → works | works | works (renumber or gap) | works (Arrange) | works | works | works | works | works (card, long press) |
| Unplaced Device | works (well, tile menu, Excel) | works | works (schedule, panel) | missing → works (drag onto plan) | n.a. | n.a. | works | n.a. | works | works | missing → works (panel button) | missing → works | n.a. |
| Block / Category | missing | works (arm) | missing | n.a. | works (Resize this Block) | missing | missing | missing | n.a. | n.a. | works (search, Enter) | works | works (Stencil) |
| Library symbol | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Line | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Arrow | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Polyline | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Polygon | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Rectangle | works | works | works | works | works (corners, turn zone) | works | works | works | works | works | works | works | works |
| Circle | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Arc | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Cloud | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Pen | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Freehand | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Text box | works | works | works (text, background) | works | works | works | works | works | works | works | works (Enter edits) | works | works |
| Callout | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Dimension | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Wall | works | works | works | works | works | works | works | works | works | works | works | works | works |
| Opening (door, window) | works | works | works | works (slides on its Wall) | works (width) | n.a. | broken → works | n.a. | broken → works | works | broken → works | broken → works | works |
| Zone | works | works | works (name) | works | n.a. (follows its Walls) | works (copy, paste) | works | works | works | works | works | works | works |
| Notes frame | works | missing → works | n.a. | broken → works | broken → works | n.a. (one per Sheet) | missing → works | n.a. | broken → works | works | missing → works | missing → works | works (read) |
| Note | works | broken → works | broken → works | n.a. | n.a. | n.a. | works | works (number) | broken → works | works | broken → works | missing → works | works (read) |
| Marker | works | works | works (retarget, puff) | missing → works | n.a. | missing → works | works | n.a. | works | works | missing → works | broken → works | missing → works |
| Layer | works | n.a. | works (rename, colour) | n.a. | n.a. | n.a. | works; contents missing → works | works | works | works | works (F9) | works | works (Layers) |
| View | works | missing → works | broken → works (zoom) | works | missing | missing | missing → works | n.a. | works | works | missing → works | missing → works | n.a. |
| Viewport / Underlay | works (place) | n.a. | works (display, opacity) | broken → works (nudge) | works (calibrate) | n.a. | missing → works (remove) | n.a. | works | works | missing | missing | n.a. |
| Schedule on a Sheet | works (Put on sheet) | missing → works | n.a. | works | n.a. | n.a. | missing → works | n.a. | works | works | missing → works | missing → works | n.a. |
| Title block field | n.a. | works | works | n.a. | n.a. | n.a. | n.a. | n.a. | works | works | works (Tab) | n.a. | n.a. |
| Revision row | works (autofills # and date) | works | works | n.a. | n.a. | n.a. | missing → works | missing | works | works | works (Tab) | missing → works | n.a. |
| For Record stamp | n.a. | n.a. | broken → works | n.a. | n.a. | n.a. | n.a. | n.a. | works | works | works (Tab, Space) | n.a. | n.a. |
| Schedule row (camera, door, patching) | works (Excel, paste, Unplaced) | works | works | n.a. | n.a. | n.a. | missing → works | works (sort) | works | works | works | works | works (card) |
| Schedule column | n.a. (fixed by the spec) | works | n.a. | n.a. | works (width) | n.a. | missing → works (hide) | missing | n.a. (view choice) | n.a. | n.a. | missing → works | n.a. |
| Patching Schedule Sheets | works (Put on Sheets) | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. (generated) | n.a. | works | works | n.a. | n.a. | n.a. |
| Excel import and export | works | n.a. | works (clash review) | n.a. | n.a. | n.a. | n.a. | n.a. | works (import is one step) | works | n.a. | works (Copy as text, Paste) | n.a. |
| Issue page range | works (whole set, From to) | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | works (Ctrl+P) | n.a. | n.a. |
| Undo and Redo themselves | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | n.a. | works | works | works | n.a. | Redo missing → works |

### The Underlay's own verbs

| Verb | Works | Undo, redo | Where |
|---|---|---|---|
| Place | works | works | Place ▸ Place floor plan, or drop a file on the Viewport |
| Replace | works | works (one step back to the old plan) | Place ▸ Replace floor plan…, and now **Replace…** in the Underlay panel |
| Remove | missing → works | works | **Remove** in the Underlay panel. Devices, Shapes and the Drawing Scale stay |
| Nudge | broken → works | one step per drag (was one step per mouse frame) | drag the plan in Viewport mode |
| Page | works | works | a PDF with more than one page asks "Place which page?"; Replace picks another |
| Calibrate | works | works | the ruler beside Scale; a PDF that notes its scale is offered it |
| Display | works | works | Faded / Colour and Opacity in the Underlay panel |

## What this pass fixed

Each is one action, so each is one Ctrl+Z; each was proved in the app afterwards, desktop and phone where it applies. Model tests: `test/manage-actions.test.ts`.

1. **Delete on a picked door or window deleted its whole Wall**, and undo then brought the Wall back without the door. The Select tool's own Delete and the opening's Delete both fired. Now the opening goes alone, by the Del key or by right-click ▸ Delete the opening.
2. **Unplaced Devices could not reach the plan.** The status line said to drag one from the Unplaced well; nothing listened. Now the row drags onto the Viewport (with the Block's ghost), the row's right-click offers *Place in the middle of the plan*, and a picked Unplaced Device's panel has *Place on this Sheet*. The tag stays its identity.
3. **Markers could not move or be copied.** Drag one, nudge it with the arrows, Ctrl+D or right-click ▸ Duplicate it; right-click also toggles its puff and deletes it. The right-click menu used to show the canvas rows (Copy, Cut, Paste) that did nothing to a Marker.
4. **Views, a placed schedule and the Notes frame could not be taken off a Sheet.** Right-click each for Delete View, Remove from the Sheet, or Delete Notes frame (with its notes and Markers). Click the label or heading to pick it (a blue outline) and Del does the same.
5. **The Underlay could not be removed**, and Replace lived only in the Place flyout. The Underlay panel now has Replace… and Remove.
6. **A revision row could not be deleted.** Right-click a row ▸ Delete revision row N: the rows below move up and the table keeps five rows.
7. **A schedule row could not delete its Device.** Right-click a row ▸ Delete Device…, which asks the same renumber-or-gap question the plan does.
8. **A schedule column could not be taken out of the way.** Right-click a header ▸ Hide *column*, and Show all columns. Tag never hides. Excel export, import and the issued PDF keep every column.
9. **Notes typing.** The first click on a note on the paper put the caret nowhere; Enter on the paper added a line break instead of the next note; keys typed quickly after Enter landed in the note just left; every letter was its own undo step. Now the paper types like the Notes panel (Enter next note, Shift+Enter new line, Backspace on an empty note removes it) and a note is one undo step.
10. **Drags that were many undo steps**: moving or resizing the Notes frame, moving the Underlay, a Device's corner resize, and Ctrl+wheel zoom inside a View. Each is now one step.
11. **For Record could not be switched on with the mouse**: off, the title block holds no text to click. The Sheet panel has a For Record Off / On switch.
12. **A Layer's contents could not be removed together.** The Layer's More menu has *Select everything on it (N)*; Del then removes them in one step.
13. **Phone Tools had Undo but no Redo.** Redo is beside it.

## Left, and why

- **Project: duplicate and delete (2).** A job is a `.plt` file in the job folder; copying or deleting one is a file operation Isaiah does in Explorer, and deleting a job from inside the app is the most destructive button it could grow. Rename stays in the app.
- **Block and Category authoring: create, edit, copy, delete, reorder (5).** How Blocks and Categories are made is the open question of KAL-496 (Visio stencil import grilling). Inventing an editor now would pre-empt that decision; the ten Blocks the spec names ship, and Resize this Block works.
- **View: resize and copy (2).** A View is drawn by its two corners and zooms inside with Ctrl+wheel; drawing a new one and deleting the old is two steps. Nobody has asked for a copy of a View.
- **Underlay: keys and right-click (2).** Arrow keys pan the desk when nothing is picked, and a right-click on the plan is the canvas menu; the Underlay's verbs sit in its panel section, one click away.
- **Revision row reorder (1).** The table is a dated history; a row is deleted and the rest move up. Moving rows would scramble the history.
- **Schedule column reorder (1).** The column order is the spec's and the Excel round trip's; hiding covers "get it out of my way".

Also noted, not a gap: Ctrl+D on a Zone does nothing (copy and paste does copy it); a second Zone on the same Walls is rarely wanted.

## Screenshots

In `docs/ui/completeness-2026-09-29/`, 1440 × 900 unless named phone:

- `01-underlay-replace-remove.png`, `02-underlay-removed.png`: the Underlay panel's new row, and the Sheet after Remove.
- `03-marker-menu.png`, `13-phone-marker-menu.png`: a Marker's right-click, and the same on a long press.
- `04-notes-frame-menu.png`, `05-view-menu.png`, `06-revision-row-menu.png`: the new right-click menus.
- `07-unplaced-drag.png`, `14-unplaced-place-button.png`, `15-unplaced-placed.png`: an Unplaced Device dragged, placed from the panel, and on the plan.
- `08-schedule-row-delete.png`: Delete Device… from a schedule row asks renumber or gap.
- `09-layer-select-everything.png`: a Layer's contents picked, ready for Del.
- `10-schedule-column-hidden.png`: Model hidden in the Camera Schedule.
- `11-for-record-switch.png`: the Sheet panel's For Record switch.
- `12-phone-tools-redo.png`: phone Tools with Undo and Redo.
