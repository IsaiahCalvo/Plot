# Plot design critique, eighth pass — 2026-09-29

**Target:** branch `claude/gallant-brahmagupta-12ilw6` at `f96c809` (the seventh review's leftovers
merged: Web Locks, Find over rooms, the vertex menu, the revisions list, the Zone divider), plus the
owner's two decisions (tag numbers, Excel Location) built first on this branch. Dev server on port 5988
with `PLOT_JOBS_ROOT` pointed at a fresh temp folder. One job was made through the app from nothing:
**Maple Street School**, a colour architect's sheet (`A-101`, drawn at 1/8" and placed at 3/32"), walls
round the shell, seven Zone dividers splitting it into eight named rooms, 32 cameras, a card reader and
door contact, WAPs, a switch, an intercom and an access panel; a polyline cable run and a rectangle; three
Notes and a Marker; a filled title block with two revisions; Camera and Patching Schedules typed, pasted
from Excel, exported and imported back as `.xlsx`; Put on Sheets; an aerial on B02; B01 duplicated to
floor 2 (B03); Issue. Also **Keyboard Job** made with the keyboard only. Headless Chromium 141 at
1440 × 900 and 1024 × 768, a touch context at 390 × 844 2x, and a keyboard-only pass. The issued PDF
was read with pdf.js (page sizes, text, image count) and rendered page by page in the browser.
Screenshots are in `r8/`: `01`–`59` before the fixes, `60`–`78` after.

**Scoring:** Nielsen's ten heuristics, 0 to 4, as in passes one to seven (18, 28, 30, 31, 32, 31 → 36,
31 → 37).

---

## The short answer for Isaiah

The two decisions you made work in the app: after an Excel file brought in C-1-99 the next camera was
C-1-100 (`21`), and the Location column went out to Excel as the room and came back without turning the
rooms into typed text (`20`, `26`).

Four things were wrong on a real job, and two of them printed:

1. **Zones covered the architect's plan.** Once the rooms were zoned, every room was a flat beige: the
   colour fills, the room names and the walls of the architect's sheet were gone, on screen and on the
   issued PDF (`15`, `48-issued-p1`).
2. **"Security Cameras & Access Control" printed over the next box** in the title block. The Issue
   dialog even said so (`46`, `48-issued-tb-p1`).
3. **Shift and a click did not add a camera to the pick.** It replaced it, so picking three cameras to
   delete took a marquee.
4. **A click on a camera while placing ended placing without a word.** Five of twenty cameras in a
   loop were lost; the clicks after it picked instead of dropping.

All four are fixed, with the rest listed below. The score goes from **30 to 37 of 40**.

## The ten worst problems found

1. **P1.** A Zone's fill is an opaque pale solid: the colour plan under it disappears on the desk and on
   the issued PDF (`14`, `15`, `48-issued-p1`).
2. **P1.** The firm's usual Systems Description ("Security Cameras & Access Control") prints over the
   rule into Drawing Size; Issue warns and prints it anyway (`46`, `48-issued-tb-p1`).
3. **P1.** Shift + click replaces the pick instead of adding to it; every CAD, Visio and Rayon user
   reaches for it first.
4. **P1.** A click on an existing Device while placing picks it and ends Loop; the next clicks pick
   instead of dropping (`17`: 15 of 20 dropped).
5. **P1.** Patching Sheets go stale: Duplicate Sheet added 28 IP Devices and PS01–PS02 stayed as they
   were; the next unrelated edit (moving a Sheet) added PS03 inside its own undo step, and the titles
   still read "1 of 2" on a set of three (`41`, `43`).
6. **P2.** The Patching Sheet on the desk shows "B01" in Location where the grid and the issued PDF show
   the room (`29`).
7. **P2.** Issue prints 10.20.1.300 (red in the grid) on the installer's sheet without a word (`46`).
8. **P2.** Every dock menu covers the "Editing Viewport" bar and its Done, at 1024 and at 1440
   (`52-flyout-over-bar-*`).
9. **P2.** At 1024, a Block armed from the Stencil leaves the Stencil laid over the plan's left third, so
   a click there lands on the panel, not the plan.
10. **P2.** The phone's Tools drawer has no Wall, Opening, Zone or Zone divider (`56`); a dragged Marker
    runs past the frame until it is dropped.

---
## Design health score

