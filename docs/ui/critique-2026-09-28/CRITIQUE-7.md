# Plot design critique, seventh pass — 2026-09-29

**Target:** branch `claude/gallant-brahmagupta-12ilw6` at `783f46e` (round 7 merged: dock flyouts on
Floating UI, the two-line Description, the Notes frame in empty paper, read-only fields, the one
keymap, and pdf-lib writing the Issue PDF). Dev server on port 5961 with `PLOT_JOBS_ROOT` pointed at a
fresh temp folder. Every job was made through the app: **Maple Street School** (a colour architect's
sheet, `A-101`, drawn at 1/8" and placed at 3/32"; an aerial on B02; 23 cameras, card readers, WAPs, a
switch; a Wall with a Door, a Dimension, a polyline cable run and a rectangle; three Notes; a filled
title block with a revision; Camera and Patching Schedules typed, pasted from Excel and imported from an
`.xlsx`; two Patching Sheets), **Maple Gym Addition** in the same job folder, and the round-7 walk's own
job. Headless Chromium 141 over CDP at 1440 × 900 and 1024 × 768, a touch context at 390 × 844 2x,
and a keyboard-only pass. The issued PDF was read with pdf.js (page sizes, text, image count) and
rendered page by page. Round 7's own walk (`scripts/round7-walk.mjs`) passed 54 of 54 before this
review started. Screenshots are in `r7/`; `01`–`53` are before the fixes, `60`–`68` after.

**Scoring:** Nielsen's ten heuristics, 0 to 4, as in passes one to six (18, 28, 30, 31, 32, 31 → 36).

---

## The short answer for Isaiah

Round 7's own pieces hold up: the flyouts sit where they should at every width, the Description keeps
its lines in the panel and on the phone, the read-only tab looks read-only, and pdf-lib's PDF is right
to the page size.

Three things were wrong on the way to a real job, and two of them printed:

1. **The Patching Schedule on the paper did not match the screen.** A Description typed on two lines
   printed "north wall?Mount at 10' AFF", and the Location column printed "B01" where the grid showed
   "Library 103" (`34-issued-p3`).
2. **Esc threw away the Viewport's zoom.** Zoomed in to 290% placing cameras, the Esc (or Done) that
   ends placing also left the Viewport and dropped back to the whole Sheet at 24%, so every run of
   placing meant zooming in again (`08`, `10`; `60` after).
3. **An IP of 10.20.1.300 went through unmarked** and printed on the installer's sheet (`24`).

All three are fixed, with the rest listed below. The score goes from **31 to 37 of 40**.

## The ten worst problems found

1. **P1.** Issued Patching Schedule prints a Description's line break as "?" (`34-issued-p3`).
2. **P1.** Issued Patching Schedule prints the Sheet number as the Location while the grid shows the
   room the plan names; Excel and the paper disagree with the screen (`22`, `34-issued-p3`).
3. **P1.** Esc or Done while placing inside the Viewport leaves the Viewport and loses its zoom; Esc with
   an idle Wall tool does the same in one press (`08`, `10`).
4. **P2.** A new Notes frame added while the Viewport is zoomed reads the zoomed look, not the paper,
   and lands on the architect's title block stamp; it prints there (`16`, `17`, `34-issued-p1`).
5. **P2.** The Patching grid marks a repeated IP but not an impossible one (10.20.1.300), a short mask or a
   malformed MAC (`24`).
6. **P2.** An Excel row tagged `c-1-08` is not matched to C-1-08; it is refused as a new row that "needs a
   Type" (`20`).
7. **P2.** A camera in the corridor reads "Kitchen 107": the CORRIDOR label was out of reach, so the
   label across the corridor wall won (`18`).
8. **P2.** "maple street school.plt" is created beside "Maple Street School.plt". On Windows and
   OneDrive those are one file (`42`).
9. **P2.** On the phone, with a Device card open, Sheets and Tools in the bottom bar open behind the
   card; Tools looks dead (`52-phone-tools`).
10. **P2.** A rectangle's W,H read "2.92 in" on a 3/32" Sheet, beside a polyline whose Length reads in
    feet (`11`, `12`).

---
## Design health score

