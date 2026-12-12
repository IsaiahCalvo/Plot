# Bughunt 8: a real-size job, copy and paste across floors, closet renames and the job's Excel

2026-10-03, on `claude/gallant-brahmagupta-12ilw6`. A job the size of a real high school, built with `plot` and then worked on the desk the way an EDC estimator would: the dev server (`npm run dev`'s Vite, port 5188) on a throwaway jobs root under the worktree (`.bh8/root`, deleted after), Chromium at 1440 x 900 through Playwright, one browser at a time, then 390 px. Each issued set went through `pdftotext -layout`; B01, C01 and H03 were looked at with `pdftoppm -r 100`. I read BUGHUNT-5, 6 and 7, CLI-E2E-2, DECISIONS-AUDIT-5 and the end of `typicals-decisions.md` first; nothing below repeats them or goes against a dated ruling.

**The job:** "Oak Ridge High School", 3 floors (B01 to B03, each with a floor plan), MDF (108), IDF 2 (210), IDF 3 (310), 63 Devices: a Switch Device per closet; ACPs as a typed AC42 (floor 1), a typed AC41 (floor 2) and a blank Model (floor 3); 17 Verkada cameras (CD53, CB53-E, CD43, CM42); A6 doors, C2 doors and an M4 gateway (a "GW" Block made with `block add --figure gateway --typical M4`); a TD53 intercom; 6 WAPs; a V17 head end, a V18 amplifier on zones "1, 2" and 8 speakers; a master clock and 4 clocks; a LENS IP head end, ATS, an IP button and 4 strobes. Land all, the paging and clock risers, then Issue (27 pages).

Scripts: `scripts/bughunt-8-desk.mjs` (timing, copy and paste across Sheets, Cut to another floor, closet rename, a pick across two Sheets, Issue, phone), `scripts/bughunt-8-excel.mjs` (the job's Excel round trip), `scripts/bughunt-8-kit.mjs`. Pictures in `bughunt-8/`. Tests: `test/bughunt-8.test.ts` (7).

**Count:** 13 findings: 8 fixed, 5 left with a recommendation. The 5 left were fixed the same day (marked under each).

## Fixed

### 1. A save wrote over IPs he typed into the job's Excel (High)
- Steps: Plot writes `Oak Ridge High School Patching Schedule.xlsx` beside the PLT. Type three IPs and a new row C-2-09 into it in Excel. Before pressing "Apply the job's Excel", make any edit in Plot (the desk saves after every edit; `plot device move` did it too).
- Was: every save rewrote the workbook from the job, so the IPs and the new row were gone without a word. The spec says edits in that workbook "come back by tag"; they never got the chance.
- Now: Plot writes over the job's Excel only when it holds nothing the job lacks: it is what Plot last wrote (Plot keeps a note of those rows in the job's `.plot-backups` folder), or every row in it is already in the job (he applied it). Otherwise it leaves his file and says once: "Your job Excel has edits Plot lacks. Apply them now, or later from the Patching Schedule.", with an **Apply** button on the notice. `plot` replies with the same words under `excel`. After the apply the next save writes the workbook again, IPs included. A job saved before this rule has no note yet, so its first save writes as before. `plot-store.ts` (`writePatchingSidecar`), `patching-sidecar.ts`, `save-guard.ts`, `main.ts`.
- Looked at: `bughunt-8/e1-kept-toast-1440.png` (the notice), `e2b-applied-from-notice-1440.png` (applied from the notice; C-1-01 reads 10.20.0.10). One Ctrl+Z takes the apply back; redo brings it again.

### 2. "Apply the job's Excel" said "Updated 6 Devices" for 3 changes (Medium)
- Steps: the same workbook (three IPs) applied.
- Was: ACP-1-01, AMP-1-01 and ACP-2-01 were counted as updated with nothing changed: setting their Location again reordered the Device's keys, and the check compared the JSON text. An Excel that matched the job still made an "Import Patching rows" undo step and said it updated Devices.
- Now: a Device counts as updated only when its description, a network field or its Location changes by value. The same apply says "Updated 3 Devices, added 1 Unplaced." (`applyPatchingExcelOn` in `patching.ts`).

### 3. A row he added to the job's Excel with only a tag was dropped with no word (Medium)
- Steps: add a row "C-2-09" under the last row, nothing else filled, and apply.
- Was: Plot reads its own closet headings ("MDF (108), switch by others", a row that fills only Tag) as headings and skips them; a new Device row with only its tag looked the same and vanished. The report said nothing.
- Now: a tag-only row is a heading only when it is not shaped like a tag (letters, then parts joined by dashes). C-2-09 comes in as an Unplaced camera, and the report lists it.

### 4. A pasted camera stayed on the first camera's switch, with a blank port (Medium)
- Steps: copy C-1-05 (SW-1-01 port 5) on B01; paste on B03, or Cut and paste to move it to the third floor.
- Was: the copy kept the switch name and dropped only the port, so C-3-06 ran to the MDF's SW-1-01 "port " (blank), not to IDF 3's switch. Cameras dropped fresh land on their own closet's next free port by rule.
- Now: a copy starts with no switch, port, IP or MAC, so it lands as a new drop does: C-3-06 on SW-3-01 port 8; three cameras pasted on B02 take SW-2-01's next ports. A closet he set by hand stays with a copy on its own floor and is dropped on another floor, where the floor rule homes it (`carriedFields` and `copyPicks` in `edit-transform.ts`). Pictures: `03-paste-b02-1440.png`, `05-paste-b03-1440.png`.

### 5. A pasted card reader joined the first reader's door (Medium)
- Steps: copy CR-1-01 (door 101) and paste it 6 in away to make the next door.
- Was: the copy kept "101" in its Door field, so Plot grouped it into door 101 as a second reader: no door port, no Termination Schedule row, no Door Schedule row of its own, and no warning. On another floor it joined floor 1's door 101 too (the Door field groups job-wide).
- Now: a copy drops the door number, as it drops the IP; it is its own door until he types its number, and a copied reader, contact and REX still group by where they sit.

### 6. An M4 gateway in a Block he made had no line on the riser (Medium)
- Steps: the "GW" Block (`--figure gateway --typical M4`, no Category) with GW-2-01 on the AC41.
- Was: C01's IDF 2 listed "To Card Readers with PIM (Typ. of 1): CR-2-03" and nothing for the gateway: the riser reads a Device's system from its Typical's kind, and M4's kind is "misc", then from the Block's Category and name, which say nothing.
- Now: when neither names a system, the Typical's title and subtitle are read too ("Wireless Lock Gateway (Schlage PIM400-485)" is access). C01 adds "To Schlage PIM400-485 Gateways (Typ. of 1): GW-2-01", as ruled (`deviceSystem` in `closet-homes.ts`). Picture: `c01-riser-gateway.png`.

### 7. Two PIMs on one AC41 both landed on AUX as if each were first, and the gateway's page said "Door Type" (Medium)
- Steps: the AC41 with a C2 door (203) and the M4 gateway (GW-2-01), both on the AUX cassette (Part 1 of today's work put the gateway there).
- Was: H03 printed AUX A, B, +, − for both PIMs, and the budget counted both from the board. Verkada's page says the hubs are "daisy chained to AUX/Door 1 RS-485 inputs" and "Each hub must be powered individually. AC41/AC42: Can draw power from other door ports or an external power supply for each additional PIM." The gateway's block read "Typical Terminations: Door Type M4".
- Now: PIMs on an AC41 chain on the AUX RS-485 in door order, as on the AC42's Door 1: the second prints "AUX A (chained)", "AUX B (chained)" and "Separate 12 VDC supply +/−", draws nothing from the board (H03's budget: 1,780 mA), and a fifth warns "share the AUX cassette". A C2 door still takes its door port (ruled). The block reads "Gateway Type M4". `build.ts`, `terminals.ts`, `check.ts`, `draw-wiring.ts`. Picture: `h03-ac41-aux-chain.png`.

### 8. A switch Land all named for its closet kept the old name after a rename (Low)
- Steps: IDF 2 with no Switch Device; Land all makes "SW-IDF 2"; rename the closet "IDF 2 East".
- Was: G02, the Patching Schedule and the cable schedule read "IDF 2 East" over "SW-IDF 2".
- Now: a switch Land all named "SW-" plus the closet's name follows the new name in the same undo step ("SW-IDF 2 East port 1"); a name he typed, or a Switch Device's tag, stays (`renameClosetSwitch` in `model.ts`).

## Left, with a recommendation

1. **Moving a Device to another floor makes a new Device (Medium).** The desk has no "move to Sheet": Cut on B01 asks "Renumber / Leave a gap / Cancel", and Paste on B03 makes C-3-06, a new Device with no IP, MAC or Excel history, and the old tag's rows in the Patching Schedule and History end. Two undos put C-1-05 back on SW-1-01 port 5, so nothing is lost, but the IP he typed does not travel. Recommend a "Move to Sheet" on the right panel and the context menu that keeps the Device (and its IP and MAC), takes the new floor's next tag, and lands its cable on the new closet's switch, one undo step, as "Send to IDF 1" does for closets.
   - **Fixed (2026-10-03), as the coordinator asked.** Right-click a picked Device, **Move to Sheet**, and pick a floor plan; the command bar's "Move to Sheet…" opens the same list. `plot device move <job> C-1-05 --sheet B03 [--to x,y]` does it from the command line. The Devices stay the same Devices: id, tag, IP, MAC, cable, Typical and landing all stay, at the same spot in the Viewport unless `--to` (held inside the new frame), one undo step ("Move C-1-05 to B03"). The coordinator's brief keeps the tag and the landing, not the new floor's tag and closet the recommendation named: Renumber gives it the floor's tag, and the closet card's Send to moves its cable, each its own step. `move-to-sheet.ts`, `move-to-sheet-ui.ts`, `context-menu.ts`. Pictures: `bughunt-8/m1-menu-1440.png`, `m4-on-b02-1440.png`.
2. **"Apply the job's Excel" sits in the Patching Schedule's More (…) menu (Low).** The new notice carries an Apply button (fix 1), but with no notice he must know the menu. Recommend a visible button beside Import .xlsx when the job's Excel holds edits Plot lacks, the same test the save now makes.
   - **Fixed (2026-10-03).** When the job's Excel holds edits Plot lacks (the save's own test, `patchingExcelHoldsEdits` in `plot-store.ts`), the Patching Schedule's toolbar shows **Apply Excel edits** before Import .xlsx, and an amber line under the title says "Your job Excel has edits Plot lacks. Press Apply Excel edits to bring them in." The desk asks when the job opens, when the Patching Schedule opens and when the window gets focus back (from Excel); every save answers too. After the apply the next save writes the workbook and the button goes. The More menu keeps "Apply the job's Excel". Picture: `bughunt-8/l2-apply-in-toolbar-1440.png`.