| # | Heuristic | 1st | 2nd | 3rd | 4th | 5th | 6th | 7th | Now | Key issue |
|---|-----------|-----|-----|-----|-----|-----|-----|-----|-----|-----------|
| 1 | Visibility of system status | 2 | 3 | 3 | 3 | 3 | 4 | 4 | 3 | PS01 on the desk says B01 where the grid says the room; Patching Sheets lag the Devices (`29`, `41`). |
| 2 | Match system / real world | 2 | 3 | 3 | 3 | 3 | 3 | 4 | 3 | Zones hide the architect's plan the contractor is working from (`15`). |
| 3 | User control and freedom | 2 | 3 | 3 | 3 | 4 | 4 | 4 | 3 | No Shift + click; a click on a Device ends placing; menus cover the bar's Done (`52`). |
| 4 | Consistency and standards | 1 | 3 | 3 | 3 | 3 | 4 | 4 | 3 | The tab strip's + adds at once, the Sheets panel's + asks; "Rename Zone" eight times over (`16`). |
| 5 | Error prevention | 1 | 2 | 3 | 2 | 3 | 3 | 3 | 2 | A bad IP issues silently; five cameras lost in a loop; stale PS titles. |
| 6 | Recognition rather than recall | 2 | 3 | 3 | 4 | 4 | 4 | 4 | 4 | Unchanged: shortcut sheet, command line, the schedule's help line. |
| 7 | Flexibility and efficiency | 3 | 3 | 4 | 4 | 4 | 4 | 4 | 3 | No additive pick; at 1024 the Stencil stays over the plan while placing. |
| 8 | Aesthetic and minimalist design | 1 | 3 | 3 | 3 | 3 | 3 | 3 | 2 | Beige slabs over a colour plan; title text over a rule (`48-issued-*`). |
| 9 | Error recovery | 2 | 3 | 3 | 3 | 2 | 4 | 4 | 4 | Every edit walked came back with Ctrl Z, reload mid-edit kept the nudge. |
| 10 | Help and documentation | 2 | 2 | 2 | 3 | 3 | 3 | 3 | 3 | Unchanged. |
| **Total** | | **18** | **28** | **30** | **31** | **32** | **36** | **37** | **30/40** | **Good, not mint:** the job gets done, but the zoned plan and the paper are wrong. |

---
## Verification: the owner's decisions and the seventh review's leftovers

| Item | Verdict | What the walk showed |
|---|---|---|
| Tags after C-1-99 run C-1-100 | Pass | Imported C-1-99 from Excel; the place bar said "next C-1-100" and the drop was C-1-100 (`21`); a Duplicate onto floor 2 renumbered from C-2-01; C-1-101–104 on the aerial. A tag typed in a Schedule ("C-1-07") used to be given a twin by the next drop; it now counts. |
| Excel Location is the room | Pass | Camera and Patching exports wrote "Classroom 102", "Library 103"…; re-imported unchanged they stayed automatic; "Server Room" and "IDF Closet" came back typed; the job-folder workbook carries the rooms too. |
| Viewport bar under a dock menu | Fail (fixed) | Six of seven menus at 1440 and all seven at 1024 covered the bar (`52-*`). |
| Marker drag at the frame | Fail (fixed) | The Marker ran to the Sheet's edge and jumped back on the drop. |
| Phone Elements | Fail (fixed) | Select, Measure, Cloud, Text box, Callout, Pen, Line, Erase only (`56`). |
| Web Lock, two tabs | Pass | Second tab read-only with Take over; Wall off there; Take over hands the job across (`75`, `76`). |
| Vertex menu | Pass | Right-click on a bend: Delete point, Straighten; one undo step named "Delete point" (`35-vertex-point-menu`). |
| Revisions list | Pass | Add revision twice, numbered 0 and 1 with today's date; printed in the strip (`31`, `48-issued-p1`). |
| Find over rooms | Pass | "gym" found the cameras whose Location is the Gym Zone; "server room" the typed ones; "10.20.1.13" an IP (`44`). |

## What was walked

