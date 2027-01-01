# Control check: schedules and tables (2026-10-22)

Branch `claude/check-schedules`. The rule for schedules is Excel. Every control below was pressed in a real browser (Playwright, 1440x900) on the test site with the Sample School. Visual changes were filmed with a CDP screencast and `scripts/flash-film-diff.py`.

Proof walk: `node scripts/check-schedules-walk.mjs http://localhost:8824` (43 checks, all ok).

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
| Import .xlsx | Dock card | fixed | Round trip on Camera: one changed Description came back as "Updated 1 Device", and Ctrl+Z undoes it. An untouched export used to say "Updated 9 Devices"; it now says "Nothing changed". |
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
| End (End mode) | Grid | fixed | Moved to the last column. Now it is Excel's End mode: End, then an arrow jumps to the data's edge (Shift extends), End then Home goes to the last cell, and "End Mode" shows after the sync line until the next key. |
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
| Typed cell then Enter | Grid | fixed | The cell and the moved pick now paint in the next frame (16 to 35 ms). The Project's step lands 85 to 180 ms after Enter (it was 140 to 390 ms). See Left. |
| Typed words in a list cell (Type, Typical, Cable, Position), then Enter or Tab | Grid | fixed | Wrote whatever line the list had under its cursor, often a blank: "N1" in Typical set None and blanked the Cable. Now the words put in the entry they name, in any case. Words that name no entry are refused and the cell stays open, as Excel's Stop alert does. |
| Cable column list | Grid | fixed | Cable is a reference to the Cable Types table, so it now opens a fixed list: Same as its Typical, each code, --, TBD. Two or more cables are typed in the right panel. |

Counts: 54 controls checked, 18 fixed, 3 left (listed below).

## Left, and why

- **The Project's step after a typed cell.** The cell paints in the next frame. Since b05f888 each set schedule is kept with what it read of each Device (`src/document/set-schedules/device-reads.ts`), so a typed cell works out only the schedules that read it. The model step (node, median) went from 30.8 to 12.3 ms for Description, 56.0 to 12.5 ms for Mount height, and 43.6 to 33.3 ms for Location (the Cable Schedule reads Location). The paint of the plan and panel after it (about 45 ms) is shared core. Browser timings on the shared machine (load 13 on 4 CPUs) were too noisy to compare.
- **Go to Sheet (266 to 411 ms) and Detach (about 808 ms).** The time goes to switching Sheets and binding the desk, which is shared core.
- **After Enter in the right panel's Sheet name field, focus goes to the page body.** That panel is shared with every Sheet, so it is left to the Sheets checker.

## Shared files touched

- `src/main.ts`: the patch paint keeps focus in `.canvas-menu`, and the Esc that closes the dock now runs after the tool and placing Esc.
- `src/sheet/context-menu-bind.ts`: adds `walkMenu`, so Up, Down, Home and End move through every canvas menu.
- `src/shell/leave-fade.ts`: adds `setDockMotion`, which sets the `is-dock-rising` and `is-dock-sinking` classes.
- `src/styles/panels.css`: during the rise the plan keeps its height, and the tool bar rides with the dock.
- `src/styles/chrome.css`: removes the stray gap from the dock's left edge when the left pane is open.
- `src/styles/desk.css`: hit areas on the Patching Sheet's rows.
- `src/sheet/page-go.ts`: a double-click on a printed row picks that row in the grid.
- `src/shell/show-on.ts`, `src/shell/rail-more.ts`, `src/shell/selection-panel.ts`: the right panel's Shows on is built only when its More opens (`onMoreOpen` hook in rail-more).
- `src/document/where-shown.ts`: the pick's outline selectors are kept per job and pick.
- `src/document/schedule.ts`, `src/document/excel-import.ts`: a typed Location turned automatic does not count as an update; "Nothing changed" when nothing did.
