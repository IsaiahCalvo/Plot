# Control check: schedules and tables (2026-10-22)

Branch `claude/check-schedules`. The rule for schedules is Excel. Every control below was pressed in a real browser (Playwright, 1440x900) on the test site with the Sample School. Visual changes were filmed with a CDP screencast and `scripts/flash-film-diff.py`.

Proof walk: `node scripts/check-schedules-walk.mjs http://localhost:8824` (33 checks, all ok).

## Controls

| Control | Where | Result | Note |
|---|---|---|---|
| Open a schedule (each of 17 in the Schedules pane) | Left pane, Schedules | ok | First open of Camera takes about 106 ms to the first frame; the others take 50 to 100 ms. |
| Dock rise on open | Dock | fixed | The plan's region shrank first and left an empty band under the plan for the length of the rise. The plan now keeps its height until the dock lands, and the tool bar rides up with the dock. |
| Dock sink on close | Dock | fixed | The tool bar now rides back down with the ghost, so it no longer jumps. |
| Dock open with the left pane open | Dock | fixed | The dock slid 12 px sideways as it rose, because its left edge carried a stray gap. |
| Dock with the left pane shut | Dock | ok | No blank band. The dock spans from the rail to the right panel. |
| Dock edge: drag, Arrow keys | Dock | ok | |
| Dock edge: double-click or Enter to reset | Dock | fixed | The reset snapped back to the dragged height, because the kept height was written after the sync. |
| Full width | Dock card | ok | |
| Close (x) | Dock card | ok | |
| Esc closes the dock | Desk | fixed | Esc closed the dock even with a tool armed. Now the first Esc stops the tool or placing, and the next Esc closes the dock (AutoCAD: Esc cancels the command first). |
| Detach | Schedule Sheet right panel | ok | About 808 ms. See Left. |
| Go to Sheet | Dock card | ok | About 266 to 411 ms. See Left. |
| Open in a pane | More menu | ok | |
| Copy as text | More menu | ok | |
| Paste from Excel | More menu | ok | Pastes straight from the clipboard. |
| Fill Locations | More menu | ok | Says "Plot found no room names..." when the plan has none. |
| Find (magnifier) and Enter, Esc | Dock card | ok | |
| Print panel: column ticks, Up, sort, Descending, Set, Reset | Dock card | fixed | Each tick rebuilt the whole app (a full paint). The panel now updates in place and stays open. |
| Put on Schedule Sheets | Print panel | ok | Now closes the panel first. |
| Import .xlsx | Dock card | ok | Round trip on Camera: one changed Description came back as "Updated 1 Device", and Ctrl+Z undoes it. |
| Export .xlsx | Dock card | ok | Camera, Door, Patching and Cable each download one row per grid row. |
| Lock, In the set, For record On/Off | Schedule Sheet right panel | ok | About 150 ms. |
| Sheet name field (rename, Enter, Ctrl+Z) | Schedule Sheet right panel | ok | Renames the tab's sheet and the paper title, and undoes. |
| Double-click a printed row | Schedule Sheets (Camera N01, Door D01) | fixed | Linked the row but left the grid's keys elsewhere. Now it picks the row's Tag cell, and arrows and typing go to the grid. |
| Double-click a row on the Patching Schedule Sheet | Patching Sheet | fixed | Its rows had no hit areas. They now open the grid at that row, as the other tables do. |
| Cell pick, Shift+click, Ctrl+click ranges | Grid | ok | |
| Header pick, row number pick | Grid | ok | |
| Drag a range border to move, Ctrl+drag to copy | Grid | ok | |
| Enter, F2, typing over; Esc puts the old words back | Grid | ok | |
| Arrows, Ctrl+Arrow, Shift+Arrow, Ctrl+Shift+Arrow | Grid | ok | |
| Home, Ctrl+Home, Ctrl+End | Grid | ok | |
| End | Grid | left | Moves to the last column. Excel's End starts End mode (End then Arrow). |
| Page Up and Down, with Shift, with Alt | Grid | ok | |
| Tab and Enter walk inside a range, with wrap | Grid | ok | |
| Ctrl+Enter, Shift+Space, Ctrl+Space, Ctrl+A | Grid | ok | |
| Ctrl+C, Ctrl+X, Ctrl+V, copy marquee, Esc clears it | Grid | ok | |
| Fill handle drag, double-click, fill series | Grid | ok | |
| Ctrl+D, Ctrl+R, Delete, Backspace | Grid | ok | |
| Ctrl+Z, Ctrl+Y | Grid | ok | Plot's history, not the engine's. |
| Alt+Down on list columns (Type, Typical, Position, Termination Enclosure) | Grid | ok | |
| Alt+Down on free-text columns | Grid | fixed | Did nothing. It now opens Excel's Pick From Drop-down List: the column's own words, A to Z, with the current word focused. |
| Right-click cell menu: Show on plan, Delete Device, Copy, Paste, Clear | Grid | ok | |
| Right-click cell menu: Cut | Grid | fixed | Missing. Excel's cell menu has Cut. |
| Right-click cell menu: Pick from list | Grid | fixed | New, from Excel's "Pick From Drop-down List". |
| Right-click menu keys: Up, Down, Home, End, Enter, Esc | Grid menus | fixed | Arrows did nothing, and a patch paint stole the menu's focus. Now Up and Down walk and wrap, Home and End jump, and Esc gives the keys back to the grid. |
| Header right-click: Hide column, Show all columns, Esc | Grid | ok | |
| Column resize drag, double-click to fit | Grid | ok | |
| Sort arrows (A to Z, Z to A) | Grid | ok | |
| Ctrl+wheel zoom | Grid | ok | No flash in the film. |
| Location column shows the plan's room when blank | Grid (Camera) | fixed | The Camera grid never showed the automatic rooms, because the view cache ignored rooms that arrived later. After Copy as text and paste, 9 Locations looked blank. |
| Typing and undo on Door, Patching, Access, Cable, AV, Termination, Cable Types | Grid | ok | |
| Typed cell then Enter | Grid | left | Takes 140 to 390 ms. See Left. |