| Area | Result | Detail |
|---|---|---|
| Create a job | Pass | Empty folder refused in words; the new job opens on B01 with "place the floor plan" (`02`, `03`). |
| Colour plan and scale | Pass | The plan's 1/8" note read; 3/32" offered and printed; Colour kept the fills (`04`–`06`). |
| Aerial | Pass | Placed on B02 in colour; cameras on the roof and lot; the Unplaced C-1-99 dragged out of the well onto it (`38`, `39`). |
| Walls, Zones, Zone divider | Fail before fixes | Walls round the shell, one Zone, seven dividers each splitting a room with its name ready to type (`13`, `14`); eight renames. The Zones then hid the plan (finding 1). A one-click Zone did not offer its name the way a split does. |
| Location in the schedules | Pass | Every camera showed the Zone it sits in; the corridor cameras "Corridor"; a camera moved across a divider changed room. Automatic and typed Locations looked the same. |
| Devices | Partly | Loop placing at 320% in the Viewport kept its zoom through Esc (round 7 holds). A click on a Device ended the loop (finding 4); no Shift + click (finding 3). Delete asks Renumber or Leave a gap once. |
| Shapes and vertex edits | Pass | Polyline and rectangle; W,H and Length in feet; a bend dragged, undone, redone ("Edit vertex"); the grip menu's Delete point (`34`, `35`). |
| Camera Schedule | Pass | Export, edit in Excel (a room, a two-line Description, a Model, a new C-1-99), import: "Updated 3 Devices, added 1 Unplaced" (`20`). |
| Patching Schedule | Partly | Typed IP, mask, gateway, MAC by keyboard; a 4 × 5 paste; 10.20.1.300 and "camera five" marked red with the reason (`23`–`25`). At 1440 the narrow card hid IP to MAC past its edge. Import with a cover row, a lower-case tag and a new SW-1-02 went through (`26`). History read "Edit a Patching cell". |
| Put on Sheets | Partly | PS01, PS02 and a "Go to PS01" toast (`27`). PS01 on the desk printed B01 for Location (finding 6); the Sheets lagged the Devices (finding 5). |
| Notes and Marker | Pass, polish | Three notes typed in a row; the frame took the clear top right, but is 7.6 in tall for three lines. Place marker marked note 1, not the note just typed (`32`, `33`). |
| Title block and revisions | Fail before fixes | Fields by Tab and Enter; two revisions; the Systems Description too long (finding 2) (`31`, `48-issued-tb-p1`). |
| Sheets | Partly | Duplicate to floor 2 (tags C-2-xx, network facts left behind by default), Alt ↑ with undo and redo, Delete with its question (`40`–`43`). The tab strip's + made B02 at floor 1 without asking. |
| Find | Pass | Tags, rooms, typed text, IPs and notes; Enter opens the Device (`44`, `45`). |
| Issue PDF | Fail before fixes | pdf.js: 6 pages, each 36.00 × 24.00 in; the colour plan as vector, the aerial as one image; the Patching table prints rooms and "Library stacks looking north" on one line. Findings 1, 2 and 7 on paper. |
| Move plan and Lock plan | Pass | Everything moved 1.33 in together; with Lock plan only the work moved; each one step (`49`, `50`). |
| Two tabs | Pass | Read-only second tab, Take over, the first tab told why (`75`, `76`). |
| Reload mid-edit | Pass | Five arrow nudges and an immediate reload: "Leave site?", and the file had all five. |
| Bad input | Pass | Floor "abc" and "0", symbols −1 and 12 in, tags 999 pt, a blank Project name: each refused in words with the old value kept. |
| 1024 wide | Partly | No page scroll; flyouts and cards fit; menus over the bar (finding 8); the Stencil over the plan while placing (finding 9) (`51`–`54`). |
| Phone 390 | Partly | Device card with IP and room; no Elements in Tools (finding 10) (`55`–`57`). |
| Keyboard only | Pass, polish | New Project, "/" to the Stencil, Enter arms, arrows and Enter drop C-1-01 and C-1-02, W Enter arms Wall, F11, Ctrl P, Esc (`58`). The landing page's first Tab stop was the page itself. |

---
## Findings, worst first

P0 blocks the task, P1 causes real confusion, lost work or a bad deliverable, P2 is an annoyance, P3
is polish. No P0 was found.

### 1. P1. Zones hide the plan
- **Did.** Zoned the eight rooms of the colour A-101 with Walls and Zone dividers.
- **Saw.** Every room a flat beige; the architect's room colours, CLASSROOM/LIBRARY labels and walls gone,
  on the desk at every zoom and on the issued page (`15`, `48-issued-p1`).
