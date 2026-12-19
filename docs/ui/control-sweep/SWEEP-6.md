# Control sweep 6 (2026-10-13 to 10-14)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons.

## How it was checked

The whole sweep, rounds 1 to 8, on the built test site at 1440 x 900, in four parts one after another through the shared heavy-run slots: `node scripts/control-sweep.mjs --shard 1/4` … `--shard 4/4`, then `--merge 4`. Each part ran on a frozen copy of the site (`--site`), so a rebuild in the middle could not change what it tested. Part 1 ran on the branch as merged on 10-13 (rail follow-ups, PDF layers, Layers 2, hatch v2, UI audits 23 and 24). Parts 2 to 4 ran on a build with the fixes below; every surface a fix touched ran again on the fixed build, and the report keeps that run.

New in the runner:

- `--site <dir>` serves a frozen copy of the site.
- `--resume` goes on past a finished surface; `--retry-broken` goes back for tries a crash cut short. A finished surface's broken try now stays in the report (it vanished before, so a failed setup went unseen).
- **A watchdog on every try** (`control-sweep-dog.mjs`). Twice a page froze, its renderer busy for 15 minutes, and the part waited on it. A try past 6 minutes now logs where the page is stuck and closes it; the part goes on.
- A fresh job leaves the page on "Leave site?", so a save still pending from the last try no longer breaks the next one.

**Round 6** (`control-sweep-round6.mjs`) is sweep 5's leftovers and what landed by 10-07: Fillet and Chamfer on a Polyline's corner, Align by AL, the color popovers, Title block Expand, the Note: box, floors below grade, and each made page's More.

**Round 7** (`control-sweep-rail.mjs`) is the right rail's own doors: the Project window, More, Tool sets on the dock, and the front pages' list windows.

**Round 8** (`control-sweep-round8.mjs`) is what landed on 10-13:

- Hatch by H and by BH: a click inside a closed Rectangle makes one hatch region.
- Snap tracking and polar tracking, by F11, F10 and the strip's buttons: each turns on and back off.
- A Layer row's hover buttons (eye, lock, Don't print, and hide in one view only, on an added view): each press is kept in the job and a second press undoes it. The generic Layers panel pass never reached them: they only show on hover.
- A Layer row's More menu (colors, Rename, Select everything on it, Isolate, Move up and down, Delete).
- A schedule's Print menu on the Camera and Cable Schedules.
- A02's links into its Legend rows window.

Every try: `sweep-6-run.md`.

## Coverage

4,711 tries over 236 surfaces: 4,095 did what they say, 277 were grayed out where they should be, and the 339 left to look at are all in "Checked and not a bug" below. 104 tries are rounds 6 and 8's start-to-end checks.

- The top bar, page tabs, dock, every left panel, the right panel for each kind of thing you can pick and with each draw tool armed, every menu, context menu and dialog, the command line's every action, every page's right panel (locked, out of date, draft), every schedule card with real values, the whole set's page cards, and the views and turned views.
- Surfaces marked for paper issued the set before and after each change and compared the pages.

