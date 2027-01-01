# Bughunt 30: bughunt 29's left list, then the Patching Schedule with two PLTs in one job folder

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 29's "Left" list, items 1 and 3. Item 2 (a new floor's Sheet lands after the site plan), item 4 (A1's fail-secure words, ruled to stay) and item 5 (the panic-bar exit, elevator Typicals and the stacked IDF) were left alone. Part 2 takes the part earlier hunts touched least: no hunt had read the Patching Schedule's printed pages (D01, D02), and none had worked the job's Excel with a second PLT in the job folder. The Sample School went through what an installer and a network tech do to it: IPs, VLANs, masks and MACs typed in Excel, a duplicate row, a lowercase tag, a tag with spaces, a row with no tag, a new camera row, then Apply; typing in the desk's grid, a bad IP, a blank, undo and redo, reload; a copy of the job as a second PLT in the same folder, each with its own Excel; renames to the other PLT's name, to a name Windows refuses and to a new one, then reopen; a camera deleted while the Excel held edits; and Issue, with the D pages read against the Schneider guide (`docs/design/schneider-guide/`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 30"), and Isaiah may overrule it.

How: the Sample School came from `scripts/demo/make-site-jobs.ts` into a throwaway jobs root inside the worktree (deleted after). `plot` made the job edits; the job's Excel was edited the way Excel saves it, through SheetJS. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-30-desk.mjs`, one step per run). The issued set (25 pages) was read with `pdftotext` and D01 drawn with `pdftoppm`.

Tests: `test/bughunt-30.test.ts` (5). Each fails before its fix and passes after.

## Part 1: bughunt 29's left list

1. **Moving a closet leaves its drawn home run where it was (Medium). Fixed with a warning.** Issue now says "The home run to IDF 1 on B01 ends 49 ft from IDF 1's tag, so its cables measure to where the run ends. Drag the run's end to the tag, or move the tag back.", with Show me on the plan. It counts a run that ends more than 15 ft from the tag of the closet it names, on the same scaled plan; a run that stops at the closet door stays quiet. The Sample School as it ships, and IDF 1's tag put in IDF 110, say nothing (`issue-checks.ts runEndsAway`).
3. **The Issue dialog's file name hint and Description kept the default number (Low). Fixed.** Typing Revision 3 now reads "like "Job Rev 3.pdf"" and "Revision 3" as you type. A Description you typed stays, and a first issue's "Submittal" stays (`print-issue-record.ts`).

## Part 2: the Patching Schedule, its Excel, and two PLTs in one folder

### Found and fixed

1. **An IP typed in the job's Excel went to the wrong camera after a delete (High).** Deleting a camera closes the gap: delete C-1-02 and C-1-03 becomes C-1-02. When the job's Excel held his typed IPs, Plot kept the file as it was (bughunt 8), with the old tags. Apply matched by tag, so the IP typed on the C-1-03 row went to the camera that is C-1-03 now, the old C-1-04, and the deleted camera's row came back as a new Unplaced Device. Plot now notes which Device each tag was when it writes the job's Excel, and Apply carries each row to that Device's tag now. A row for a Device deleted since is listed under Not imported, "You deleted this Device in Plot after Plot wrote this file.", and not added back. The command line's "run it again with --block" line shows only when a row waits for a Block (`patching.ts retagPatchingRows`, `plot-store.ts`, `local-api.ts`, `commands-patching.ts`).

### Tried and held up

- **Excel round trip:** IP, VLAN typed as a number (20), mask, gateway and a lowercase MAC come in as typed; "wap-1-01" finds WAP-1-01; " C-1-05 " finds C-1-05; a pasted second C-1-04 row is listed, "This tag is in the file twice. Plot used the first row."; a new C-1-30 row comes in as an Unplaced Verkada camera on the next free port; the applied workbook goes to the backups.
- **Grid on the desk:** a typed IP saves and the Excel follows; "10.20.0.300" saves, the cell turns red and Issue says "C-1-07: IP 10.20.0.300 is not a real IPv4 address." with Show me; Delete blanks a cell; Ctrl Z and Ctrl Shift Z hold on disk; a reload keeps it.
- **Two PLTs in one folder:** each writes its own "<name> Patching Schedule.xlsx" and leaves the other's alone; `plot patching apply School` asks which PLT; renaming to the other PLT's name says "Sample School.plt already exists in this job folder. Pick another name."; "A/B", "CON", a blank and a capitals-only clash are refused in plain words; a rename onto a leftover workbook moves that workbook to the backups; a reload reopens the renamed job.
- **Port taken:** two cameras on SW-1-02 port 1 make Issue say "Port taken: C-1-01 and C-1-02 both land on SW-1-02 port 1."
- **D01 and D02 on paper:** Schneider prints no patching schedule (ruling 2026-10-07), so the pages were read against its schedule rules: bold centered headers, the closet heading on its own band and again at the top of D02 where the MDF's rows run on, the typed Location "MDF 120" printed "MDF (120)", "Unplaced" C-1-30 under its typed Location "Library", the title block and Sheet 7 of 25.
- **Phone width (390 x 844):** the Patching Schedule grid, the Issue dialog with its revision fields and both warning groups, and the Not imported list fit with no sideways scroll.

## Left, with a recommendation

1. **A row with no tag in the job's Excel is dropped without a word (Low).** A network tech who types an IP on a row with a blank Tag loses it; Apply says nothing. Recommend: list it under Not imported, "This row has no tag, so Plot can't tell which Device it is."
2. **The Patching Schedule names a stock camera "Camera" where N01 names its model (Low).** C-1-01 on N1 prints "Axis P3265-LV" on N01 and the Bill of Materials, and "Camera" on D01 (ruled 2026-10-14 for the stock Block). Recommend: print the model the Typical gives for the stock camera too, so D01 and N01 agree.
3. **The Issue dialog's hint says "Job Rev 3.pdf", not the job's own name (Low).** Recommend: name the file it will write, "Sample School Rev 3.pdf".
4. **Bughunt 29's left items 2, 4 and 5:** stand as they were.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended), `src/sheet/print-ui.ts` (one kind in the Show me list), `src/main.ts` (the job Excel's fetch, two lines). UI audit 32's Patching Tag column and Export words were not touched.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 411 files passed, 3 skipped; 4,191 tests passed, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.84 MB).