- **Why.** A Zone's fill was "a pale solid of the zone colour, so print needs no transparency"
  (`wall-scene.ts`): opaque by design, which only works on white paper.
- **Reference.** Rayon and Bluebeam lay rooms over the plan as a translucent tint.

### 2. P1. The Systems Description prints over its rule
- **Did.** Typed "Security Cameras & Access Control".
- **Saw.** "Too long for its box even at 70%"; printed on two lines at 70%, "Control" across the rule
  into Drawing Size (`48-issued-tb-p1`).
- **Why.** The box is one line tall; the fit stopped at 70% on one line and never tried two smaller ones.

### 3. P1. No Shift + click
- Shift + click on a second camera left only the second one picked. A marquee with Shift adds, a click
  did not.

### 4. P1. A click on a Device ends placing
- In Loop, the click that landed on WAP-1-01 picked it; placing ended silently and the next four clicks
  picked or did nothing. Visio's stamp and Rayon's Loop drop on any click.

### 5. P1. Patching Sheets lag the Devices
- Duplicate Sheet (28 new IP Devices), an Excel import of new rows: PS01–PS02 unchanged. The next Sheet
  move made PS03 inside "Move Sheet". The PS titles read "1 of 2" on a set of three.

### 6. P2. PS01 on the desk prints the Sheet number for Location
- The grid and the issued PDF show the room; the desk's table showed "B01" (`29`).

### 7. P2. Issue prints an impossible IP without a word
- Issue listed the title block overflow but not 10.20.1.300, red in the grid (`46`).

### 8. P2. Dock menus cover the Viewport bar
- Every group menu floats 11 px over the dock, which is where the blue bar and its Done sit (`52-*`).

### 9. P2. At 1024 the Stencil stays over the plan while placing
- Arming Camera from the Stencil laid over the canvas left it open; the plan's left third was under it.

### 10. P2. Phone Tools and the Marker drag
- No Elements on the phone (`56`). A Marker dragged toward the edge ran past it and jumped back on drop.

### 11. P3. Smaller things
- **History** "Rename Zone" ×8 without which; "Edit a Patching cell" for an IP (`16`).
- **A one-click Zone** does not offer its name; a divider's split does.
- **Place marker** marks note 1 after he typed note 3 and pressed Esc.
- **The tab strip's +** adds at floor 1 at once; the Sheets panel's + asks Section, floor and title.
- **An automatic Location** looks exactly like a typed one in the grid.
- **The Patching card** at 1440 hides IP, mask, gateway and MAC past its edge, with no sign.
- **The landing page** is its own first Tab stop.
- **A Zone's name** prints on top of the architect's room label at the room's middle (`74-after-issued-plan-p1`).
- **Every tag and Zone name is in the PDF's text twice** (the white halo is a second text run), so Find in
  a PDF viewer finds each twice.
- **Fit Sheet (Ctrl 0) on a Patching Sheet** zooms to the table's top-left corner, not the page.
- **The Notes frame** is 7.6 in tall for three one-line notes.
- **Duplicate Sheet** copies a typed Location ("Server Room") onto floor 2.

## Hand-built pieces a permissive library or the platform would do better

| Piece | Now | Better | Verdict |
|---|---|---|---|
| Zone fill over the plan | An opaque tint so "print needs no transparency" | PDF fill alpha (`/ca`), which pdf-lib's writer already emits for other fills here, and SVG `fill-opacity` | **Used.** Same 12% of the colour on screen and paper. CSS `mix-blend-mode` was tried first and did nothing: the Shape layer is its own stacking context. |
| Network cell checks | Two regexes (`schedule-link.ts`) | ipaddr.js (MIT) | **Still later**, when IPv6 or CIDR comes; Issue now reads the same checks. |
| Tag numbering | `max + 1` over the Devices' sequence numbers | — | **Keep ours.** It now also reads the number in a tag typed by hand. |
| Title block fit | One line, 100% to 70% | AutoCAD Fit text / Bluebeam text box shrink and wrap | **Stole the model:** one line to 70%, then two lines to 60% when the box has the height. |

---
## Fixed