## What was dead or wrong

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| Fillet and Chamfer on a Polyline | F and CHA, then two sides of one Polyline or Rectangle | Rounds or cuts that corner, as AutoCAD does | "Click a Line": they took two Lines only (SWEEP-5's leftover) | Yes (10-07). The Shape stays one Polyline (`fillet-polyline.ts`, `fillet.ts`; test `control-sweep-6-corners.test.ts`) |
| Align by name | The command line | AL (AutoCAD's ALIGN) starts Align | No typed name (SWEEP-5's leftover) | Yes (10-07). AL and ALIGN (`tool-labels.ts`) |
| Align's eight buttons and the pills | The command bar after AL | Lines the picks up by the edge you press | Nothing: the dock slot's `data-edit-mode` caught every click | Yes (10-07, `edit-keys.ts`; test `control-sweep-6-align-bar.test.ts`) |
| Opening a schedule's table | Schedules panel, a page's link, More | The table opens | It opened after the page froze 6 to 15 s | Yes (10-07). Words measured in one pass: 0.8 s (`grid-measure.ts`; test `control-sweep-6-grid-measure.test.ts`) |
| Notes frame (N) | Dock Place menu | Takes you to the Sheet's Notes | "This Sheet already has Notes" only | Yes (10-07, `notes-goto.ts`; test `control-sweep-6-notes.test.ts`) |
| "12 kinds" (Symbols) | A02's right panel | Shows the Legend rows | Nothing you could see: the rail redesign moved the rows into a window, and the link flashed a row in the closed window. A double-click on a Legend name on the page did the same | Yes. The link opens the window that holds the row, then puts the row in focus (`page-go.ts`; round 8 checks "A02's links") |
| Search for a closet by its row's words | Ctrl K, the command line | Typing "IDF 1 (110)", as the row reads, lists it | Nothing: only the bare name matched | Yes. The row's words and the room number find it (`find-commands.ts`; test `control-sweep-6-find.test.ts`) |
| A Dimension's Text size | Right panel, a picked Dimension | The label grows or shrinks | Saved and printed, but the desk did not change: zoomed out, every size sat on one 9 px floor | Yes. The floor follows the size: 7 px at 6 pt, 9 px at 8 pt, 15.75 px at 14 pt; paper size when that reads (`dimension-svg.ts`; test `control-sweep-6-dimension-text.test.ts`) |
| Stroke weight and Dash | Right panel with Zone divider or Pathway armed | The next divider or route draws that way | Nothing: neither drawing takes a stroke | Yes. The panel says how they draw (`selection-panel.ts`; test `control-sweep-6-fixed-look.test.ts`) |
| Remove | Notes panel, EDC notes library | Removes the picked note | On Plot's own notes it pressed and only said "comes with Plot, so it stays" | Yes. Grayed out until you pick a note you saved, with a tip that says why (`notes-library-pane.ts`; test `control-sweep-6-notes-remove.test.ts`) |
| Six sweep setups | `control-sweep-*.mjs` | Reach their surface | The rail redesign moved Main closet, Duplicate sheet and the map's door; a frame pick has no Viewport card now; a G06 check counted sweep 4's 22 pages | Yes. Each opens More or the Place menu first; the Viewport setup checks the frame shows picked; G06 is checked by its page and list line |
| The sweep's runner | `control-sweep.mjs` | A part runs to its end | A frozen page held a part for 15 minutes; a resumed part dropped a finished surface's broken try | Yes. As above |

Rulings are dated in `docs/spec/v2/typicals-decisions.md` under Control sweep 6.

## Checked and works

- **Round 8**: H and BH each make one hatch region inside a Rectangle; F10, F11 and the strip's two tracking buttons turn on and back off; a Layer row's eye, lock, Don't print and view-only eye are each kept in the job and undone by a second press; every row of a Layer's More menu; the Camera and Cable Schedules' Print menus (Go to the page, Take off the set).
- **Rounds 6 and 7** on this build: Polyline corners, Align, the color popovers, the Note: box, Title block Expand, floors below grade, each made page's More, the Project window, More with nothing picked and with a camera, Tool sets, and the front pages' list windows.
- **The command line's every action**, run by its typed name, including the closets found by their row's words after the fix.
- **Schedule sorts** now change the paper for every column whose order differs (sweep 5 found them off paper).

## Checked and not a bug

- **Issue, then Cancel** (69 tries) and **Delete, then Cancel** (1) leave the job and the paper as they were. Right.
- **A pick that is already on** (10 tries): Color or Faded on an underlay already that way, For record On when it is on, Photo when the trace prints as a photo, the Actions tab when it is open, Whole set when it is picked. Nothing to change.
- **Layer on a picked thing** (77 unseen tries) changes where it lives, not how it looks, as in sweeps 1 to 4.
- **Off paper by design** (126 tries): Lock and Unlock, Group, Lock its Layer, Export .xlsx, links that open a table or a page (Cable Schedule, Own Sheet, Open the Cable Types table), Copy and Paste of a schedule onto itself, a closet picked for a layout with no gear, a sort on an empty table or one already in that order (the Patching Schedule's ports run in switch-port order already), and the cable length rounding (the Sample School draws no routes, so every length is an Estimate that rounds up to 5 ft; `control-sweep-3.test.ts` covers routed lengths).
- **Refused with words that say why** (56 tries): a schedule import of the sweep's generic file ("Plot can't find the Point Name column…"), a cell value the column does not take ("No panel has the tag IC-1-01…", "Cable A4 is already in this Project"), Group and Ungroup with nothing picked.

## Owned by other helpers, not changed here

The right rail helper owns the rail, its windows and More; the fix here is in `page-go.ts`, which opens whatever window holds a field. The handles helper owns the handles, zoom and pin; no handle code changed. Bug hunt 23, UI audits 23 and 24, and the hatch, Layers 2 and PDF layers slices own their own files; this sweep only used them.

## What is left

- **Part 1 ran on the build before the fixes.** None of its findings needed a fix, so it was not run again.
- **Two frozen pages** (a door's surface and a line tool's, 15 minutes each, renderer busy) did not happen again on the same steps; a page that froze under load could not be repeated alone. The watchdog now logs where a frozen page is stuck. If it logs a stack in a later sweep, that is the lead.
- **Each draw tool's setup takes about 37 s** on this machine (draw a room, a door, pick it). The sweep is about six hours in four parts.