3. **A row added in Excel takes the stock Block for its prefix (Low).** C-2-09 came in on the stock "C" Block (Axis, N1) in a job whose cameras are all Verkada. Recommend the Block this job uses most for that prefix, then the stock one.
   - **Fixed (2026-10-03).** A new tag takes the Block this job uses most among the IP Blocks that tag the same way (`ipBlockForTag` in `patching.ts`); with none of that prefix in the job, the stock Block. C-1-09 added in a CD53 job comes in as "Verkada CD53".
4. **Renaming the job file deletes its Excel (Low).** `renamePlot` writes the new workbook from the job and deletes the old one, so Excel edits not yet applied go with it. Recommend the same keep rule there: carry the old workbook over when it holds edits.
   - **Fixed (2026-10-03).** A rename moves the workbook to the new name before the save (`carryPatchingSidecar` in `plot-store.ts`); it is never deleted. The save's keep rule then sees it under its new name, so edits not yet applied stay, and the desk's rename notice and `plot job rename` (under `excel`) say "Your job Excel has edits Plot lacks", with Apply on the desk. A workbook already under the new name goes to the job's backups as "replaced-<time> ...xlsx". When Excel holds the old file open (Windows), it is copied and the old one stays.
5. **Each `plot` command takes about 1.8 s (Low, for agents).** The 63-Device job took about 80 commands and 5 minutes to build; most of it is starting Node and reading the 4 MB PLT. `plot act` takes several actions in one step, but `device add` cannot be batched. Recommend `plot device add` take a list (`--from devices.json`) as one undo step.
   - **Fixed (2026-10-03).** `plot device add` takes `--at` more than once (one Device at each spot, the same flags) or `--from` a JSON list, a CSV file or `-` (stdin), each row holding the command's flags; all of it is one undo step ("Place 3 Devices"), and one bad row writes nothing (`device-batch.ts`). Most of the 1.8 s was Node stripping the types of about 700 TypeScript files on every start; `bin/plot.mjs` now keeps the stripped files in the system temp folder (`bin/ts-cache.mjs`, off with `PLOT_TS_CACHE=0`), so `plot help` and `device list` take about 0.7 s. `docs/agents/plot-for-agents.md` and the plot skill say so.

