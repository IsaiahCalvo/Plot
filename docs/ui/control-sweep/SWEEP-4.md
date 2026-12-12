# Control sweep 4 (2026-10-07)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons.

## How it was checked

`scripts/control-sweep.mjs --round 4`, on the built test site at 1440 x 900. Sweep 4 goes where sweeps 1 to 3 never went, and every try checks a real effect: the page, the saved job, or the issued PDF.

- **Paper checks compare words and marks, not commands** (`scripts/lib/control-sweep-geometry.mjs`). Each issued page is read as a bag of words with where each sits, and a sorted bag of marks: every path's outline in page points with its fill, stroke, width and dash, every image's place and size, every run of text's color. A page whose drawing commands only came in another order is the same page. Sweep 3's Intercoms case now reads right: hiding Intercoms in a view changes B01's words and nothing else; pages 6, 10, 11, 16, 19, 21, 22 and 23 drew the same marks in another order.
- **The date filter no longer eats tags.** Sweeps 2 and 3 dropped any "1-01" or "3/64" from the words before comparing, to skip the issue date. That also dropped every Device tag, scale and size, so a renamed tag read as no change on paper. Now only a real date (10/07/26) or time (9:05 AM) is dropped. Test: `test/control-sweep-4-paper.test.ts`.
- **Checks that do what he does, start to end** (`control-sweep-r4-*.mjs`): each says what should happen and reads the result from the saved job or the PDF.
- **Every action the command line has.** The list is read off the page (every two-letter start), 128 actions. Each runs on a fresh job, with a Device picked on B01, and is checked for what its name promises: a tool is armed (the dock gives way to its command bar), a panel opens, Issue opens its dialog, anything else changes the screen or the job.
- **Every dock draw tool, drawn and issued.** Each tool is used the way he draws with it on B01 (clicks, Enter, typed words, or a drag for Pen and Freehand), then the job and B01's printed page are compared with a fresh issue.

Run it: `node scripts/control-sweep.mjs --round 4`. Under the load this machine had, it ran in two halves:

- `node scripts/control-sweep.mjs --round 4 --only "right panel on paper,popover,hatch,context menu,selection bar"`
- `node scripts/control-sweep.mjs --round 4 --only "schedule card: demo,left panel on paper,every done,command line,dock draw tools,start to end"`

`--dry` sets each surface up and lists its controls without pressing them, to check the setups. Every try: `sweep-4-run.md`.

## Coverage

668 tries over 41 surfaces; 298 of them issued the set and compared the PDF. 597 did what they say; 34 were off (greyed out) where they were tried.

