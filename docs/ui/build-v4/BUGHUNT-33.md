# Bughunt 33: bughunt 32's left items 1 and 3, then the Legend as printed

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 32's "Left" list, items 1 (Make page numbers live reads a rack name as a page) and 3 (a "SEC-" range goes live as two pages). Item 2 (a blank note keeps its number on the desk) and item 4 (a door with no maker on a panel, Isaiah's call) were left alone, as were the panic-bar exit, elevator Typicals, the stacked IDF, A1's fail-secure words and D01's "Camera". Part 2 takes the Legend (A02) as it prints: earlier hunts read it on the Sample School, but none pushed it with a job that uses every Block, with the Drawing List on the same Sheet, with abbreviations of its own, or with a Cable Type left blank. It was read against the Schneider guide (`docs/design/schneider-guide/legend.md`, `general-notes.md`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 33"), and Isaiah may overrule it.

How: the Sample School came from `scripts/demo/make-site-jobs.ts` into a throwaway jobs root inside the worktree (a seed script, deleted after). Copies of it were changed with the CLI: one Device of each of the 50 Blocks on B01 (`plot device add --from`), `plot front combine on`, sixteen abbreviations of the job's own (`plot front abbreviation`), a Cable Type with no words (`plot cable add`) given to CR-1-01. `plot job issue` made the PDFs; A02 was read with `pdftotext` and drawn with `pdftoppm`. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-33-desk.mjs`, one step per run).

Tests: `test/bughunt-33.test.ts` (8). Each fails before its fix and passes after, except "still makes a number live after See, Refer to, on and Sheet", which guards the old behaviour.

## Part 1: bughunt 32's left list

1. **Make page numbers live read a rack name as a page (Low). Fixed.** "Patch at rack A01 in MDF 120." became {sheet:cover}, because the cover is the one page printing A01. Schneider's notes always point at a page with words before it ("See SEC-K02 for typical intercom wiring", general-notes.md). Now a number goes live only when "See", "See also", "Refer to", "Reference to", "on", "Sheet", "Drawing", "Dwg" or "Page" comes before it, or it follows one in a list ("See C01 and G02", "C01, G02 or G04"). The notes in the samples all have cue words, so they convert as before. The run once on open stays; with the cue words it no longer touches rack or room names (`note-refs-live.ts`).
3. **"SEC-L01 through SEC-L02" went live as two pages (Low). Fixed.** The range never matched because of the second "SEC-", so each end followed its own page and a new L03 stayed out. "SEC-" is now read as part of the number: the range becomes {sheets:L} and grows with the Section, and "See SEC-C01" becomes {sheet:riser}. The live number prints Plot's own "L01 through L03", as the title blocks do (`note-refs-live.ts`).

## Part 2: the Legend as printed

### Found and fixed

1. **Beside the Drawing List, "Manufacturer" ran into "Part No." (Medium).** With `plot front combine on` (a small job's Drawing List and Legend on one Sheet, as Rock Center's SE-T-A02), the Legend is narrower, and SE-011's column shares left Manufacturer narrower than its own header: the header read "ManufacturerPart No.", and "23AWG – 4P" broke over two lines. On a narrow Legend the columns are now sized the way a browser sizes a table: each at least its header and its longest word ("23AWG – 4P," and "(plenum: 4EPL1S)" kept whole), and the room left goes where the cells want it. A Legend on its own Sheet keeps SE-011's shares, and its PDF text is unchanged (`front-layout-legend.ts cableColumns`).
2. **Long abbreviations printed cut off (Medium).** A job with clocks, paging, lockdown and access has about 50 abbreviations, so the list runs in two columns, and the meanings printed "Intermediate Distributi...", "Fire Alarm Control Pa...", "Open Supervised Devi..." and "Uninterruptible Power...". In two columns the gap after the code is now the longest code's width, not SE-011's 1.64 inches, and a meaning that still does not fit wraps under itself. The two columns split where they come out most even (`front-layout-legend.ts abbreviationsBlock`).
3. **A blank Cable Type printed a bare code with no warning (Low).** `plot cable add --code L9 --description "" --application ""`, given to CR-1-01, printed a Legend row reading only "L9", and Issue said nothing about it. Issue now says "Cable L9 prints on the Legend with no description, application or part number. Fill it in on the Cable Types table." (`issue-checks.ts`).

### Tried and held up

- **Every Block on one plan:** 50 symbol rows fit the Symbols column, tightened to fit; Device Labeling lists the 34 prefixes in two columns; Typicals past the room left end with "17 more Typicals on the detail Sheets."
- **Cable Type checks:** a blank code is refused ("A Cable Type needs a code, like A1"), and "l9 " is refused as a copy of L9.
- **Make page numbers live on the desk:** the Notes pane's button left "Patch at rack A01 in MDF 120." alone and made "See SEC-O01 through SEC-O03 for camera details." read "See {sheets:O} for camera details.", with Undo.
- **The desk's A02:** the combined Sheet shows the same columns as the PDF at 1440 x 900; at 390 x 844 the page fits with no sideways scroll.
- **The full-width Legend:** the Sample School's A02 prints the same words as before the fixes, and the rebuild proof matches all 25 pages.

## Left, with a recommendation

1. **Device Labeling can run off the page (Low).** Device Labeling sits under the abbreviations with no floor. With about 66 abbreviations (50 the set uses and 16 of the job's own), "Cable Type Reference" and its line printed past the frame's foot. Recommend: when it would not fit, move Device Labeling to the foot of the Cable Types column, or print the abbreviations in three columns.
2. **The Symbols column has no floor either (Low).** Rows tighten to 0.3 in and no further. A job that shows more than about 50 symbol rows and also has Existing or Remove Devices would push the Device Status rows past the frame. Recommend: below 0.3 in, run the symbols in two columns, as the abbreviations do.
3. **Bughunt 32's left items 2 and 4, bughunt 31's item 1 and bughunt 30's items 2 and 4:** stand as they were.

## Overlaps

UI audit 35 ran beside this hunt on the Projects page and a fresh UI pass; this hunt stayed out of the job desk and the Projects page. Shared: `docs/spec/v2/typicals-decisions.md` (appended). The merge brought audit 35's layer and save-banner changes; none touch printing.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 417 files passed, 3 skipped; 4,232 tests passed, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.85 MB).
