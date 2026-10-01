# Plot design critique, sixth pass — 2026-09-29

**Target:** branch `claude/gallant-brahmagupta-12ilw6` at `b797926` (the fifth review, the data-safety
pass and the scale pass merged), dev server on port 5731 with `PLOT_JOBS_ROOT` pointed at an empty
temp folder. Every job in this pass was made through the app: **Riverside Clinic** (the Demo floor-plan
PDF placed at 3/16", five Devices, a polyline, a polygon, three Notes, a filled title block, three
Sheets), **Riverside Clinic Phase 2** in the same job folder, and the bad-name jobs **CON** and
**Trailing.**. Two damaged files were dropped beside them: `Broken Copy.plt` (the first 400 bytes of a
good job) and `Empty.plt`. Headless Chromium 141 over CDP at 1440 × 900 and 1024 × 768, and a touch
context at 390 × 844, 2x. Every screenshot named here is in `r6/` and was looked at; the issued PDF was
rendered page by page.

**Scoring:** Nielsen's ten heuristics, 0 to 4, as in passes one to five (18, 28, 30, 31, 32).

---

## The short answer for Isaiah

The job file is safe now. A second tab opens read-only, a stopped server turns the title red with Retry
and keeps trying, a damaged file names itself, and the schedule, Sheets and History work the way the
fifth review left them.

One real trap is left, and it prints: in Title block mode, Tab in the right panel jumps to the first
field on the paper, so the next words you type replace a different field. Typing a Site and a Title
that way put "123 River Rd" where the Project name prints and "XYZ" on the end of the Systems line of
the issued PDF (`23`, `30-issued-page2`).

The rest is smaller: undo of a Project rename leaves the file under the new name, the Open list shows a
damaged file like a good one, Windows-only bad names (`CON`, a folder ending in a dot) are accepted,
and a reload in the 0.3 s before an autosave drops that last edit if you answer Leave.

## The ten worst problems now

1. **P1.** Tab in the Title block panel jumps to the paper's first field; typing then overwrites the
   wrong field and it prints (`23`, `30-issued-page2`).
2. **P2.** Undo of a Project rename puts the old name back but leaves the file as the new name, and redo
   does nothing to the file either (leftover b).
3. **P2.** The Open list shows `Broken Copy.plt` and `Empty.plt` like good jobs; opening one shows the
   same error twice, as a toast and as a banner (`31`, `32`, leftover a).
4. **P2.** `CON` is accepted as a job folder and as a Project name (`CON.plt`), and a folder name ending
   in a dot (`Trailing.`) is created. Windows cannot make or open any of these, and the real jobs root is
   a Windows OneDrive folder (`04`, `34-rename-CON`).
5. **P2.** Reload right after an edit: the browser asks "Leave site?"; Leave drops the edit, because the
   pending save waits out its 280 ms timer instead of starting (walked with a dialog listener).
6. **P2.** Esc on the schedule's "…" menu closes the whole schedule card, not just the menu (`17`).
7. **P2.** The schedule's "…" menu repeats Find, Full width, Put on sheet and Import at full width, where
   the same four sit in the header beside it (`17`).
8. **P2.** 48 controls still use the browser's own `title` tooltip (schedule header, Stencil tiles,
   panels): a grey OS box after a second's wait, not Rayon's white 700 ms tip the rest of the chrome
   uses.
9. **P2.** Issue writes the PDF beside the job and says so for 2.8 s; nothing in Plot opens that copy
   (the browser also drops a second copy in Downloads) (`29`).