| # | Heuristic | 1st | 2nd | 3rd | 4th | 5th | 6th | Now | Key issue |
|---|-----------|-----|-----|-----|-----|-----|-----|-----|-----------|
| 1 | Visibility of system status | 2 | 3 | 3 | 3 | 3 | 4 | 3 | The grid shows plan rooms that are only suggestions and never print; an impossible IP is not marked (`22`, `24`). |
| 2 | Match system / real world | 2 | 3 | 3 | 3 | 3 | 3 | 3 | A rectangle's size is paper inches on a scaled Sheet; a corridor camera reads the kitchen next door (`11`, `18`). |
| 3 | User control and freedom | 2 | 3 | 3 | 3 | 4 | 4 | 3 | Esc and Done while placing leave the Viewport and its zoom; undo and redo themselves are exact everywhere walked. |
| 4 | Consistency and standards | 1 | 3 | 3 | 3 | 3 | 4 | 3 | "Go to PS1" beside a PS01 tab; the Lines flyout lists Wall while its dock group shows Arrow; "Edit a schedule cell" for a panel edit (`15`, `32`). |
| 5 | Error prevention | 1 | 2 | 3 | 2 | 3 | 3 | 2 | 10.20.1.300 accepted; case-twin job files; `c-1-08` refused; a read-only tab still arms the Line tool (`24`, `42`, `45`). |
| 6 | Recognition rather than recall | 2 | 3 | 3 | 4 | 4 | 4 | 4 | Unchanged: shortcut sheet, command line, the schedule's help line. |
| 7 | Flexibility and efficiency | 3 | 3 | 4 | 4 | 4 | 4 | 3 | Placing in a loop at plan zoom means zooming in again after every Esc. |
| 8 | Aesthetic and minimalist design | 1 | 3 | 3 | 3 | 3 | 3 | 3 | "?" in the issued table; the Notes frame over the architect's stamp (`34-issued-p1`). |
| 9 | Error recovery | 2 | 3 | 3 | 3 | 2 | 4 | 4 | Refusals say what and why; every edit walked came back with Ctrl Z. |
| 10 | Help and documentation | 2 | 2 | 2 | 3 | 3 | 3 | 3 | Unchanged. |
| **Total** | | **18** | **28** | **30** | **31** | **32** | **36** | **31/40** | **Good, not mint:** the screen is right, but the paper and the Viewport's Esc are not. |

---
## Verification: round 7's changes, walked adversarially

| Round 7 change | Verdict | What the walk showed |
|---|---|---|
| Dock and strip flyouts on Floating UI | Pass, polish | Every flyout opened against its button at 1440, 1024 and 390, flipped above the dock, and followed a resize. The Lines flyout sits over the "Editing Viewport" bar while open (`15`, `48`). Its rows disagreed with the dock group (Wall listed, Arrow missing). |
| Description as a growing textarea | Pass | Shift Enter made a second line; Enter committed one undo step; undo and redo exact; the phone card and the 1024 panel both show both lines (`09`, `47`). The *printed* table turned the break into "?" (finding 1). |
| Notes frame in empty paper | Partly | With the Viewport at fit it found empty paper; zoomed in, it read the zoomed look and covered the architect's stamp (finding 4). The frame is tall for three notes. |
| Read-only fields | Partly | Fields show as values, leave the Tab order, and the banner offers Take over (`43`). The dock's drawing tools still armed ("Set the first point") and did nothing (`45`). |
| One keymap | Pass | Shortcut sheet, menus and tips spell the same keys; Ctrl F, Ctrl 0, Shift Z, Ctrl Z / Ctrl Shift Z all did what they say. Esc's order was the problem (finding 3), not its spelling. |
| pdf-lib Issue PDF | Pass, two P1s in content | pdf.js: 3 then 5 pages, every one 36.00 × 24.00 in; the colour plan embedded as vector (0 images), the aerial as one image; title block text, revisions and tags all extractable. Tags on the dark aerial roof print black with a white outline and read at 200 dpi (`34-issued-p2-clip`). The job-folder copy equals the download byte for byte. |

## What was walked

