# Bughunt 12: a brand-new job, start to finish

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. One real-size walk on the desk the way Isaiah starts a job: New Project, a floor plan PDF, walls and a door opening, Devices of four systems, closets, the generated pages, schedules, a revision, split view and the whole set, Lock and Compare, Issue, then rename, a second PLT in the job folder and reloads in the middle of edits. Nothing here repeats BUGHUNT-1 to 11 or goes against a dated ruling in `typicals-decisions.md`.

How: the Vite dev server on 127.0.0.1 with `PLOT_JOBS_ROOT` set to a throwaway folder in the worktree (deleted after), Chromium at 1440 x 900 through Playwright, one browser at a time, short step files run against a fresh page each time. The floor plan was `scripts/demo/demo-floor-plan.pdf`. `plot` (headless) made the odd extra edit and the second job. The issued sets were read page by page with `pdftoppm -r 70` and set beside `docs/design/schneider-guide/img/` (riser, Drawing List, schedules, panel layout).

Job: folder "Hunt Twelve", project "Oak Ridge Middle School", job number 26-112. B01 placed at 1/16" = 1'-0" (Plot read the plan's own 1/4" note), three walls and a door opening, 2 cameras, a Door with its contact, a card reader, a push button, 2 WAPs, a switch and an ACP; Typicals A6, N1 and W1 came in by default; MDF then IDF 1 and IDF 2; 16 to 18 Sheets.

## Fixed

Tests: `test/bughunt-12.test.ts` (6).

### 1. Three doors printed the same name, D-1-01 (High)
- Steps: drop a Door with its contact, then a card reader and a push button a few feet away from it (not close enough to belong to it), and an ACP. Open I01, H02 and the Termination Schedule.
- Expected: one name per door.
- Got: H02's Termination Schedule listed Door 1, Door 2 and Door 3 all as D-1-01; I01 had two rows both called D-1-01. A door led by a reader or button took its name from that Device's own number (CR-1-01 gives D-1-01), which the real Door D-1-01 already had. A lone push button also took a whole door port on the panel, though the Door Schedule and I01 did not count it as a door.
- Now: a door led by a reader, contact or REX takes its own number unless a Door Block's tag or an earlier door has it; then the next free number on its floor (CR-1-01 prints D-1-02 here). I01, the H Sheets and the Termination Schedule read the same names. Hardware leads a door on the panel only from the Doors Category, as on the Door Schedule, or when it sits on a door Typical. Ruling added (`doorNameBook`, `door-schedule.ts`).
- Fixed in: a031129.

### 2. A reload during a save opened a job called "undefined" (High)
- Steps: drag a Device and reload the page within a moment, while the title still says Saving. Sometimes it takes two tries.
- Expected: the job opens again, with the drag.
- Got: the Projects page in red, "That PLT is not on disk". The reload cut off the save's reply after its "200"; the desk read the missing path as the word "undefined", kept it as the tab's open file, and the next load asked the server for a job of that name. The server log showed `ENOENT … jobs/undefined`.
- Now: a reply with no readable body is no answer: the save says "Not saved. Plot didn't hear back from its local server." and tries again (`save-guard.ts`). The tab only reopens a path that ends in .plt (`sessionPathOk`, `boot-plot.ts`). Eight rounds of drag-then-reload after the fix all reopened the job with the drag kept.
- Fixed in: 296d856.

### 3. No Block for a data drop (Medium)
- Steps: open the Stencil and search "data", or look for a data outlet in any group.
- Expected: Eastern DataComm's most common Device, the data outlet, is there to drop.
- Got: "Nothing matches "data"." Plot had the J1 to J3 data outlet details (T Sheets) but nothing to place that uses them, so a data drop could not go on a plan, the Cable Schedule or the riser.
- Now: a "Data outlets" group with a **Data outlet** Block (tag DO-1-01, the telecom triangle, blue in EDC color). It takes J1 (two-jack wall outlet) by default, home-runs its cables to the closet and lands on the switch with Land all, like a WAP. An old job gets the Block the next time it opens. Search finds it by "data", "drop", "jack" or "outlet". Issued on a test job: the Legend draws the triangle and DO, G03 lists DOA-01-01 and DOB-01-01, T01 draws J1.
- Also: a J outlet's default cable counted one cable for two jacks. J1 now takes (2) A1 and J2 (4) A1.
- Fixed in: 47da156.

### 4. The whole set filled only one pane after a split (Medium)
- Steps: Split in four, then pick "Whole set: grid" (or "one column") from the same menu.
- Expected: the whole set fills the desk; the split comes back when he picks it again.
- Got: the whole set sat in the top-left quarter (563 x 447 px), cut off, with the rest of the desk empty. It measured the desk before the split gave it back.
- Now: the split hides its panes at once, before the whole set lays out (`beforeWholeSetShows`), so the board takes the whole desk (1132 x 900 px) from any split.
- Fixed in: 542ae76.

### 5. Deleting the riser asked first, then refused (Low)
- Steps: with two closets, right-click C01, Delete…
- Expected: say why it can't go, or don't ask.
- Got: "Delete C01, Security Systems Riser? Nothing drawn on it goes with it. Ctrl Z brings it all back." Then, on Delete Sheet, a red toast: "Plot draws the riser from your closets. To drop it, leave the job with one closet." A detail Sheet (L01, O01) did the same.
- Now: the desk says why straight away and opens no question (`sheetDeleteRefusal`, shared with the delete itself). The empty-Sheet line, which read as if nothing would be deleted, now says "You drew nothing on it, so nothing else goes."
- Fixed in: 39869fb.

### 6. Two name messages said less than their twins (Low, words)
- Steps: New Project with the job folder "..". Then, with Oak Ridge Gym.plt and Oak Ridge MS.plt in one folder, rename Oak Ridge MS to "oak ridge gym" (Name field or the Menu).
- Got: "Job folder needs a real name, not a dot" with no full stop, when every other name message ends with one. The rename said "Oak Ridge Gym.plt already exists in this job folder. Pick another name.", though New Project, for the same clash, says why: Windows counts the two names as one file.
- Now: "Job folder needs a real name, not a dot." and the rename gives New Project's words: "… Windows counts names that differ only by capitals as the same file, so pick another name." (`names.ts`, `plot-store.ts`).
- Fixed in: 34c94ba.

## Left, with a recommendation

1. **A Device's Location prints its Sheet number when Plot finds no room (Low).** WAP-1-01 sat where no room label was within reach, so D01's Location column printed "B01" between "Office 103" and "Lobby". The code says this on purpose ("the room, or the Sheet when no room is set"), so it stays. Recommend a blank cell, since "B01" reads like a room number; the Excel file already has its own Sheet column.
2. **A note can point at a page the set no longer has (Low).** Add "See {sheet:legend} for symbols." to B01, delete A02: the note prints "See the Legend for symbols." and nothing warns. Recommend an Issue warning: "Note 4 on B01 points at the Legend, and the set has none."
3. **A cable tag can repeat when a reader-led door and a Door share a number (Low).** Fix 1 gives each door its own point name, but cable tags still carry the lead Device's own number (CR-D-01-01 for CR-1-01). If D-1-01 later gets a door Typical too, both doors' reader cables read CR-D-01-01. Recommend the cable tag take the door's point number, the way SE-011 writes it; that touches every door cable tag, so it wants its own slice. Done in the unique cable tag slice: a Device whose tags would clash takes its door's number (CR-D-01-02 for D-1-02); tags that never clashed stay as they were (`tag-number.ts`, `test/cable-tag-unique.test.ts`).
4. **Deleting a closet with Devices, or a Typical in use, has no question (Low, by design).** The MDF with 10 home runs went at once (they moved to IDF 1); N1 with 2 cameras went at once and took O01 with it. Ctrl+Z brings each back whole and the toast names the step, as the rulings want. Recommend saying what moved in the toast: "Deleted MDF · its 10 Devices now run to IDF 1."
5. **UI audit 13 left the samples with an Issue warning (not this hunt).** See Tests: `test/bughunt-1-left.test.ts` fails on the branch tip. Recommend that round rewords A1's fail-secure sentence or marks it expected.
6. **The Vite dev server stops seeing file changes (environment).** On this machine edits needed a server restart to show; nothing in Plot.

## Checked and fine

- **New Project:** empty, spaces, "a/b", "CON", "Job.", "What?", "A:B", "Lobby*", "<x>", "..", 300 characters and "Café Ñ #1" each get a plain message or work; a taken name and its lower-case twin are refused with the Windows words.
- **Floor plan:** Place floor plan opens the real file chooser; the PDF's own scale note is read ("This plan says it is drawn at 1/4"…") and it goes on at 1/16" = 1'-0"; the room names fill each Device's Location.
- **Walls and a door opening:** W and H from the command line, one undo step each.
- **Devices of four systems:** cameras, Door, contact, reader, push button, WAPs, switch, ACP; Typicals A6, N1 and W1 come in by default with their detail Sheets (L01, O01, T01) and schedules (D01, G01 to G04, H01, H02, I01, N01).
- **Closets:** add, Land all, a second closet draws C01, deleting the MDF moves its home runs to IDF 1; Links says "No problems".
- **Schedules:** a typed Description and a two-row, two-column paste from Excel land as one undo step each ("Undo Edit 4 schedule cells").
- **Revision and Issue:** Add revision on the title block; Issue records Rev 1 and Rev 2, writes "Oak Ridge MS Rev 2.pdf", and says "Issued 18 Sheets on 11x17" with Open PDF. Page by page against the Schneider guide: the cover, Legend, Drawing List with its revision columns, riser bands and closet boxes, Enclosure, Cable, Board and Point schedules, H02's terminations and power budget, and the J1 and N1 details read as before.
- **Lock, Compare, Update:** Lock G02, add a camera, G02 says "Out of date", Compare clouds 3 changes, Update makes it live; Ctrl+Z and Ctrl+Shift+Z step through.
- **Split view and the whole set:** left and right, four, one view, grid and one column, Page Down (after fix 4).
- **Rename and reopen:** the Name field and the Menu rename the PLT and its Excel, Ctrl+Z renames it back, reload keeps it; a bad name keeps the old one with a message.
- **Two PLTs in one job folder:** both list on Projects and in Open another PLT, each opens on its own.
- **Reload mid-edit:** a drag, a schedule cell, a note being typed (after fix 2): the reload asks first while saving and the edit is on disk after.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 330 files, 3633 tests. The 4 failures that were this hunt's (two Stencil lists, the new-Project defaults list, and a test run against a file mid-edit) pass now. 2 failures are not this hunt's: `test/bughunt-1-left.test.ts` finds L01's fail-secure sentence on a Fail Safe Typical in both samples, a warning UI audit 13 added (8637e93). It fails the same on the branch tip without these commits; left to that round.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (36 files, 13.52 MB).
