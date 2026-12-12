# Bughunt 31: bughunt 30's left list, then a door set's Typicals, copy and paste, undo and the Bill of Materials

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 30's "Left" list, items 1 and 3. Item 2 (D01's "Camera" against N01's model, which an earlier ruling chose) and item 4 were left alone, as were the panic-bar exit, elevator Typicals, the stacked IDF and A1's fail-secure words. Part 2 takes a part earlier hunts touched least: the Sample School's door set worked the way a drafter does it. A door (reader and contact) copied and pasted on its plan, undone and redone; a door given another Typical, a camera Typical, and a Verkada door from the EDC library; a Typical deleted while a door used it, then Renumber Typicals; every step undone; codes typed blank, with a space, and onto a code in use. After each step the Bill of Materials (G06), the Access Control Point Schedule, the head end and the Legend (A02) were read, and the set issued, against the Schneider guide (`docs/design/schneider-guide/`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 31"), and Isaiah may overrule it.

How: the Sample School came from `scripts/demo/make-site-jobs.ts` into a throwaway jobs root inside the worktree (deleted after). `plot` made the job edits; the job's Excel was edited the way Excel saves it, through SheetJS. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-31-desk.mjs`, one step per run; `scripts/bughunt-30-desk.mjs apply` for the job's Excel). The issued set was read with `pdftotext` and A02, G06 and L01 drawn with `pdftoppm`.

Tests: `test/bughunt-31.test.ts` (5). Each fails before its fix and passes after.

## Part 1: bughunt 30's left list

1. **A row with no tag in the job's Excel was dropped without a word (Low). Fixed.** A row with a blank Tag and an IP typed on it now shows under Not imported as "No tag", "This row has no tag, so Plot can't tell which Device it is. Its IP is 10.20.0.77." It names the first thing the row holds so you can find it in Excel. A blank row stays quiet. The desk's review dialog and `plot patching apply` both list it (`patching.ts untaggedPatchingRows`, `excel-import.ts`).
3. **The Issue dialog's hint said "Job Rev 3.pdf" (Low). Fixed.** It now names the file Issue writes, the open PLT's name: "Sample School Rev 3.pdf", and follows the Revision you type. Checked at 1440 x 900 and 390 x 844 (`main.ts openPrintPrompt`, `print-ui.ts`, `print-issue-record.ts`).

## Part 2: the door set

### Found and fixed

1. **The Sample School lost its "For Review" status at the first save (Low).** The sample set the Project's status to "For Review", which is not one of the statuses Plot lists. Every Sheet stamped it, but the saved file can't keep it, so after any save the Project panel read None while every title block still said For Review. The sample now sets it as Custom with the words "For Review", the way the rebuild proof already does, and Plot refuses a status it does not list: "Pick a status: Submitted, For Record, As Built, None, Custom." (`make-site-jobs.ts`, `front-matter.ts`).

### Tried and held up

- **Copy and paste a door:** a box around CR-1-02 and DC-1-02, Ctrl C, Ctrl V on B01 adds CR-1-07 on A1 with cable L and DC-1-07. The Bill of Materials counts A1 6, card readers 7, contacts 8, MR52 boards 3, and L1 to L4 one run more each; the Access Control Point Schedule gives the new door its own row and port. Ctrl Z takes both back, Ctrl Shift Z puts them back.
- **A door's Typical:** CR-1-03 to A2 moves its count and parts (A2's strike and REX motion sensor) and back on `plot undo`; the Bill of Materials returns to the shipped one.
- **Delete and renumber:** deleting A2 while CR-1-01 uses it says "A2 is set on CR-1-01; give it another Typical first". After CR-1-01 goes to A1, delete A2 and Renumber Typicals: A3 becomes A2 everywhere (G06, I01, the Legend, L01), L02 leaves the set and nothing names it. Three `plot undo` steps bring back the job.
- **Codes:** a blank code says what a code looks like; A2 onto A1 says "A2 is already a Typical; the next free A is A4".
- **Wrong kind:** a camera Typical (N1) on a card reader warns at Issue, "Wrong Typical: CR-1-02 is a card reader, but Typical N1 is a camera detail.", and the door's contact is flagged as on no reader door.
- **Library Typical:** a reader added with `--typical A7` brings Verkada's A7 in from the EDC library; Issue says A Typicals skip numbers and that ACP-1-01 now runs two systems (see Left 1).
- **The Legend (A02) as printed:** symbols with plain names, abbreviations, Cable Types, the Typicals index by Sheet and Device Labeling read right against the Schneider guide.
- **The job's Excel with no-tag rows:** on the desk the review dialog lists "No tag" with its IP and "Plot applied everything else in the file."
- **Phone width (390 x 844):** the Issue dialog with its revision fields and the hint, and the door card, fit with no sideways scroll.

## Left, with a recommendation

1. **One Verkada door turns a Mercury panel Verkada (Medium).** Adding a single A7 Verkada door to the Sample School's six Mercury doors makes ACP-1-01 a Verkada panel: the Bill of Materials swaps the LP1502 and MR52s for AC43s, and Issue says "6 of its doors use Mercury Typicals". Plot picks Verkada when any door is Verkada (bughunt 15 ruled the warning, not which system wins). Recommend: the panel follows most of its doors, so the warning names the one odd door. A first try showed the rule needs care: a door whose Typical names no maker (the roll-up D2) counts as Mercury, so a Verkada store with two roll-up doors would turn Mercury. It needs Isaiah's word on how a door with no maker votes.
2. **A new door renumbers the doors after it (Low).** A pasted or added reader door takes D-1-07 and moves the intercom door to D-1-08, and Issue then lists six of its cable labels to replace after revision 0. Recommend: a new door takes the next free number, so issued door numbers stay.
3. **Bughunt 30's left items 2 and 4:** stand as they were.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended), `src/main.ts` (the Issue prompt, two lines), `src/sheet/print-ui.ts` (one field). UI audit 33's docked schedule "Selecting" bar, `schedule-grid.ts` and `panels.css` were not touched.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 412 files passed, 3 skipped; 4,196 tests passed, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.84 MB).