| Area | Result | Detail |
|---|---|---|
| Create a job | Pass, one hole | Empty and space-only folder: "Type the job folder's name". A blank Project name silently takes the folder name (no hint). A case twin of an existing file was created (finding 8). |
| Place a colour plan | Pass | The plan's 1/8" note was read; 3/32" offered as the largest that fits; Colour kept the fills (`04`–`06`). |
| Aerial | Pass | Placed in colour at once; cameras on the dark roof print legibly (`29`, `30`, `34-issued-p2`). |
| Set scale | Pass | Offered scale, and Calibrate from the Scale row. The status strip cut "3/32" = 1'-…" beside a 3-digit zoom. |
| Devices | Partly | Loop placing, tags C-1-01…08, CR, WAP, SW, DC. Esc/Done left the Viewport (finding 3). After an imported C-1-99, the next tags are C-1-100… (by the numbering rule; noted). |
| Walls, doors, zones, dimensions | Pass, polish | Wall 35'-0", a Door on it, a 30'-0" Dimension. Zone needs Walls and says so. History read "Change Wall or opening" for a Door. |
| Polyline, rectangle, vertex edit | Pass, polish | A vertex drag is one step "Edit vertex", exact on undo and redo; Length in feet. Rectangle W,H in paper inches (finding 10). Vertex right-click still shows the whole-shape menu. |
| Camera Schedule | Pass, one hole | Typing, Tab/Enter, a 3 × 2 paste with a quoted two-line cell as one step, sort, import with a cover sheet and a title row; undo and redo exact. Lower-case tag refused (finding 6); blanks sorted first. |
| Patching Schedule | Partly | Paste of 4 × 8 as one step; repeated IP red; impossible IP not (finding 5); Put on Sheets built PS01 and PS02; toast said PS1. |
| Notes | Partly | Caret in note 1, three notes each one step. Frame placement (finding 4). |
| Title block and revisions | Pass, polish | Panel Tab walked Systems → Project → Site → Address → Title and nothing leaked onto the paper. Revisions are typed only into the rotated strip on the paper, 7 px at fit; one row is three History steps. |
| Sheets | Pass | Add, Duplicate to floor 2 (tags C-2-xx, title "Second Floor Security Plan"), Alt ↑ reorder, Delete with its question, undo and redo exact. |
| Find | Pass, polish | Tags (also "c105"), descriptions, switch; "kitchen" finds only typed text, not the rooms the grid shows. |
| Issue PDF | Fail before fixes | Findings 1 and 2. |
| Rename and reopen | Pass | File follows the name; CON, a path, 200 characters refused in words; empty reverts with "A Project needs a name". |
| Two PLTs in one folder | Pass | Maple Street School and Maple Gym Addition listed and opened separately (`41`). |
| Read-only tab and take over | Partly | Banner and read-only fields; tools still armed (`45`). A tab left in the background for a while lost its lock to the read-only tab without a click (the heartbeat is a timer the browser throttles). |
| Reload mid-edit | Pass | Five nudges, reload at once, "Leave site?": the file had the nudge. |
| 1024 wide | Pass | Right panel folds to a card; schedule card and flyouts fit; no page scroll (`46`–`49`). |
| Phone 390 | Partly | Device card with Location greyed from the plan; drawers open behind the card (finding 9). Paper sits in the lower half with a grey gap above (`50`). |
| Keyboard only | Pass, polish | Focus ring everywhere; the rail comes at stop 53 and the Sheet tabs at 62, after the dock and the panel (carried). |

---
## Findings, worst first

P0 blocks the task, P1 causes real confusion, lost work or a bad deliverable, P2 is an annoyance, P3
is polish. No P0 was found.

### 1. P1. The issued table prints a line break as "?"
- **Did.** Typed a two-line Description on C-1-02 (Shift Enter), issued the set.
- **Saw.** "Classroom 102 north wall?Mount at 10' AFF" on PS01, and the same on the Excel-imported
  "Cafeteria overview?from serving line" (`34-issued-p3`).
- **Why.** `pdfEscape` turns every character outside printable ASCII and Latin-1 into "?", line breaks
  included; round 7 made multi-line Descriptions easy to type. Curly quotes pasted from Word did the same.

### 2. P1. The printed Location is not the one on screen
- **Did.** Left Location blank (the grid showed "Library 103", "Corridor", "GYM 110"), issued.
- **Saw.** Location "B01" on every placed row of the printed Patching Schedule.
- **Why.** Since critique 5 the grid shows the plan's rooms without writing them; the print read only
  what was written, falling back to the Sheet number.

### 3. P1. Esc and Done leave the Viewport while placing
- **Did.** Double-clicked into the Viewport, zoomed to 290%, placed cameras in Loop, pressed Esc (and in
  another run, Done); picked Wall and pressed Esc.
- **Saw.** Each time the Viewport closed and the Sheet came back at 24%; the next camera went where the
  old zoom's coordinates now pointed, off the plan (`08`).
- **Why.** The window's Esc handler checked "in the Viewport" before "placing" and "a tool armed"; the
  desk's own Esc left on the same key; releasing a tool did not spend the key.
- **Reference.** AutoCAD and Rayon: Esc cancels the command, then the pick; leaving a layout viewport
  is its own step.