- **The Style rows on paper** for a picked wall, door, zone, line, arrow, polyline, rectangle, circle, cloud, dimension, text, callout, Device and several Devices (sweep 1 pressed them without a PDF), and the fill and outline color popovers and the fill type and hatch menu on a wall and a circle (sweep 2 tried a rectangle's).
- **Context menus never opened before**: a rectangle, a door, a text box, several Devices, and a locked G04's page tab. The Device menu ran again for its new Status rows.
- **The selection bar** on a Device, several Devices, a wall, a rectangle, a door and a text box, and its Status… menu on one and on several Devices.
- **The Demolition List card**, with a Device set to Remove so it has a row.
- **The Sheets, Layers and Schedules panels**, issued and compared.
- **Every Done**: Viewport, Title block, Move plan, a polyline's command bar, the place bar, Renumber, a Typical's terminal editor, a closet's card. Each checks the mode closed and kept what he did in it.
- **128 command-line actions** and **19 dock draw tools**, as above.
- **Start to end** (12): Status Remove and Existing, the key plan, a view's Box and Cloud callout, Lock, Update and Compare on G04, a renamed tab and a Sheet taken out of the set on the Drawing List, every page the note picker offers (41), and a block found in the dock search.

## What was dead or wrong

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| Outline dash | Right panel, a picked wall | Dashed or Dash-dot dashes the wall | It saved, but the wall drew solid on the desk and in the PDF | Yes. A dashed wall strokes its own faces dashed, as each face already took its own wall's weight (`wall-scene.ts`, `wall-svg.ts`, `print-walls.ts`; test `control-sweep-4.test.ts`) |
| Outline color | Right panel and color popover, a picked wall | That wall takes the color | Every wall printed in the architecture's gray whatever was picked (13 colors offpaper), and on the desk a color on the first wall drawn recolored the whole room | Yes. Each face takes its own wall's color; a wall left at the default still prints gray (same files and test; ruling in `typicals-decisions.md`) |
| Move earlier, Move later, Section | A schedule, riser or detail Sheet's page tab menu | Moves the Sheet, or is greyed out | All three were offered and each was refused: "A schedule's Sheets stay together…" | Yes. They are greyed out on a Sheet Plot keeps in place, and the menu says why (`sheet-actions.ts` `sheetMoveRefusal`, `sheet-menu.ts`; test `control-sweep-4.test.ts`) |
| The Demolition List's count | Schedules panel and its card | "0 Devices to remove" | "0 Device to removes", and "No Device to removes yet." on its empty page | Yes. A unit's first word takes the s (`tables/spec.ts` `many`; test `control-sweep-4.test.ts`) |
| The paper check itself | `control-sweep-pdf.mjs` | A renamed tag or a new line weight counts as a change on paper | The date filter wiped every "1-01" and "3/64", and line widths were read to half a point, so a tag rename or 0.008 against 0.010 in read as no change | Yes. Only real dates and times drop; widths read to a hundredth of a point (test `control-sweep-4-paper.test.ts`) |
| `control-sweep-3.test.ts` | Full test run | Passes | Timed out at 5 s on a busy machine (it lays the Cable Schedule out four times) | Yes. It has 60 s |

## Checked and works

- **Every Done** closes its mode and keeps what was done in it: a moved Device, a typed title block field, a moved plan (Move plan goes back to Viewport mode, by design), a three-point polyline, a placed block, three Devices renumbered in click order, a closet's rack pick. The terminal editor leaves the Typical as it was.
- **Every command-line action** does what its name says: 117 of 128; the other 11 are greyed out where they were tried (Paste with nothing copied, Next page outside the whole set). A draw or modify tool armed from the command line swaps the dock for its command bar.
- **Every dock draw tool** draws a thing the job keeps and B01 prints, Pen and Freehand by a drag.
- **Device status.** Status… Remove on the selection bar prints the demolition X on B01 and lists the Device on G07, the Demolition List. Existing on the right panel prints the screened E and "(Existing)" on its schedule.
- **Key plan.** Duplicating B01 onto Floor 1 prints KEY PLAN on both plans.
- **A view's callout.** Box and Cloud each draw on B01 with the view's tag.
- **A locked G04.** After C-1-01 moves, G04 prints as locked and offers Update; Update prints the new length; Compare clouds 17 marks.
- **The Drawing List** prints a tab renamed by double-click, and drops G06 when it leaves the set (22 pages).
- **The note picker.** All 41 pages it offers print their numbers, never a {sheet:…} code.
- **The dock search's Blocks tab** finds "Camera" and places it.
- **Every Style row** on the shapes above reaches paper: weights, dashes, colors, fills, hatches, arrowheads, borders, text backgrounds, a cloud's revision number, a door's width, side and hinge, a zone's name and number, a Device's Location and Status, and Align and Distribute on several Devices.

## Checked and not a bug

- **Picks that are already on**: Gray fill on a wall (the default poche is that gray), Solid on a wall, None on a circle, Navy outline on a circle, New on a Device that is New. Nothing to change.
- **Group and Lock its Layer** on a context menu change the job, not the paper. Right.
- **Layer on a zone** changes where it lives, not how it looks (as in sweeps 1 and 3).
- **Text size on a dimension** reaches paper; at the fit zoom the desk holds the words at its 9 px floor (sweep 1).
- **Sort on the Demolition List** with one row, **Export .xlsx** (saves the copy the next Import compares against), and **Import** with the sweep's own file ("Plot can't find the Device Name column"): as in sweep 3.
- **Add a Layer** (an empty Layer) and **Show Coverage** (the Sample School's cameras draw no coverage) leave the paper as it was.
- **Delete, then Cancel** on the selection bar leaves the Device; only the question's focus mark moves.

## Owned by other helpers, not changed here

UI audit round 17 owns the bad Termination Enclosure name in the Access grid, the fire alarm clash warning's Show me and the view card's layer list; this sweep did not touch them (the view card now lists a view's own Layers and folds the rest under "Show all"). Bug hunt 15 owns the campus and healthcare jobs; the sweep ran on the Sample School only.

## What is left

- **A view added on a plan has no right-click menu.** A right-click on it does nothing; the main Viewport and every Shape have one. Not a dead button, but the one picked thing without a menu.
- **The sweep needs about 2 hours 30 minutes** on this machine, more than one background run may take. Run it in the two halves above; two browsers at once ran it out of memory, which the sweep now survives by starting a new page.
- **Modify tools** (Trim, Offset, Fillet and the rest) were checked from the command line as armed, not used end to end on a drawing.
