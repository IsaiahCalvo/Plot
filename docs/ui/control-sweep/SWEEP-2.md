# Control sweep 2 (2026-10-06 to 10-07)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons.

## How it was checked

`scripts/control-sweep.mjs` again, on the built test site at 1440 x 900, now with three more checks:

- **File choosers.** A button that opens the system file chooser gets a small file (a one-page plan PDF, a PNG, an Excel sheet or a CSV, made in memory by `scripts/lib/control-sweep-files.mjs`), and so does each hidden file input.
- **The PDF.** On a surface that prints (every Sheet's right panel, every schedule card, the paint pickers, the view card), a control that changes the job is followed by Issue. The pages' words and drawing (pdf.js's operator list) are compared with an Issue made before any control was touched (`scripts/lib/control-sweep-pdf.mjs`). A change to the job that never reaches paper is **offpaper**. A change to the view only (which Sheet is open, what is picked) is not issued.
- **Cards and cells.** The whole set's page cards are pressed one by one, and each schedule grid's first row gets typed into, cell by cell, as in Excel.

Run all of sweep 2: `node scripts/control-sweep.mjs --round 2` (about two and a half hours). Part: `--round 2 --only "schedule card: camera,view card"`. Every try of this sweep: `sweep-2-run.md`.

## Coverage

1,590 tries over 79 surfaces; 556 of them issued the set and compared the PDF.

- The right panel on each of the 23 Sample School Sheets, on a new Sheet of each kind you can add (your own table, a wall layout and a panel layout you draw, a system diagram, LENS, paging and clock risers), on a locked G02 and C01, and on a locked C01 that is out of date (Update, Compare, Detach)
- Every schedule card at the bottom of the desk (16 schedules and your own table): Find, Full width, Print (where, Take off the set, columns, order, sort), Import and Export, the "…" menu, and the first row's cells
- The fill and outline color popovers, the fill type and hatch menu, the dock search strip (empty and typed), the Viewport, Title block and Move plan strips with Done and Lock plan, the Equipment Stencil, a part on a hand wall layout, a view's card on the desk (Name, Closet, Scale, Turn, Callout, Shape, Lock, Pan, layers, Delete), the note page picker, a custom table's row menu, the whole set's 23 page cards, split view panes, a Typical's editor with Import picture, the Issue dialog
- Run again from sweep 1, since their insides changed: page tabs (the card scrolls), the Stencil, Typicals, Closets and Notes panels, the right panel for a wall, a rectangle and the viewport, the wall tool, the main, Views and Place menus

## What was dead or wrong

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| Clear and Copy on a grid's right-click menu | Any schedule grid, right-click a cell | Clear empties the cell, Copy copies it | Nothing. A click on the menu lands outside the grid, and the grid had dropped its pick by then. A right-click on a cell outside the pick also left the old pick | Yes. The menu acts on what was picked when it opened, and a right-click picks the cell first, as Excel does (`484a313`) |
| Riser system boxes | Right panel on C01, and the Closets pane | Each box shows or hides a system on the riser | All seven always showed. On the Sample School, Intercom (it rides a reader door), Paging, LENS and Clock changed nothing on the desk or the PDF | Yes. Only the systems the riser draws on this job, and any hidden ones, are listed (`4520d12`) |
| A plan note's page number after Detach | Detach on C01 | B01's "See C01 for closets" stays | It printed "See the riser for closets": the note looked only for a riser Plot draws | Yes. A page you detached is still that page to a note (`1c2585b`) |
| Model on the camera table | Camera Schedule card, Model column | The typed model prints | It saved, but the printed Camera Schedule always took the Typical's part, so it showed nowhere | Yes. A typed Model prints as the Camera Part Number (`0837392`) |
| Print columns on an empty schedule | LENS, Paging Zone, Amplifier, Station and Clock cards on the Sample School | Ticking a column changes what prints | The schedule has no rows and prints nothing, so 14 column, order and sort controls did nothing | Yes. Its Print says it prints once it has a row, with Take off the set; the columns show when there is something to print (`b84d38d`) |
| Verkada bullet camera cable tags | Cable Schedule, Q1 detail | C-01-14 like every other camera | 310-01-14 to 310-01-16: Schneider's job number in the wiring's label | Yes, found by the slice 20 helper, fixed here (`c0f4e42`); checked in the issued PDF |
| CSV import message | Any schedule's Import | "Imported from rows.csv" | "Imported from Excel" | Yes, found by the slice 20 helper, fixed here (`c0f4e42`) |
| `?reset` on the test site | The test site | Starts over | Kept the whole set view and recent colors from before | Yes (`60073a2`) |

## Checked and not a bug

- **Lock, Unlock, Open the … Schedule, "N Devices home here"** and the other links on a page card change the job (a lock, the open schedule, the pick) but not the paper. Right.
- **Riser choices on a locked riser** save and turn the card's Update on; the paper waits for Update. That is what Lock is for.
- **Sort by a column already in order** (Device Name, Floor, From), **sort on a one-row or empty table**, **Navy when the outline is Navy**, **None when the fill is None**, **the Actions tab when it is open**: nothing to change.
- **Replace…** with a page of another size asks "Keep 3/64" = 1'-0"?" before it places the plan; the sweep stops at that question. Both answers place it (checked by hand).
- **A view's Closet set to None** keeps the view's name and only unlinks the closet. **Its layer boxes** hid nothing because the view the sweep drew held no Devices; the PDF honors them (`print-enlarged.ts`).
- **"11 kinds" on the Legend card** scrolls to the Legend rows already in view and flashes them; the sweep's screenshots skip the flash.
- **Export .xlsx** saves the copy the next Import compares against, and downloads the file.
- **Layer on a picked thing** changes where it lives, not how it looks (as in sweep 1).

## Owned by other helpers, not changed here

UI audit 10 owns the tab card, the mode strips and the dock search strip. Nothing in them was dead: every tab, Done, Lock plan, Actions, Blocks and Close search did what it says.

## What is left

- The sweep stops at a question a control asks (Replace's scale question, Delete's confirm). A next round could answer each one.
- A view's layer boxes need a view drawn over Devices to show on paper; the sweep's view is drawn over an empty corner.
- Typing in a grid cell uses generic words ("Test 1"); a cell that wants a real value (a Port, a date) refuses them, which counts as working.
