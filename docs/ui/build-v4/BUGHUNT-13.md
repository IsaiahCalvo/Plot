# Bughunt 13: a three-floor job and the Two-Story sample

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Bughunt 12 walked one floor from New Project to Issue. This one stresses what a multi-floor job adds: one floor cut across two Sheets with match lines and key plans, an MDF plus an IDF per floor, backbones (one IDF to IDF), home runs, the riser with three floors, Plot's wall layouts beside hand-drawn ones tied to closets, panels with several boards, Move to Sheet between floors, renumbering Section B, In the set off and on, Lock, Compare and Update across a renumber, split view of two floors, the whole set, an Excel round trip on the Cable Schedule with a clash, two Issues with a revision between, and reopening. Then the breaks: a floor's plan taken off, a floor's Sheet deleted, a closet moved to another floor, long undo and redo chains, a reload mid-drag, and a second PLT copied into the job folder.

How: the Vite dev server on 127.0.0.1 with `PLOT_JOBS_ROOT` set to a throwaway folder in the worktree (deleted after), Chromium at 1440 x 900 through Playwright, one browser at a time, short step files. `plot` (headless) built most of the job, as an agent would, and every write goes through the desk's own actions. The samples came from `scripts/demo/make-site-jobs.ts`. Issued sets were read page by page with `pdftoppm -r 45` and set beside `docs/design/schneider-guide/` (riser, Drawing List, wall and panel layouts, schedules).

Job: folder "Hunt Thirteen", project "Pine Hill High School", job 26-113. B01 First Floor (west) and B04 First Floor East cut from one plan at 3/32" with match lines, B02 Second Floor, B03 Third Floor (later renumbered to B01 to B04 in floor order). MDF and IDF 1 on floor 1, IDF 2 and IDF 3 above; IDF 3 also has a fiber backbone to IDF 2. 9 cameras, 6 WAPs, a data outlet, 10 card readers, two ACPs (one with an added AC12), a hand-drawn owner rack tied to IDF 2 and a hand-drawn panel tied to IDF 3.

## Fixed

Tests: `test/bughunt-13.test.ts` (10).

### 1. A locked Cable Schedule was out of date the moment he locked it (High)
- Steps: draw a home run on a scaled plan, then Lock the Cable Schedule (G06) and Compare at once. Or Lock it, then Renumber Sheets in Section B.
- Expected: "Live" words stay; no changes until the job changes.
- Got: Compare clouded the home-run rows ("108 ft", "177 ft"); after the renumber it clouded a whole new Pathway column ("Home run to MDF"). Issue warned "G06 is locked, and the job changed since" though nothing had changed. The lock's copy of the job left the floor plans out, and with them the plans' scale, so the locked page measured no runs.
- Now: the copy keeps each plan's place and scale and leaves out only the picture's bytes (`lockCopy`, `recipes/page-state.ts`). Lock all 23 of the Two-Story sample's pages: none is out of date; Move to Sheet plus Renumber then marks exactly the 7 pages that changed, and Update all puts them live.
- Fixed in: 701814a.