### 4. P2. Notes frame lands on the architect's stamp
- **Did.** Zoomed into the Viewport, pressed Notes frame.
- **Saw.** The frame covered "SMITH ARCHITECTS A-101" on the printed page (`17`, `34-issued-p1`).
- **Why.** The ink was read off the Viewport as it looked at 220%, where the stamp was out of sight.

### 5. P2. An impossible IP passes
- 10.20.1.300 sat in black beside a red repeated 10.20.1.11 (`24`); a 3-octet mask and a MAC mixing
  ":" and "-" were accepted too.

### 6. P2. `c-1-08` from Excel is a new Device
- The owner's list used a lower-case tag; the import review said "This row needs a Type" (`20`).

### 7. P2. A room read through a wall
- C-1-05 in the corridor read "Kitchen 107": the CORRIDOR label was 99 ft away, out of reach, and the
  nearest label with the fewest lines won even with a wall between (`18`).

### 8. P2. A job file that differs only by capitals
- Create "maple street school" in the folder holding "Maple Street School.plt": created, a second file
  on Linux. On the real jobs root (Windows, OneDrive) it is the same file.

### 9. P2. Phone drawers under the Device card
- With C-1-05's card up, Tools opened behind it (nothing visible) and Sheets showed a sliver (`52`).

### 10. P2. Shape sizes in paper inches
- Rectangle W,H "2.92 in, 2 in" on a 3/32" Sheet; the polyline beside it reads 109'-5/8" (`11`, `12`).

### 11. P3. Smaller things
- **"Go to PS1"** in the Put on Sheets toast; the tab says PS01 (`32`).
- **History** "Edit a schedule cell" for a Description typed in the panel; "Change Wall or opening" for a
  Door.
- **Sort** puts blank cells first on ascending.
- **Lines flyout** lists Wall and not Arrow; the dock group shows Arrow (`15`).
- **Status strip** cuts "3/32" = 1'-…" beside "220%" (`07`).
- **Read-only tab** arms the Line tool (`45`).
- **Blank Project name** takes the folder's name with no hint.
- **The flyout covers the "Editing Viewport" bar** while it is open (`15`).
- **Revisions** only in the rotated paper strip; Title block mode does not zoom to it (`26`, `27b`).
- **Tags after an imported C-1-99** continue at C-1-100.
- **Find** does not search the rooms the grid shows.
- **Phone** paper sits low with a grey gap above (`50`).
- **Import result** said twice, toast and dialog (`20`).
- **Excel export** leaves Location blank where the grid shows a room.
- **Two tabs**: the lock's heartbeat is a timer, so a tab left in the background long enough loses the
  job to the read-only tab without a click.
- **Carried:** vertex right-click menu; the rail and tabs late in the Tab order.

## Hand-built pieces a permissive library or the platform would do better

| Piece | Now | Better | Verdict |
|---|---|---|---|
| Two-tab lock (`shell/job-lock.ts`) | localStorage heartbeat every 2 s, stale after 7 s | **Web Locks API** (`navigator.locks`, in every current browser): the lock is held for the tab's life and released on close, with no timer to throttle | **Swapped (leftovers).** `shell/job-lock.ts` holds a Web Lock; the heartbeat moved to `shell/job-lock-heartbeat.ts` as the fallback where `navigator.locks` is missing; BroadcastChannel carries only the hand-over. |
| Network cell checks (`sheet/schedule-link.ts`) | Two regexes added this round | **ipaddr.js** (MIT, ~10 kB) parses IPv4, IPv6 and CIDR masks | **Swap next when IPv6 or CIDR comes.** The regexes cover IPv4 dotted quads only. |
| PDF text encoding (`document/pdf-write.ts` `pdfEscape`) | Hand map to WinAnsi, "?" for the rest | pdf-lib's `PDFFont.encodeText` / `widthOfTextAtSize` on the standard fonts (already bundled) | **Steal model.** Keep our operators, but let pdf-lib say which characters a font can draw. |
| Room guess from the plan (`sheet/room-sight.ts`) | Line counting on a rendered mask | none that fits (it is the product) | **Keep ours.** Tightened this round. |

---
## Fixed

Every fix below was walked again in the app on the same Maple Street School job after the dev server
restarted (its watcher ignores `.claude/**` worktrees), with after-screenshots `60`–`68`. Tests:
`test/critique-7.test.ts` (PDF text, printed rooms, network cells, Excel tag case, case-twin files, room
sight, History names, sort, feet-and-inch parsing) and `test/critique-7-walk.test.ts` (two browser
walks: Esc in the Viewport, the phone drawer). `npx tsc` and the full `npx vitest run` pass twice in a
row: 89 files, 826 tests. Round 7's own walk still passes 54 of 54 on a fresh jobs root.

