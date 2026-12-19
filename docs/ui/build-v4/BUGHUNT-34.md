# Bughunt 34: bughunt 33's left items 1 and 2, then a new job's floor plan scaled on the desk

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 33's "Left" list, items 1 (Device Labeling can run off the Legend) and 2 (the Symbols column has no floor). Item 3 (bughunt 32's items 2 and 4, bughunt 31's item 1, bughunt 30's items 2 and 4) was left alone, as were the panic-bar exit, elevator Typicals, the stacked IDF, A1's fail-secure words and D01's "Camera". Part 2 takes a part earlier hunts touched least: no hunt had set a Drawing Scale on the desk with two points (bughunt 12 took the plan's own scale note, bughunt 10 and 13 the command line). A new job went from `plot job new` to its floor plan PDF placed with "Fit the page", scaled from the plan's own 120'-0" dimension line, Devices and a closet added, and its first Issue. Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 34"), and Isaiah may overrule it.

How: the Sample School came from `scripts/bughunt-32-seed.ts` into a throwaway jobs root inside the worktree (deleted after); a copy got one Device of each of the 50 Blocks on B01 (`plot device add --from`), sixteen abbreviations of its own (`plot front abbreviation`) and the three Device Statuses. The new job, "Maple Clinic", came from `plot job new` and the demo floor plan (`scripts/demo/demo-floor-plan.pdf`). `plot job issue` made the PDFs; pages were read with `pdftotext` and drawn with `pdftoppm`. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-34-desk.mjs`, one step per run).

Tests: `test/bughunt-34.test.ts` (6). Each fails before its fix and passes after, except "keeps Device Labeling under the abbreviations when it fits", which guards the old layout.

## Part 1: bughunt 33's left list

1. **Device Labeling ran off the page (Low). Fixed.** With about 66 abbreviations, "Cable Type Reference" and its line printed past the frame's foot. Schneider's Legend fills each column from the top and leaves the foot of the Cable Types column empty (legend.md), so Device Labeling now moves there when it would not fit under the abbreviations: under the Cable Types and their footnote, above the Typicals. The Cable Types table keeps room for it; rows that still do not fit are counted under the table, as before. When that leaves no room for the Typicals table, one line says where they are ("9 Typicals on the detail Sheets."), so the list never drops without a word. On the 50-Block copy, A02 now ends inside the frame on its own Sheet and beside the Drawing List (`front-layout-legend.ts legendItems`, `cablesBlock`).
2. **The Symbols column had no floor (Low). Fixed.** Past 0.3 in a row, the symbols now run in two columns, as the abbreviations do, and Device Status stays on the page. Both columns keep the 0.3 in pitch and its type size: a first try let the rows grow back, and "Bullet camera, exterior (CB63-E)" lost its model to fit. 70 symbol rows with Existing, Relocate and Remove now end inside the frame (`front-layout-legend.ts symbolsColumn`).

The Sample School's A02 prints the same words and pixels as before; the rebuild proof matches all 25 pages.

## Part 2: a new job's floor plan, scaled on the desk

### Found and fixed

1. **Set scale refused the plan's own dimension (Medium).** The demo plan prints its dimension line as 120’-0", with a curly foot mark. Typed that way, as a Mac, a phone or a copy from the PDF types it, Set scale said "Type a length such as 20' or 10'-6"" to what was exactly such a length. Curly and prime marks (’ ‘ ′ ” “ ″) now read as ' and ", in Set scale, the Distance pill and the wall fields. On the desk, 120’-0" set 1" = 11'-5 1/8" and offered "Snap to 3/32" = 1'-0"" (`dimension-format.ts straightQuotes`, `scale.ts parseWorldInches`, `canvas-feedback.ts parseTypedLength`).

### Tried and held up

- **Placing the plan:** Place floor plan opens the real file chooser; the question names the plan's own 1/4" scale and offers 1/16" = 1'-0" or Fit the page; Fit the page fills the Viewport and the Notes frame moves off the plan.
- **Set scale by two points:** a blank length says "Type a real-world length", 0 says "Type a length above 0", "120 ft." and "1,200'" say "Type a length such as 20' or 10'-6"". Snap to 3/32" sets that scale and the title block, rail and status bar all read 3/32" = 1'-0".
- **Undo and reload:** Ctrl Z puts the last scale back (3/32"), Ctrl Shift Z sets it again, and a reload keeps it. A rename (`plot job rename` to "Maple Clinic East") reopens with the plan and its scale.
- **Floor field:** a blank Name keeps "First Floor Plan"; "1st" says "Type a building floor of 1 or more, P1 for the first level below grade, M1 for a mezzanine or R for the roof."; -1 reads P1.
- **The first Issue (16 pages):** B01 prints the plan at 3/32" = 1'-0" in the title block, with the Devices on their rooms; A02 lists the five symbols and the Device Labeling under the abbreviations; Issue's warnings name the unlanded cables and the door with no data.
- **Phone width (390 x 844):** the desk, B01 with the plan and the Calibrate card, with no sideways scroll.

## Left, with a recommendation

1. **A floor typed by mistake and put back renumbers the plan's Devices (Low).** Floor 1 to -1 and back to 1 turned C-1-01 to C-1-03 into C-1-04 to C-1-06, CR-1-01 into CR-1-02, and so on: Plot never gives a number twice (critique 8), and the floor change gave those numbers away. Ctrl Z puts them back; typing the old floor does not. Isaiah decides: recommend that a floor change gives back the numbers its own Devices held, when the set has not been issued yet.
2. **A typo in Set scale goes through with no word (Low).** Typing 10' for the 120' line set 1" = 0'-10 5/8", twelve times the plan's own 1/4" note, and Issue said nothing. Recommend: when the plan's PDF states a scale, the Calibrate card says so beside the result ("The plan says 1/4" = 1'-0", so this line is about 120'"), and Issue warns when the two differ by more than a tenth.
3. **"1,200'" is refused in Set scale (Low).** A site plan's long dimension is often written with a comma. Recommend: read a comma before three digits as a thousands mark.
4. **Bughunt 33's left item 3:** stands as it was.

## Overlaps

UI audit 35 ran beside this hunt on the Projects page and a fresh UI pass; this hunt stayed out of the job desk and the Projects page code. Shared: `docs/spec/v2/typicals-decisions.md` (appended). The merge brought audit 35's changes; none touch printing.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 416 files passed, 2 failed, 3 skipped; 4,236 tests passed, 2 failed, 3 skipped. Both failures pass on a rerun (14 of 14): `bughunt-34` ran while its fix was switched off to prove the test fails, and `bughunt-5`'s undo test timed out at 5 s under load.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.85 MB).