Every fix was walked again on the same Maple Street School job after the dev server restarted (its
watcher ignores `.claude/**` worktrees), with after-screenshots `60`–`78`. Tests:
`test/review8-decisions.test.ts` (the two owner decisions, both directions, and the job-folder workbook),
`test/critique-8.test.ts` (Zone alpha on screen and in the PDF, the two-line Systems Description,
Patching Sheets in step with their titles, Issue's network list, phone Elements, the grid's automatic
Locations, History names) and `test/critique-8-walk.test.ts` (two browser walks: placing over a Device,
Shift + click, menus clear of the bar at 1024; a Marker held at the frame). `npx tsc` and the full
`npx vitest run` pass twice in a row: 96 files, 878 tests.

| Finding | Now | What changed, and what the re-walk showed |
|---|---|---|
| 1 Zones hide the plan (P1) | Fixed | The fill is the Zone's colour at 12% (`ZONE_TINT_ALPHA`): `fill-opacity` on the desk, a fill-alpha state in the PDF (`wall-svg.ts`, `print-walls.ts`). On white paper it is the tint it was. The room colours, labels and walls read through at 320% and on the issued page (`60`, `74-after-issued-plan-p1`). |
| 2 Systems Description over its rule (P1) | Fixed | A fixed box with room for two lines takes them, down to 60%, before it reports an overflow (`title-block-fit.ts`); the panel says which it did. "Security Cameras & Access Control" now prints whole at 62% inside its box, and Issue has nothing to warn (`62`, `74-after-issued-tb-p1`). |
| 3 No Shift + click (P1) | Fixed | Shift and a click adds a Device or Shape to the pick or takes it out (`desk-tools.ts`); it never starts a drag. "Selection 2 Devices" (`61`). |
| 4 A click on a Device ends placing (P1) | Fixed | The click drops the next Device, as a stamp does; the loop goes on. Walked: C-1-105 on top of C-1-10, then C-1-106 beside it; two undos took both back. |
| 5 Patching Sheets lag (P1) | Fixed | Every action that changes the Devices keeps the Patching Sheets in step inside the same step (`patchingInStep`, `model.ts`); titles Plot wrote follow the count ("1 of 3"), one he typed stays. |
| 6 PS01 prints B01 (P2) | Fixed | The desk's Patching table fills blank Locations from the Zones and the plan's labels, as the grid and the PDF do; the room reader runs on a Patching Sheet too (`63`). |
| 7 Issue prints a bad IP (P2) | Fixed | The Issue dialog lists impossible IPs, masks, gateways and MACs and repeated IPs on the Patching Sheets it prints, five at most, each with Show me, which opens the Patching Schedule on that row (`64`, `65`). |
| 8 Menus over the Viewport bar (P2) | Fixed | A dock menu opening while the blue bar is up lifts itself clear of it (`clearOfEditBar`, `flyouts.ts`); all seven groups at 1024 and 1440 (`66-*`). |
| 9 Stencil over the plan at 1024 (P2) | Fixed | Arming a Block shuts the Stencil when it is laid over the canvas, as it already shut the phone's drawer. |
| 10 Phone Elements and Marker drag (P2) | Fixed | The Tools drawer has an Elements group (Wall, Opening, Zone, Zone divider); a wall drawn by taps on the phone (`70`, `71`). A dragged Marker stops at the frame's edge while it moves, as a Device does (`67-*`). |

### Smaller things (finding 11)