10. **P2.** A polyline's Length reads "8.21 in" on a 3/16" Sheet: paper inches, where a contractor
    wants the run in feet (43'-9") (`11`).

---
## Design health score

| # | Heuristic | 1st | 2nd | 3rd | 4th | 5th | Now | Key issue |
|---|-----------|-----|-----|-----|-----|-----|-----|-----------|
| 1 | Visibility of system status | 2 | 3 | 3 | 3 | 3 | 3 | Save state is honest now: "Not saved · Retry" with a countdown, then Saved (`38`). Held back: Issue's result is a 2.8 s toast with no way to the PDF (`29`). |
| 2 | Match system / real world | 2 | 3 | 3 | 3 | 3 | 3 | Feet and inches on Walls and Dimensions, but a polyline's Length is paper inches (`11`); "place the floor plan on B1" in the Create toast; "All 1 Sheets". |
| 3 | User control and freedom | 2 | 3 | 3 | 3 | 4 | 3 | History, exact undo, Sheets undo and redo (`27`). Undo of a rename leaves the file renamed. |
| 4 | Consistency and standards | 1 | 3 | 3 | 3 | 3 | 3 | Native `title` tips on 48 controls; "Ctrl+C" in the schedule menu against "Ctrl C" everywhere else; four items twice on the schedule card (`17`). |
| 5 | Error prevention | 1 | 2 | 3 | 2 | 3 | 2 | The two-tab overwrite is closed (`33`). New: Tab in the title block panel writes into the wrong field and prints (`23`); Windows-reserved names are accepted (`04`). |
| 6 | Recognition rather than recall | 2 | 3 | 3 | 4 | 4 | 4 | Unchanged: shortcut sheet, Ctrl K, the title block field list, the schedule's help line. |
| 7 | Flexibility and efficiency | 3 | 3 | 4 | 4 | 4 | 4 | Excel paste of a 2 × 2 block was one undo step; Tab and Enter move like Excel; tag typed in the grid renames the Device (`16`). |
| 8 | Aesthetic and minimalist design | 1 | 3 | 3 | 3 | 3 | 3 | Calm desk. Clipped Underlay file name and zoom caret; the same error twice on a damaged file (`32`). |
| 9 | Error recovery | 2 | 3 | 3 | 3 | 2 | 3 | Save failure, stale save, damaged file all say what happened and offer a way out. The Open list still offers a damaged file as if it opened. |
| 10 | Help and documentation | 2 | 2 | 2 | 3 | 3 | 3 | Unchanged. |
| **Total** | | **18** | **28** | **30** | **31** | **32** | **31/40** | **Good, one step back:** the file is guarded, but one keyboard path writes the wrong field onto paper. |

---
## Verification: CRITIQUE-5, re-walked

**Fixed** means the walk did what the fix promised. **Partly** means better but not done. **Open**
means unchanged.

| CRITIQUE-5 finding | Now | What the walk showed |
|---|---|---|
| 1 Two tabs overwrite each other | Fixed | The second tab on Riverside Clinic East opened read-only with "Take over editing"; the title says Read-only (`33`). |
| 2 A failed save says "Saving…" forever | Fixed | Saves aborted: the title turned "Not saved · Retry" and a banner counted down; Retry now after the route came back wrote the file and cleared the banner (`38`). |
| 3 500 Devices slow | Fixed (measured by the scale pass, `docs/ui/build-v3/scale-perf/PERF.md`); not re-measured here. |
| 4 Damaged `.plt` gives a developer message | Partly | Opening `Broken Copy.plt` names the file and says it is damaged, and would offer the newest backup. The Open list still shows it like a good job, and the message shows twice (`32`). |
| 5 Sixty Sheets outgrow the strip | Fixed (scale pass UI walk, 29 of 29); the strip's list button reads "All 1 Sheets" on a one-Sheet job. |
| 6 Keyboard can move a Device but not pick or place one | Fixed | Devices are named Tab stops ("C-1-01, Camera"), one roving stop. |
| 7 Two menus on a schedule row | Fixed | One menu, Plot's: Show on plan, Delete Device…, Copy, Paste, Clear (`18`). |
| 8 Door Schedule and a schedule that edits the job | Fixed | Opening schedules wrote no undo step; Locations show the plan's rooms (`15`). |
| 9 Rename does not reach the file | Partly | Rename renames the `.plt` and its workbook ("the file is now Riverside Clinic East.plt"). Undo of it does not rename the file back. |
| 10 Schedule card clips at 1024 | Fixed | At 1024 the card keeps its close button and folds the rest into "…" (`42`). |
| 11 Smaller things | Partly | The Delete Sheet dialog now says "B02 is not given to a new Sheet" (`26`); History names are still generic ("Place Device" ×5, "Add Sheet", "Edit the title block" ×5) (`27`); the Notes frame still lands on the building (`22`); B1 against B01 remains in the Create toast. |

## What was walked

| Area | Result | Detail |
|---|---|---|
| Create a job | Pass, two holes | Empty folder: a plain red line under the field (`03-create-empty`). `../x` and `a/b`: "cannot contain a path". `<>:*?`: named. `CON` and `Trailing.` were accepted (finding 4). A taken name: "already exists in this job folder". |
| Place a floor-plan PDF | Pass | The file chooser opened from the real button; the plan's own 1/4" note was read and 3/16" offered as the largest scale that fits; one undo step "Place Underlay" (`05`, `06`). |
| Viewport in and out | Pass | Double-click in; Done, Esc, a click on the desk, a click on the title block each leave; double-click on the title block goes straight to Title block mode (`07`). |
| Devices | Pass | Loop placing numbered C-1-01 to C-1-03, CR-1-01, DC-1-01; a drag is one step "Move Devices" (`08`, `09`). |
| Polyline, polygon, vertices | Pass | Enter ends a polyline; a click on the first point closes a polygon; a vertex drag is one step "Edit vertex"; undo and redo exact (`10`–`12`). Right-click on a vertex shows the whole-shape menu, no "Delete vertex" (`13`). |
| Schedules | Pass | Type, Tab, Enter move like Excel; a 2 × 2 paste is one step; a duplicate tag and a blank tag are refused by name (`16`, `20`); Delete Device… asks renumber or gap and undoes (`21`). |
| Notes | Pass | The dock's Notes frame puts the caret in note 1; three notes typed at speed landed whole, one step each (`22`). |
| Title block | Fail | Finding 1 (`23`, `30-issued-page2`). |
| Sheets | Pass | Add, drag to reorder, delete, undo and redo each exact on screen (`24`–`26`). |
| History | Pass, polish | Every step listed with its time; names generic (`27`). |
| Issue | Pass, polish | Two Arch D pages in 5 s; content right; nothing opens the PDF (`28`–`30`). |
| Rename, then reopen | Partly | The file follows the rename; undo does not (finding 2). Refused names keep the field blank after the message (`34-*`). |
| Two `.plt` in one job folder | Pass | Riverside Clinic East and Riverside Clinic Phase 2 open separately (`31`). |
| Damaged `.plt` | Partly | Finding 3 (`31`, `32`). |
| Refresh mid-edit | Partly | The browser asks first; Leave drops the edit (finding 5). |
| Save failure | Pass | Finding 2 of CRITIQUE-5 is fixed (`38`). |
| 1024 wide | Pass | Nothing off screen; the schedule card keeps its close button (`40`–`42`). |
| Phone 390 | Pass, polish | Tap on a Device opens its card and keeps it in view. The card's Location is blank ("Room") while the schedule and plan say Office 104 (`51`). |
| Keyboard only | Pass, polish | Every control has a focus ring. The left rail and Sheet tabs come after about 50 stops (the desk, the Notes, 35 dock buttons, the title, the status strip). |

---
## Findings, worst first

P0 blocks the task, P1 causes real confusion, lost work or a bad deliverable, P2 is an annoyance, P3
is polish. No P0 was found.

### 1. P1. Tab in the Title block panel types into the wrong field, and it prints

- **What I did.** Double-clicked the title block. In the right panel clicked Systems, typed "Security &
  Access Control", pressed Tab, Tab, typed "123 River Rd" (meant for Site), Tab, Tab, typed a Title,
  Enter. Then, separately, clicked Site, typed "North Campus", Tab, typed "XYZ".
- **What happened.** After the first Tab the caret was no longer in the panel: it sat in the Systems
  field on the paper. The next Tab went to the paper's Project field, and "123 River Rd" replaced the
  Project line of the title block. In the second try, "XYZ" landed on the end of Systems. Both printed:
  the issued B01 reads "Security & Access ControlXYZ" and "123 River Rd" where the Project goes (`23`,
  `30-issued-page2`).
- **Why.** The panel's Tab commits the field; the commit repaints the Sheet; the title block strip, on
  every bind in Title block mode, puts the caret in its entry field whenever focus is not already inside
  the strip. The panel's own "next field" focus loses to it.
- **Reference.** An AutoCAD attribute editor, a Rayon property panel and every form keep Tab inside the
  list you are typing in.
- **Fix.** The strip takes the caret only when the mode is entered, never while focus sits in another
  text field; Tab in the panel then goes to the next panel field.

### 2. P2. Undo of a Project rename leaves the file under the new name (leftover b)

- **What I did.** Renamed Riverside Clinic to Riverside Clinic East in the Project panel, then Ctrl+Z,
  then Ctrl+Shift+Z, listing the job folder after each.
- **What happened.** The rename moved `Riverside Clinic.plt` and its Patching workbook to the new name.
  Undo put "Riverside Clinic" back in the panel and the title block, but the folder still held
  `Riverside Clinic East.plt`; redo changed nothing on disk. The Open list then names the job by a file
  name that no longer matches its Project.
- **Fix.** When an undo or redo step changes the Project name, rename the file to match (the same
  guarded rename the panel uses), and only then save.

### 3. P2. A damaged job is listed like a good one (leftover a)

- **What I did.** Put `Broken Copy.plt` (a truncated good job) and `Empty.plt` (zero bytes) in the
  Riverside Clinic folder and opened File ▸ Open another PLT.
- **What happened.** Both were listed as plain buttons beside the good jobs (`31`). Clicking one showed
  "Broken Copy.plt could not be opened: the file is damaged or incomplete." twice, once as a toast and
  once as the banner under the tabs (`32`). The list itself also shows nothing to tell jobs apart: no
  Project name, no date, no mark on the one that is open.
- **Fix.** The server reads each file's head when it lists them and marks one that does not parse. The
  Open list shows it with a "Damaged" badge and "Open the latest backup" when one exists, in the
  row's words rather than after a click. Show the file's modified date and mark the open job. Say the
  damage once, in the banner.

### 4. P2. Names Windows cannot use are accepted

- **What I did.** Created a job with folder `CON`, Project `Z`; a job with folder `Trailing. ` and
  Project `Dot.`; renamed a Project to `CON`.
- **What happened.** All three were accepted. On this Linux box they exist (`CON/Z.plt`, `Trailing./`,
  `CON.plt`); on Windows, `CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`, `LPT1`–`LPT9` (with or without an
  extension) are devices, and a folder name ending in a dot or space is silently trimmed, so the job
  would fail to save or land in a different folder (`04`, `34-rename-CON`).
- **Fix.** The one name check refuses those names in words ("CON is a name Windows keeps for itself")
  and refuses a trailing dot or space.

### 5. P2. Reload in the moment before an autosave drops the edit

- **What I did.** Picked C-1-01, nudged it five times with Shift+→, and reloaded at once.
- **What happened.** The title said Unsaved and the browser asked "Leave site?". Answering Leave
  reloaded the job without the nudge: the save was still waiting on its 280 ms timer.
- **Fix.** On `beforeunload`, start the pending save at once; the browser's question gives it the
  moment it needs, so Leave no longer loses anything.

### 6. P2. Esc on the schedule's "…" menu closes the schedule

- **What I did.** Opened the Camera Schedule, opened its "…" menu, pressed Esc.
- **What happened.** Menu and card both closed (`17`). A second Esc is how the card closes; the first
  should only close the menu, as every other menu in Plot does.
- **Fix.** Esc with the menu open closes the menu and keeps the card.

### 7. P2. The schedule's "…" menu repeats the header

- **What I did.** Opened "…" at 1440 wide.
- **What happened.** Find…, Full width, Put on sheet and Import .xlsx… are listed again under the
  buttons that already show them (`17`). They are meant for a narrow card only.
- **Fix.** Show those four in the menu only while the header has folded them away.

### 8. P2. The browser's own tooltip on 48 controls

- **What I did.** Hovered the schedule header buttons, a Stencil tile and the History and Layers panel
  buttons.
- **What happened.** They carry `title="…"`, so the browser shows its own grey box after about a second,
  in the system font. The dock, rail and tabs use Plot's white 700 ms tip (`data-tip`), measured from
  Rayon. Two tooltip styles in one window.
- **Fix.** Promote a control's `title` to Plot's tip the moment the pointer reaches it, so every
  control shows the one tooltip.

### 9. P2. The issued PDF cannot be opened from Plot

- **What I did.** Issue ▸ Issue PDF on two Sheets.
- **What happened.** "Issued 2 Arch D Sheets · Riverside Clinic.pdf" for 2.8 s, then nothing (`29`).
  The PDF that counts is beside the `.plt` in the job folder; the browser also saves a download copy,
  so there are two, and the one in the job folder is only reached from Explorer.
- **Reference.** Bluebeam and Rayon open or download what they export; Word offers "Open file" on the
  export toast.
- **Fix.** The toast stays up with an "Open PDF" action that shows the issued file in a new tab.

### 10. P2. A polyline's length is in paper inches

- **What I did.** Picked the polyline on the 3/16" Sheet.
- **What happened.** Properties ▸ Length "8.21 in" (`11`). Walls and Dimensions on the same Sheet speak
  feet and inches of the building.
- **Fix.** Show the building length on a scaled Sheet (43'-9") with the paper length after it.

### 11. P3. Smaller things

- **"All 1 Sheets"** on the tab strip's list button of a one-Sheet job.
- **"place the floor plan on B1"** in the Create toast; everywhere else says B01.
- **Underlay File** in the right panel runs off the edge ("demo-floor-plan.pdf, page") with no ellipsis
  (`06`).
- **Zoom readout** at 800% pushes its caret out of the status strip (`36`).
- **Phone card Location** is blank ("Room") while the schedule and the plan say Office 104 (`51`).
- **History names** are generic: "Place Device" without the tag, "Add Sheet" without its number,
  "Edit the title block" without the field, "Delete the selection" for one Device (`27`).
- **Shortcut spelling**: "Ctrl+C" in the schedule's row menu, "Ctrl C" in every other menu (`18`).
- **A vertex's right-click** shows the whole-shape menu; Delete vertex is only on Alt-click,
  double-click or Del (`13`).
- **Notes frame** still lands on the building, over Conference 110 (`22`).
- **A refused name** (empty Project, empty Sheet) leaves the field blank under the message, though the
  old name is kept (`34-rename-empty`).
- **Keyboard order** reaches the left rail and the Sheet tabs after about 50 stops.
- **Read-only tab** shows editable-looking fields; an edit is dropped with a pulse of the banner (`33`).
- **Adding a schedule row** has no blank row; ↓ on the last row stays put, so typing replaces that
  row's cell (`19`). New rows come from Excel paste or the Unplaced well, which the help line does
  not say.

---
## Edge cases

| Case | Result | Detail |
|---|---|---|
| Empty and bad names | Partly | Empty, path, illegal characters, too long and taken names are refused in words. `CON` and a trailing dot are not (finding 4). |
| Rename, then reopen | Partly | File follows; undo does not (finding 2). |
| Two `.plt` in one job folder | Pass | Both listed and open separately (`31`). |
| Damaged `.plt` | Partly | Named on open; listed as good (finding 3). |
| Refresh mid-edit | Partly | Asked first; Leave loses the pending edit (finding 5). |
| Two tabs | Pass | Second tab read-only (`33`). |
| Server unreachable | Pass | Red "Not saved · Retry", countdown, recovers (`38`). |
| Duplicate tag / blank tag | Pass | Refused by name (`20`). |
| Duplicate Sheet with floor blank or -3 | Pass | "Building floor must be a whole number of 1 or more"; floor 2 renumbered every tag C-2-xx (`37`). |
| Esc mid-polyline | Pass | Throws the unfinished line away, as Rayon does (study §6, item 5). |

## What is already mint

- **The job file on disk**: revisions, atomic writes, backups, a read-only second tab, a save failure
  that says so and retries.
- **Undo** across Devices, Shapes, vertices, schedule cells, Notes and Sheets, exact on screen, one
  step per gesture, all named in History.
- **The schedule grid** behaves like Excel: Tab, Enter, block paste as one step, tags renamed in place
  with the same refusals as the panel.
- **Placing a PDF** reads the architect's scale note and offers the largest standard scale that fits.
- **Sheets as a drawing register**: numbers kept, never reused, reorder by drag, all undoable.

## Persona red flags

- **Isaiah at the desk, filling a title block from the panel with Tab.** Types the Site and the Title,
  issues, and the set goes out with the address where the Project name should be (finding 1).
- **Isaiah tidying the job folder.** Renames the Project, changes his mind, Ctrl+Z; the folder keeps
  the name he backed out of (finding 2).

---
## Fixed

Every fix below was walked again in the app after it landed (the dev server restarted each time, since
its watcher ignores `.claude/**` worktrees), on the same jobs, and has an after-screenshot in `r6/`
(`60`–`74`). Tests: `test/critique-6.test.ts` (names, the Open list's reading, History names, run
length) and `test/critique-6-walk.test.ts` (four browser walks: title block Tab, schedule menu Esc,
rename undo on disk, damaged list). `npx tsc` and `npx vitest run` pass: 80 files, 754 tests.

| Finding | Now | What changed, and what the re-walk showed |
|---|---|---|
| 1 Title block panel Tab (P1) | Fixed | The strip takes the caret only when no other text field has it (`src/sheet/title-block-fields.ts`). Site, Tab, typed "12 Main St": it landed in Address; Project and Systems untouched; History "Edit the title block: Site", then ": Address" (`69`). |
| 2 Undo of a rename (leftover b) | Fixed | An undo, redo or History jump that changes the Project name renames the file with the same guarded rename, after any save in flight lands (`persistStep` in `src/main.ts`). Renamed East to West, then undo, redo, undo: the file followed each step (West, East, West, East) and a reload opened East; toast "Renamed the file back to Riverside Clinic East.plt" (`60`). A file that never followed its name (a copy) is left alone. |
| 3 Damaged file in the Open list (leftover a) | Fixed | The server parses each listed file, cached by time and size (`inspectPlot`), and the Open dialog now uses the Projects page rows: name, job folder, saved time, a red Damaged badge with the reason as the tip, and Open on the job that is open (`61`, `62`). Opening one says it once, in the banner (`63`). |
| 4 Windows names | Fixed | `CON`, `PRN`, `AUX`, `NUL`, `COM1`–`9`, `LPT1`–`9` (any case, with an extension) are refused for folders, Project names and files; a job folder may not end in a dot. "Job folder cannot be CON: Windows keeps that name for itself" (`74`). "Con Edison" and "COM10" still pass. |
| 5 Reload before an autosave | Fixed | The waiting save starts on `beforeunload`, and a save under 48 KB goes keepalive. Five nudges, reload at once, Leave: the file on disk had moved 1.25 in. |
| 6 Esc on the schedule's "…" | Fixed | Esc closes the menu and returns focus to "…"; the card stays (`64`). |
| 7 "…" repeats the header | Fixed | The narrow-only rows lost to a later rule of the same weight; now two classes. At 1440 the menu has Copy, Paste, Fill (`64`); at 1024, where the header folds, all seven (`65`). |
| 8 Browser tooltips | Fixed | The first hover turns a control's `title` into Plot's tip (`promoteTitle` in `src/shell/tooltip.ts`); "Find (Ctrl+F)" becomes the label Find and the key Ctrl F (`66`). |
| 9 Issued PDF | Fixed | The toast stays 8 s with Open PDF, which shows the job-folder copy in a new tab from `/api/plots/pdf` (only a `.pdf` under the jobs root) (`67`). |
| 10 Polyline length | Fixed | "51'-4 3/4" (9.64 in)" on the 3/16" Sheet; paper inches alone on a No scale Sheet (`68`). |

### Smaller things (finding 11)

| Item | Now | Detail |
|---|---|---|
| "All 1 Sheets" | Fixed | "All Sheets" on a one-Sheet job; "All 3 Sheets" otherwise. |
| "place the floor plan on B1" | Fixed | The Create toast says B01. |
| Underlay file name runs off | Fixed | A flex box drew no ellipsis; the file name is a block now: "demo-floor-plan.pdf, p…" with the whole name in its tip (`71`). |
| Zoom caret cut at 800% | Fixed | Tighter gaps in the status strip; "3/16" = 1'-0"  800%" and its caret fit in Rayon's 264 px panel, and the scale word, not the caret, would give way first (`70`, `72`). |
| Phone card Location blank | Fixed | A blank Location suggests the room the schedule shows, greyed: "Office 104" (`73`). |
| History names | Fixed | "Place Device C-1-01", "Add Sheet B02", "Edit the title block: Site", "Delete C-1-02" (`69`). |
| Shortcut spelling | Fixed | The schedule row menu says Shift Z, Ctrl C, Ctrl V, Del, as every other menu does. |
| Refused name leaves the field blank | Not a bug | By design (Survey's rule): Enter keeps what he typed so he can fix it; leaving the field puts the old name back, which the re-walk confirmed. |
| Vertex right-click has no Delete vertex | Open | Alt-click, double-click and Del on a picked grip all remove it. The canvas menu is built without sight of the grip under the pointer; wiring it is a larger change than it is worth this pass. |
| Notes frame lands on the building | Fixed in round 7 | The desk reads the Underlay's ink and what is drawn; the frame goes in clear paper nearest the title block, or where least is drawn on a full sheet (`build-v3/round-7`). |
| Keyboard order: rail and tabs after ~50 stops | Open | The DOM puts the desk and dock first. Moving the rail first changes every chrome test's Tab walk; carried over. |
| Read-only tab looks editable | Fixed in round 7 | Fields show as plain values, leave the Tab order and say why; switches and verbs are disabled (`build-v3/round-7`). |
| No blank row to add a schedule row | Open | Rows are Devices: they come from the plan, the Unplaced well, or an Excel paste with new tags. The help line could say so; left for the schedule owner. |

## Score after the fixes

| # | Heuristic | Before | After | Why |
|---|-----------|--------|-------|-----|
| 1 | Visibility of system status | 3 | 4 | Issue ends in Open PDF on the job-folder copy; History says what each step touched; the Open list shows each file's state and time. |
| 2 | Match system / real world | 3 | 3 | A Shape's run is in feet; B01 everywhere. The Notes frame still lands on the building. |
| 3 | User control and freedom | 3 | 4 | Undo and redo of a rename move the file too; a reload no longer drops the last edit. |
| 4 | Consistency and standards | 3 | 4 | One tooltip, one shortcut spelling, one row design for Projects and Open. |
| 5 | Error prevention | 2 | 3 | Tab stays in the panel; names Windows cannot hold are refused. Read-only fields still look editable. |
| 6 | Recognition rather than recall | 4 | 4 | Unchanged. |
| 7 | Flexibility and efficiency | 4 | 4 | Unchanged. |
| 8 | Aesthetic and minimalist design | 3 | 3 | Clipped words fixed and the damaged-file error says it once; the Notes frame still covers the plan. |
| 9 | Error recovery | 3 | 4 | A damaged job is marked before it is picked, with its reason; an undo takes the file name back. |
| 10 | Help and documentation | 3 | 3 | Unchanged. |
| **Total** | | **31** | **36/40** | **Excellent.** The paper, the file and the lists agree. |