### 2. A door on a floor with no panel landed in the MDF on H02 and nowhere on I01 (High)
- Steps: ACPs on floors 1 and 2, a card reader on floor 3 (IDF 3 has no panel). Read H02, I01 and the Cable Schedule.
- Expected: one panel, named the same on every page.
- Got: H02 drew door 301 on ACP-1-01 in the MDF, two floors down (the job's first panel). I01 said Termination Location "IDF 2 (208)" with no enclosure, and the Cable Schedule ran all four cables to "Access Control Panel" in IDF 3, a panel that does not exist. An installer would pull the cables to the wrong closet.
- Now: with no panel on its plan, a door takes the panel on its floor, else the nearest floor below, else the nearest above (`nearestFloorPanel`, `panel-layout/doors.ts`). I01 and the Cable Schedule always name the panel H02 lands it on (`panelFor`, `set-schedules/table.ts`): door 301 is ACP-2-01, board A, IDF 2 (208), on all three.
- Fixed in: 53876a8.

### 3. Importing the same Cable Schedule file twice flipped a Location back (High)
- Steps: Export the Cable Schedule, type "Main Office" in Location on CR-D-01-01 only (the door's REX, DC and LU rows keep the blank), Import. Import the same file again.
- Expected: the second import changes nothing.
- Got: the first import set Main Office on all four rows (one Device, one Location). The second said "Changed 3 cells on 3 cables" and blanked it; a third put it back. The import kept Plot's new rows as the next base, so the file's three untouched blank rows read as fresh Excel edits.
- Now: an import's own file is the base for the next import, as the custom tables already do (`markTableCopiedOn`, `fileCopy`, `tables/excel.ts`). The second and third imports say "Nothing changed." Desk and `plot schedule import` alike.
- Fixed in: 90187bb.

### 4. A match line could point at a draft and nothing warned (Medium)
- Steps: B01's match line says SEE B02. Turn In the set off on B02, then Issue.
- Expected: a warning, as a note pointing at a draft gets.
- Got: the PDF printed "MATCH LINE — SEE B02" on B01, B02 was not in it, and Issue said nothing.
- Now: "A match line on B01 says SEE B02, and B02 is a draft that is not in the set. Put B02 in the set, or point the line at another Sheet." with Show me (`matchDraft`, `issue-checks.ts`).
- Fixed in: e4e943c.

### 5. Bughunt 12, Left 2: a note pointing at a deleted Legend printed "the Legend" with no warning (Low)
- Steps: add "See {sheet:legend} for symbols." to B01, delete A02, Issue.
- Got: "See the Legend for symbols." and no warning; only the riser may be missing on purpose (a one-closet job), but the Legend, cover and Drawing List were exempt too.
- Now: only the riser stays exempt. Issue says "Note 4 on B01 points at the Legend, and the set has none. It prints "the Legend" instead." (`note-refs.ts`).
- Fixed in: 701814a.

### 6. Bughunt 12, Left 1: D01's Location printed the Sheet number when Plot found no room (Low, ruled)
- Got: "B01" between "Office 103" and "Lobby".
- Now: blank. "Unplaced" still prints for a Device on no plan. The Excel file keeps its own Sheet column. Ruling recorded (`patching.ts`).
- Fixed in: 701814a.

### 7. `plot sheet plan --scale` on a Sheet that already had the plan kept the old scale (Medium, agents)
- Steps: `plot sheet plan <job> B01 --file plan.pdf --scale '3/32" = 1'-0"' --at 2,2` on a B01 already holding that plan at 3/64".
- Got: the reply said 3/64" and the plan stayed the same size; --scale was dropped without a word, so the floor could not be cut across two Sheets. (A new Sheet took it.)
- Now: a scale he gives wins over the old plan's (`keepScale: false`, `commands-plan.ts`).
- Fixed in: 701814a.

### 8. Drawing the match line back on the other Sheet stacked two lines (Low)
- Steps: draw a match line on B01 to B04 (Plot draws its partner on B04), then draw the same line on B04 to B01, as on paper.
- Got: two match lines on top of each other on B04, two labels, and `matchline list` showed B04/1 and B04/2.
- Now: "This Sheet already has that match line to B01." (`drawMatchLineOn`).
- Fixed in: 701814a.

### 9. A note's `{sheet:B04}` said "the set has no such Sheet" while B04 was in the set (Low, words)
- Steps: type "Continued on {sheet:B04}." in a note, where B04 is a floor plan.
- Got: Issue said "points at {sheet:B04}, and the set has no such Sheet"; the Notes pane said "{sheet:B04} finds no Sheet in this set". Both false: references follow only pages Plot draws.
- Now: Issue: "Note 4 on B01 points at {sheet:B04}, a page you draw. A note follows only pages Plot draws, so it prints "the drawing". Type B04 as plain words." The Notes pane says the same.
- Fixed in: 744ace9, 5004763.

## Left, with a recommendation (all five done 2026-10-07)

1. **Move to Sheet onto another floor keeps the Device's floor (Medium).** C-1-03 moved to the Second Floor plan stays floor 1: its tag, closet, riser band and the Cable Schedule's "Floor 1" heading all say floor 1 until Renumber (which gives C-2-04 and floor 2) and Send to (which moves its cable). That is the bughunt 8 brief (keep tag and landing). Recommend Move to Sheet across floors say so in its toast: "C-1-03 is on B03 (floor 2) and keeps its floor 1 tag and closet. Renumber it for floor 2."
   - Done: Plot keeps the tag and closet, as the bughunt 8 brief says, and the toast now says so with a Renumber now button: "Moved C-1-01 to B02 (floor 2). It keeps its floor 1 tag and closet until you renumber it." Renumber now gave C-2-02 on floor 2 on the desk. A toast that offers a step always shows now and the save no longer wipes it (`move-to-sheet-ui.ts`, `main.ts`).
2. **A default Verkada door fills an AC43's 12 V AUX (Medium).** Eight A6 doors on two AC43s: each AUX feeds four motion sensors, 260 mA of 250 mA, and Issue warns twice on Plot's own choice of boards. Recommend Plot power the fourth sensor from an unused reader port, as the AC41 ruling does, or put three A6 doors on a board.
   - Done: Plot never draws its own pick overloaded. Sensors fill the 12 V AUX in port order; the next goes to AUX2 on an AC62, else to its own door's reader + and − when that port has room. Verkada's AC43 datasheet gives "1x 12V @ 250mA" AUX and "< 600 mA per reader power port", so Door 4's DS160 (65 mA) shares the AD34's port (250 mA). Eight A6 doors on two AC43s: no warning, H02's Power Budget has a 12 V AUX row per board (195 of 250 mA), the note and the Termination Schedule name doors 104 and 108 and say where L2 Red and Black land. A typed AC42 (250 mA reader port) still warns. Door count rule unchanged. Ruling and sources in `typicals-decisions.md` (`rex-power.ts`, `catalog.ts`).
3. **The whole set grid hides small schedules under their names (Low).** G01 (Enclosure Schedule) and K01 read blank in the grid: the tile's name sits over the table at the top left. Recommend the name sit above the tile.
   - Done: a page's name always sits above its page, never on it. Zoomed so far out that the gap is shorter than the name, the name is cut to the gap, and leaves when the gap is too thin to read (`set-page.ts`).
4. **Two PLTs in one folder both read "Pine Hill High School" in the title bar (Low).** A copied PLT keeps the project name, so the title bar cannot tell them apart. Recommend the title bar add the file name when the folder holds two PLTs.
   - Done: when the open file's name is not the project name, the header shows it on a second line ("Pine Hill Copy.plt"), and the tooltip always names the open file (`context-rail.ts`, `open-file-name.ts`).
5. **A third-floor Sheet with its plan taken off prints Devices on blank paper, with no warning (Low).** Recommend an Issue line: "B04 has Devices and no floor plan."
   - Done: Issue says "B03 has 2 Devices and no floor plan, so they print on blank paper. Place a floor plan on B03, or move the Devices to a Sheet that has one." with Show me. A plan drawn by hand with lines does not warn (`issue-checks.ts`).

## Checked and fine

- **One floor on two Sheets:** `sheet plan --at` on each, the key plan on both with its own part hatched, match lines and their partners, MATCH LINE — SEE B02 on the paper, Renumber Sheets carries match line targets, key plans and Devices.
- **Closets and riser:** MDF, IDF 1 to 3 on three floors, backbones with typed cables, an IDF to IDF fiber, closet spots, the riser's three bands; moving IDF 3 to floor 2 re-homes its Devices to the nearest closet and the riser follows.
- **Wall and panel layouts:** Plot's G pages per closet; a hand wall layout (plywood, rack, patch panel, switch, UPS) tied to IDF 2 and a hand panel layout tied to IDF 3 show in the riser's closet boxes and on G01; an added AC12 on ACP-1-01.
- **Split view:** left and right with B01 and B02, Zoom plans together follows Ctrl+wheel in both panes; whole set grid.
- **Undo and redo:** five drags, five Ctrl+Z back to the start on disk, five Ctrl+Shift+Z to the end. A reload mid-drag reopens the job with the last save.
- **Delete a floor's Sheet:** its Devices go Unplaced, Issue lists them, the revisions drop the Sheet, `undo` brings it all back.
- **Excel round trip with a clash:** "Plot and Excel disagree on 1 cell … C-01-01 Location: Plot Hall 101, Excel Lobby 100", then `--keep excel`.
- **Issue twice:** Rev 0 then Rev 1 with a camera between; the cover says Revision 1, the Drawing List and title blocks carry both rows; In the set off drops B02 from the count and the list.
- **Two PLTs in one folder:** each writes its own Excel and history; an edit to the copy never reaches the open job.
- Read against the Schneider guide: cover, Legend, Drawing List with its Revision and RFI logs, riser bands and closet boxes, Enclosure, Cable, Board, Point and Camera schedules, H02 and H03 with their terminations and power budgets, L01, T01.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 333 files, 3650 passed, 3 skipped, 0 failed.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (36 files, 13.53 MB).
