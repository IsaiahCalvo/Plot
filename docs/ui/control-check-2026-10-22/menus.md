# Control check 2026-10-22: top bar, menus and dialogs

Branch `claude/check-menus`. Each control was pressed in the test site (`npm run site:build`,
headless Chromium 1440x900). Results are judged on four things: no flash or jump (filmed with
`scripts/flash-film-diff.py`), under about 100 ms, no console errors, and whether it acts like the
app it copies. `node scripts/check-menus-walk.mjs` proves the fixes; it prints ok or FAIL for each.

## Controls

The table has 45 rows: 25 fixed and 20 ok. The 6 items left are listed after the table; each one belongs to another checker or is by design.

| Control | Where | Result | Note |
|---|---|---|---|
| Menu (File) button: click | rail top | ok | Opens with no flash (filmed) |
| Menu: Enter, Space, Down, Up on the button | rail top | fixed | Opens on the first item (last for Up), per the WAI-ARIA menu button pattern; before, no keys reached the items |
| Menu: Down, Up, Home, End, letter keys | File menu | fixed | Walks and wraps; a letter jumps to the item |
| Menu: Esc | File menu | fixed | Shuts it and puts the focus back on Menu (it fell to the page) |
| Menu opened with the mouse, then Down | File menu | fixed | The arrows walk the menu, not the picked shape behind it |
| Rename this Project: Enter, Rename | File menu | fixed | Shuts the menu and puts the focus back on Menu; the toast gives the new name |
| Rename: blank or wrong name | File menu | fixed | Said once, under the field, and the caret stays in it; before, a full repaint dropped the focus to the plan and a toast said it again |
| Rename: Esc | File menu | fixed | Puts the old name back, as the error line promises |
| Project settings… | File menu | fixed | The menu shuts behind the window (it stayed open) |
| Save now (Ctrl+S) | File menu, keys | ok | Toast "Saved"; the save chip updates |
| Add a Sheet | File menu | ok | |
| New Project… | File menu | ok | Dialog traps Tab, Esc closes it, Create makes the job |
| Open another job… | File menu | ok | Lists jobs, opens one |
| Keyboard shortcuts (F1, ?, menu, rail) | File menu, keys | fixed | The focus goes back to what opened it; the list now names the menu keys, F6 and Shift+F6 |
| About Plot… | File menu | fixed | The focus goes back to Menu on close (it fell to the page) |
| A press on the plan with a menu open | desk | fixed | Only shuts the menu, as Radix's modal DropdownMenu does; it used to stay open, or pick a shape under it |
| Project name button | rail top | ok | Opens Project settings |
| Save chip | top | ok | Says Saved / Saving |
| Undo, Redo buttons; Ctrl+Z, Ctrl+Y | top, keys | ok | |
| Search (Ctrl+F, Ctrl+K) | top, keys | ok | Opens with the field focused; Esc closes |
| Zoom readout and its menu | bottom right | fixed | Keyboard walk as above; Ctrl+0, 1, =, - ok |
| Snap menu checks (Snapping, Lock 45°, tracking, snap kinds, Minimap) | Snap menu | fixed | Every check row draws its tick, hidden when off, so F3, F9, F10, F11 repaint words only, not the whole app |
| F3, F6, F7, F9, F10, F11, Shift+M, Alt+1/0, Ctrl+PgUp/PgDn | keys | ok | F10 and F11 fixed above |
| Space on any focused button, checkbox, tab or menu item | app-wide | fixed | Space was taken as "repeat command" everywhere, so it never pressed a focused control |
| Shift+F10 and the Menu key on the plan | desk | fixed | Opens Plot's own menu at the middle of the view (Windows' rule), not the browser's |
| Right-click menu: arrows, Esc | desk | fixed | Walks; Esc gives the focus back to the plan |
| Dock tool menus (carets) | dock | fixed | Keyboard walk; Place floor plan… opens the file chooser from the keyboard and shows a focus ring |
| Issue (Ctrl+P, Issue button) | top right | ok | Opens in under 100 ms; Tab stays inside |
| Issue: Whole set / Page range | Issue | fixed | From, to is always shown, greyed for the whole set, as Acrobat's Print dialog does; it popped in and moved the rows below |
| Issue: For record, every pick, Cancel | Issue | ok | Space now toggles a focused box |
| Issue: Issue | Issue | ok | Writes "Sample School Rev 1.pdf", 25 pages at 11x17 with the revision row on each; with For record off, "Check Print.pdf" |
| Issued PDF preview: Esc, Close | after Issue | fixed | Now a real dialog (Tab stays inside), fades out, and the focus goes back to the plan |
| Duplicate Sheet: name, OK, Cancel, Esc | sheet tab menu | ok | |
| Delete Sheet confirm, Cancel, Ctrl+Z after | sheet tab menu | ok | |
| Schedule clash dialog: Keep Plot / Keep Excel, Apply | schedules | ok | Walked with `scripts/table-excel-look.mjs`: stops on a two-sided change, Keep Excel applies both cells |
| Paste from Excel: Apply, Cancel, Esc | schedule More | fixed | A paste with no Tag column says why in the window once; it used to say nothing from the menu, then toast on top of the window |
| Broken.plt open | Open job | ok | Banner says what is wrong (dev server; the test site has no broken file) |
| Project settings: every field, select, fold | Project settings | ok | Each lands in a patch under 150 ms, no flash (filmed Paper) |
| Project settings: Enter in a field | Project settings | fixed | Commits and keeps the field (the focus jumped to Project name, so the next keys typed into the name) |
| Project settings: Esc in a field | Project settings | fixed | Cancels the edit and clears the red line, keeping the field; a second Esc shuts the window |
| Closing a window a repaint swapped while open | every window | fixed | The focus goes back to what opened it; about one time in three it went to the plan |
| Toasts | app-wide | fixed | Fade out (they blinked off); wording and timing ok |
| Dialog focus ring, Tab order, Enter, Esc | every dialog | ok | Tab never leaves an open dialog |
| Menus: open and close fade, hover | every menu | ok | No flash (filmed) |
| Schedule More, a Sheet's More, a Section's More | schedule card, Sheets pane | fixed | Each now says it opens a menu: Enter, Space or Down opens it on the first item and Esc goes back to the button. Swept every menu: the rest already said so or open only by right-click |

## What is left, and why

- **Full paints on Duplicate Sheet, Delete Sheet, Create empty and Rename.** These come from the
  left pane and the title changing shape. Filming shows nothing visibly replays, and the left pane
  belongs to the sheets checker.
- **Enter in a right-pane field drops the focus on the page.** That is the panel's own rule
  (Enter commits and leaves the field). It is the sheets/panes checker's area; only windows changed here.
- **"/" opens the Stencil search, and Esc in a pane's text field does not close the pane.** Both are
  by design in the left panes (their owner).
- **The Issue tooltip shows again on hover after its window closes.** That is plain hover, as in
  any app.
- **The 422 line in the console on opening Broken.plt.** That is the browser's own network log of
  the refusal, not a script error. The banner explains it.
- **The Schneider PDF comparison** belongs to the sheets checker.

## For Isaiah to decide

- **A press on the plan while a menu is open only shuts the menu**, as Radix's modal DropdownMenu
  and Windows menus do. If you would rather the press also act on the plan (like a Mac menu bar),
  it is one line in `bindMenuDismiss` in `src/main.ts`.
- **Issue's From/to row is greyed for Whole set instead of hidden**, as in Acrobat's Print dialog.
  This keeps the rows below it from jumping.