| Item | Now | Detail |
|---|---|---|
| History names | Fixed | "Rename Zone: Gym 110A", "Edit C-1-05: IP". |
| One-click Zone name | Fixed | In Once, a new Zone is picked with its name selected, as after a split. |
| Place marker note | Fixed | Marks the note last picked or typed in when nothing is picked. |
| Tab strip + | Fixed | Opens the same Add a Sheet card as the Sheets panel's +, floor already one above the highest (`68`). |
| Automatic Location | Fixed | Reads muted in the grid with a tip, "The room on the plan. Type to set your own." (`69`). |
| Patching card width | Fixed | Opens full width until he picks the narrow card; every column shows at 1440 (`78`). |
| Landing Tab stop | Fixed | Tab starts at Open…, then New Project, then the job list (`77`). |
| Zone name over the architect's label | Fixed (round 9) | The PDF plan's text layer (pdf.js, the same layer Locations read) is read once per page: in the browser for the desk, with pdf.js's legacy build in Node for Issue. When the tag's usual spot would print over any of the plan's words, it moves to the nearest clear spot inside the room; when the plan's label already says the Zone's name ("CONFERENCE 110" for "Conference 110", in one run or two), the tag is hidden. Desk and paper place it from the same words (`plan-text.ts`, `plan-text-read.ts`; `round-9/desk-1440-02`, `issue-04-paper-rooms-1440`). |
| Tags twice in the PDF's text | Fixed (round 9) | The halo run prints in its own Helvetica faces (H1, H2) whose ToUnicode reads every code as U+200B, a format mark pdf.js drops, and it is marked `/Artifact`. pdf.js `getTextContent` on the issued set finds each tag, Zone name and Dimension once; the white halo still prints (`round-9-pdf-text.test.ts`, `walk-issue.mjs`). |
| Fit Sheet on a Patching Sheet | Fixed (round 9) | Ctrl 0 and the phone's Fit Sheet show the whole page on PS01, like every other Sheet; a Patching Sheet also opens at the whole page (`round-9/desk-1440-03`, `keys-1440-04`, `phone-390-03`). |
| Notes frame height | Fixed (round 9) | The frame is as tall as its notes (never under 1.6 in), measured at the desk's largest note type so nothing scrolls at any zoom; it grows as notes are added or typed longer and shrinks when they go, one undo step with the note. It stays inside the drawing area, clear of the title block; in the lower half it keeps its foot and grows upward. A height he drags is kept and only grows. Old files at a height Plot picked (7.6 in) open fitted (`notes-fit.ts`; three notes now 2.13 in, `round-9/desk-1440-05`, `old-1024-01`). |
| Duplicate copies a typed Location | Fixed (round 9) | The copies drop a typed Location; their room comes from the Zones (or the plan's labels) on the new Sheet and stays automatic. Model, mount height, door and hardware still carry (`round-9-duplicate-location.test.ts`, `round-9/issue-02-patching-after-duplicate-1440`). |
| Deleting the highest tag frees its number | Fixed (round 9) | The .plt keeps `tagCounters`, the highest number ever given per Series and floor. Deleting C-1-106 leaves it at 106, so the next drop is C-1-107, in either delete mode (Renumber closes gaps among the tags that remain; the top number stays retired). Excel rows, copies and hand-typed tags raise it; nothing lowers it. An old file is seeded from its highest tag on open. Undo and redo restore it exactly, since it lives in the document snapshot (`tag-counters.ts`, `round-9-tag-counter.test.ts`; walked with undo, redo and reload at 1440, 1024 and by keyboard). |

## Score after the fixes

| # | Heuristic | Before | After | Why |
|---|-----------|--------|-------|-----|
| 1 | Visibility of system status | 3 | 4 | The desk's Patching Sheet, the grid and the paper agree; Issue says what it would print wrong. |
| 2 | Match system / real world | 3 | 4 | The architect's plan stays readable under the rooms. |
| 3 | User control and freedom | 3 | 4 | Shift + click, a loop that keeps looping, Done never under a menu. |
| 4 | Consistency and standards | 3 | 4 | One Add a Sheet; History names its subject. |
| 5 | Error prevention | 2 | 3 | Bad IPs caught before Issue; Patching Sheets never lag. Deleting the top tag still frees its number. |
| 6 | Recognition rather than recall | 4 | 4 | Unchanged. |
| 7 | Flexibility and efficiency | 3 | 4 | Additive picks; the 1024 Stencil gets out of the way. |
| 8 | Aesthetic and minimalist design | 2 | 3 | The paper is clean again; Zone names still sit on the architect's labels. |
| 9 | Error recovery | 4 | 4 | Unchanged. |
| 10 | Help and documentation | 3 | 3 | Unchanged. |
| **Total** | | **30** | **37/40** | **Excellent.** A whole job, screen and paper agree; what is left is polish and one owner decision. |

---
## Round 9: the leftovers

Every item left Open or Owner above is now fixed on this branch. Tests: `test/round-9-tag-counter.test.ts`,
`test/round-9-zone-tags.test.ts`, `test/round-9-pdf-text.test.ts`, `test/round-9-notes-fit.test.ts`,
`test/round-9-duplicate-location.test.ts`. Walks: `docs/ui/build-v3/round-9/run-all.mjs` (desk at 1440 and 1024,
Issue with pdf.js at 1440 and 1024, an old .plt at 1024, a 390 touch phone, keyboard only), each trying undo and
redo straight after, a reload, and a file from before the counter; screenshots beside it.