## Checked and fine

- **Speed at 1440 x 900 with 28 Devices and a floor plan on B01**: the job opens to the desk in 3.5 s; 20 wheel zooms run at 17 ms a frame (worst 17 ms); a middle-button pan the same; dragging one camera 34 frames, 95th percentile 17 to 50 ms, worst 83 to 133 ms on the first frame (the pick). Issue: 27 Arch D pages in 5.0 s from `plot`, 6.5 s from the desk.
- **Copy and paste**: Shift picks three cameras ("Copied 3"); Paste on B02 makes C-2-06 to C-2-08 with their Typical; one Ctrl+Z takes all three back, redo brings them again.
- **A pick on two Sheets**: a pick on B01, then Shift-pick on B02, leaves only the B02 Device picked; Delete takes WAP-2-01 alone, never a Device out of view.
- **Closet rename after landing**: IDF 2 to "IDF 2 East" in the Closets pane is one step ("Undo Edit Closet"); its cables stay on SW-2-01; the riser, G02, the Patching Schedule and the cable schedule print the new name (6 places in the set); undo puts "IDF 2" back.
- **Undo after each step**: drag, paste, cut, Excel apply and rename each take one Ctrl+Z, and redo repeats them.
- **Issued set**: B01 to B03 show every tag in its split bubble; C01 draws three closets with the backbones; H01 to H03 match the panels (AC42, AC41 with AUX, Plot's AC42 pick for the C2 doors on floor 3). Warnings read as expected (no Drawing Scale on the plans, LENS, clock converter, Typical numbers).
- **Phone width (390 px)**: no sideways scroll (scrollWidth 390).
- No console errors in any walk.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`, after the last code change: 251 files passed, 3 skipped (env-gated); 3014 tests passed, 3 skipped, 0 failed. New: `test/bughunt-8.test.ts` (7), and `test/audit-5-left.test.ts` (3) for the two decisions audit 5 items.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (34 files, 13.04 MB).