| Finding | Now | What changed, and what the re-walk showed |
|---|---|---|
| 1 "?" for a line break on paper (P1) | Fixed | `pdfEscape` prints any line break or tab as a space and curly quotes as straight ones. Re-issued: "Classroom 102 north wall Mount at 10' AFF, "fisheye"" (`64-issued-after-p4-clip`). |
| 2 Printed Location is the Sheet number (P1) | Fixed | Issue fills blank Locations from the plan on a copy for the paper (`withRoomsFilled`, `src/sheet/derived-rooms.ts`), for the download and the job-folder copy alike. PS01 now reads Library 103, GYM 110, Corridor (`64-issued-after-p4-clip`). Nothing is written to the job. |
| 3 Esc/Done leave the Viewport (P1) | Fixed | One Esc, one step back: placing stops, then the tool is released, then the pick goes, and only then the Viewport closes (`src/main.ts`, `src/sheet/desk.ts`, `src/sheet/desk-tools.ts`). Done on the place bar stops placing and stays; Done on the Viewport bar still leaves in one press. At 286%: Esc placing, Done placing, Esc on Wall all kept the Viewport and the zoom (`60`). |
| 4 Notes frame on the stamp (P2) | Fixed | The spot is measured with the Viewport world at its printed camera, restored before paint (`src/sheet/notes-spot.ts`). Deleted and re-added at 220%: the frame went to the clear top right, off the plan and the stamp (`61`). |
| 5 Impossible IP unmarked (P2) | Fixed | IP, gateway and mask must be IPv4, a MAC six hex pairs with one separator; a bad cell is red with a wavy underline and says why on hover (`networkCellProblem`, `src/sheet/schedule-link.ts`). 10.20.1.300 now marked (`62`). |
| 6 `c-1-08` refused (P2) | Fixed | Excel tags match a Device in other capitals when no Device is spelled exactly so (`matchTagCase`), for Camera, Door and Patching imports. The same file now imports with nothing to review (`63`). |
| 7 Room through a wall (P2) | Fixed | Only a label with no plan line between it and the Device names the room; the wall a Device sits on does not count. C-1-05 in the corridor is blank instead of Kitchen 107 (re-walk of the Patching grid's Location column). |
| 8 Case-twin job file (P2) | Fixed | Create and rename refuse a name that differs from a file in the folder only by capitals, under the Project name field: "A PLT named Maple Street School.plt already exists… Names that differ only by capitals are the same file on Windows." (`68`). |
| 9 Phone drawers under the card (P2) | Fixed | A bottom-bar drawer closes the Device card (committing its field first). Tools with C-1-05's card up: the card goes, Tools shows (`67`). |
| 10 Shape sizes in paper inches (P2) | Fixed | On a scaled Sheet W,H read and take feet and inches ("31'-2 1/4"", typed "28'-0"" resized it, one step "Resize Shape"); X,Y stay on paper. Typed lengths now read fractions of an inch, which is how Plot writes them back (`65`). |

### Smaller things (finding 11)

| Item | Now | Detail |
|---|---|---|
| "Go to PS1" | Fixed | The toast and its button say PS01, PS02. |
| History names | Fixed | "Edit C-1-03: Description", "Edit C-1-02: Mount height", "Place Door", "Change opening", "Rename Zone". |
| Blank cells sort first | Fixed | Blanks go last on either direction. |
| Lines flyout | Fixed | Line, Polyline, Arc, Arrow: the same four as its dock group. |
| Status strip cuts the scale | Fixed | Thin spaces round "="; "3/32" = 1'-0"" shows whole beside "286%" (`60`, `61`). |
| Read-only tab arms tools | Fixed | Drawing tools, place verbs and Stencil tiles are off in a read-only tab; Select, Measure and View stay; Take over turns them back on (`66`). |
| Blank Project name hint | Fixed | The field says "Same as the job folder". |
| Taken name only in a toast | Fixed | Said under the Project name field, which takes the caret. |
| Flyout over the Viewport bar | Open | Floating UI places it above the dock, where the bar is; moving the bar is a layout change for the dock owner. |
| Revisions only on the paper strip | Fixed (leftovers) | The Title block panel lists the revision rows with the Sheets list's row (number and description; date and initials in the tip). A click opens its four fields; Add revision writes the next number, today's date and the last initials; the bin deletes; the grip drags and Alt ↑ / Alt ↓ move. Each is one undo step named in History ("Add revision 2", "Move revision 2", "Swap revision 0 and 1", "Edit revision 2: Date"); the strip prints them as before (`review7-leftovers/desk-*-revisions-*`, `keys-1440-revisions-2-keyboard`). |
| Tags after C-1-99 run C-1-100… | Open | That is the numbering rule (next after the highest); a "fill the first gap" option is a product decision for Isaiah. |
| Find misses grid rooms | Fixed (leftovers) | A blank Location is found by the room the grid shows for it; Find reads the plan when it opens and searches again when the rooms arrive. A typed Location wins; C-1-01 still does not find C-1-10 (`review7-leftovers/*-find-rooms-*`). |
| Phone gap above the paper | Fixed (leftovers) | The phone's fit puts the paper just under the Sheet pill, so it fills the space between the top and a drawer rising from the bottom bar, after a reload too (`review7-leftovers/phone-390-phone-*`). |
| Import result said twice | Open | Toast and review dialog; the dialog only shows when something needs review. |
| Excel export Location blank | Open | On purpose: writing suggestions into the workbook would make them "Excel's values" in the next three-way import. |
| Two-tab lock and background throttling | Fixed (leftovers) | The lock is the Web Locks API (`navigator.locks`), held for the tab's life with no timer; BroadcastChannel only carries "take over". An editing tab frozen for 10 s (as a browser freezes a background tab) kept the job. Take over, the holder closing, reload and the hosted demo's in-browser API all walked. The localStorage heartbeat stays as the fallback where `navigator.locks` is missing (plain http from another machine) (`review7-leftovers/two-tabs-*`). |
| Vertex right-click | Fixed (leftovers) | draw.io's waypoint menu: Delete point on a point grip, Add point where he pressed on a side or its ghost grip, Straighten (Clear waypoints) on an open run with bends. Each is one undo step named in History; a closed Shape keeps three corners (`review7-leftovers/desk-*-vertex-*`). |
| Tab order | Fixed (leftovers) | Tab from a fresh page starts at the rail and walks rail, left panel, Sheet tabs, desk (Devices still one roving stop), dock, right panel, status strip; Shift Tab starts at the status strip. The desk still takes the keys after a paint; it is just not where Tab starts. |

## Score after the fixes

| # | Heuristic | Before | After | Why |
|---|-----------|--------|-------|-----|
| 1 | Visibility of system status | 3 | 4 | The paper prints what the grid shows; a bad network cell says so where he types. |
| 2 | Match system / real world | 3 | 4 | Shape sizes in feet; no room guessed through a wall. |
| 3 | User control and freedom | 3 | 4 | Esc steps back one thing at a time; the zoom he set stays. |
| 4 | Consistency and standards | 3 | 4 | PS01 everywhere, flyouts match their groups, History names its subject. |
| 5 | Error prevention | 2 | 3 | Impossible IPs, case twins and lower-case tags handled; revisions still typed into a 7 px strip. |
| 6 | Recognition rather than recall | 4 | 4 | Unchanged. |
| 7 | Flexibility and efficiency | 3 | 4 | Placing in a loop at plan zoom no longer costs a re-zoom. |
| 8 | Aesthetic and minimalist design | 3 | 3 | The paper is clean again; the flyout over the bar and the phone gap remain. |
| 9 | Error recovery | 4 | 4 | Unchanged. |
| 10 | Help and documentation | 3 | 3 | Unchanged. |
| **Total** | | **31** | **37/40** | **Excellent.** Paper, grid and Viewport agree; what is left is polish and two owner decisions. |

## Leftovers pass (2026-09-29)

Six of the open items above are done: the Web Lock, Find over the grid's rooms, the phone's paper, the
vertex menu, the Tab order and the revisions list (rows marked "Fixed (leftovers)"). The walk is
`scripts/review7-leftovers-walk.mjs` (40 of 40 at 1440, 1024 and 390 wide, keyboard only, two tabs, the
fallback lock and the hosted demo); screenshots are in `docs/ui/build-v3/review7-leftovers/`. Tests:
`test/review7-leftovers.test.ts` (Find's rooms, vertex operations, revision list steps and names) and
`test/review7-leftovers-walk.test.ts` (the same walk kit in the browser). Still open: the flyout over the
Viewport bar, C-1-100 after C-1-99, the import result said twice, and the Excel export's blank Location.