Counts: 52 controls checked, 13 fixed, 5 left (the two "left" rows plus three notes, all listed below).

## Left, and why

- **Enter after typing a cell takes 140 to 390 ms.** Enter makes two renders: one for the commit, and one when the next row's Device is picked, which is Excel's move down. Most of each render is shared core outside this area: building the right panel's "Shows on" list (`whereShownAll`, about 36 ms) and the plan's pathway layer (about 16 ms). Speeding this up means caching in the right panel's code.
- **Go to Sheet (266 to 411 ms) and Detach (about 808 ms).** The time goes to switching Sheets and binding the desk, which is shared core.
- **End.** It moves to the last column. Excel's End starts End mode, which waits for an Arrow. Changing it would change a key other areas share, so it is left for a decision.
- **Re-importing an untouched export can report "Updated 9 Devices".** A typed Location that equals the plan's room comes back as automatic. That follows the owner's 2026-09-29 decision in `excelLocation`, and what the grid shows stays the same.
- **After Enter in the right panel's Sheet name field, focus goes to the page body.** That panel is shared with every Sheet, so it is left to the Sheets checker.

## Shared files touched

- `src/main.ts`: the patch paint keeps focus in `.canvas-menu`, and the Esc that closes the dock now runs after the tool and placing Esc.
- `src/sheet/context-menu-bind.ts`: adds `walkMenu`, so Up, Down, Home and End move through every canvas menu.
- `src/shell/leave-fade.ts`: adds `setDockMotion`, which sets the `is-dock-rising` and `is-dock-sinking` classes.
- `src/styles/panels.css`: during the rise the plan keeps its height, and the tool bar rides with the dock.
- `src/styles/chrome.css`: removes the stray gap from the dock's left edge when the left pane is open.
- `src/styles/desk.css`: hit areas on the Patching Sheet's rows.
- `src/sheet/page-go.ts`: a double-click on a printed row picks that row in the grid.
