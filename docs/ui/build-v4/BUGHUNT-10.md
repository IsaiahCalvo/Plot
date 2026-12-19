# Bughunt 10: Typicals, title block and revisions, the floor plan PDF, Trace, max run, keyboard

Run 2026-10-04 on `claude/gallant-brahmagupta-12ilw6`, after the two items DECISIONS-AUDIT-6 left (both fixed first, `test/audit-6-left.test.ts`). Nothing here repeats BUGHUNT-5 to 9 or decisions audits 4 to 6.

The job: "Hunt Ten", built with `plot` on a throwaway jobs root under the worktree (deleted after). A three-page PDF (page 2 turned 90°, page 3 a second floor), the demo floor plan, a cropped copy, a page turned 270° and the demo aerial. An MDF, an AC42 with a card reader door, three Verkada CD53 cameras on a home run, a plan scaled so the runs pass 295 ft, seven revisions. The desk at 1440 x 900 on the Vite dev server (port 5210, stopped after) with `scripts/bughunt-10-look.mjs` and its scenes in `scripts/bughunt-10-scenes.mjs`. Issued pages looked at with `pdftoppm`.

## Fixed

Tests: `test/bughunt-10.test.ts` (12).

### 1. Enter in the title block panel, then typing, wrote into Systems Description (Medium)
- Steps: double-click the title block, type a new Title in the right panel, press Enter, type a letter.
- Was: the save repainted the strip, and the strip took the caret back onto its first field, so the letter landed at the end of "Access Control and Video Surveillance". Seen on the issued B01.
- Now: the strip takes the caret once, on the way into the mode (`caretTaken` in `src/sheet/title-block-fields.ts`). Enter leaves the caret off the paper; double-clicking the strip still puts it in the field, every visit.

### 2. Set Scale refused a tape's fractions (Medium)
- Steps: Set Scale, length `10'-6 1/2"` (desk or `plot sheet scale`).
- Was: "Type a length such as 20' or 10'-6"".
- Now: `parseWorldInches` reads `10'-6 1/2"`, `26'-3/8"` and `6 1/2"` (`src/document/scale.ts`).

### 3. An odd Drawing Scale printed as `1" = 26'-3/8"` (Low)
- It reads as 26 feet less 3/8 inch, and Plot could not read its own label back (`scaleOfLabel` gave nothing).
- Now: `1" = 26'-0 3/8"`, as a tape says it, and it reads back. A label saved before keeps its old words until the plan is scaled again.

### 4. A revision with a blank description printed an empty row on every Sheet (Low)
- Steps: `plot front revision <job> --description ""`, or clear Description in the Issue box.
- Now: it takes the words the Issue box starts with: "Submittal" for the first, "Revision 2" after. "Revision 1 is already in the Drawing List. Use 3" ends with a full stop.

### 5. A turned page was cut off in the page picker (Low)
- Steps: Replace floor plan with a PDF whose page 2 is portrait.
- Now: the card shows the whole page (`.page-thumb canvas`, `object-fit: contain`).

### 6. The selection bar said "Polyline" for a traced outline the panel calls "Polygon" (Low, words)
- Now: a closed polyline is "Polygon" and a curve "Freehand" on the bar too (`src/sheet/selection-bar.ts`).

### 7. `plot typical new --from-library N14` copied a Typical the job already had (Low, for agents)
- After Renumber Typicals made the job's copy N1, a second N14 came in beside it. The desk's library row says "In job" and is greyed out.
- Now: "This job has library Typical N14 already, as N1. Edit N1 instead."

### 8. `plot sheet scale|plan --dry-run` showed the old plan (Low, for agents)
- The reply's `plan` was read from disk, so a dry run showed the scale it was about to replace.
- Now: a dry run works out the plan from its steps.

### 9. `plot sheet plan` dropped the scale with no word (Low, for agents)
- The desk asks "Keep 1" = ...?" when the new page is another size; the command line set no scale and said nothing.
- Now: "The new plan is another size, so B01 has no Drawing Scale now. Set one with plot sheet scale."

### 10. `pathway add` did not say which end is the closet (Low, for agents)
- A home run's last point is its closet end. Drawn from the closet outward, every length ran to the wrong end (568 ft where the camera was 20 ft from the closet).
- Now: the command's help and the plot skill say so.

## Left, with a recommendation (all four fixed after)

Tests: `test/bughunt-10-left.test.ts`. Looked at on the desk at 1440 x 900 with `scripts/bughunt-10-left-look.mjs` (dev server on a throwaway jobs root, stopped after) and on an issued B01 with `pdftoppm -r 100`.

1. **A cloud carries no revision number on the plan (Low). Fixed.** A cloud now prints the delta triangle with its revision number at its lower right corner, white inside, in the cloud's color, on the desk and in the PDF (`src/document/cloud-delta.ts`, one shape for both). A new cloud, or a border turned to cloud, takes the Sheet's current revision: the last number in its title block, else the set's newest issue, else none (no triangle). The cloud's panel has a Revision field to change it (up to 4 characters, like 2 or 3A); blank takes the triangle off. `plot act` takes `revision` on `drawCloud` and the new `setCloudRevision`.
2. **Add revision stops at five with no word why (Low). Fixed.** At 5 of 5 the button stays hoverable (`aria-disabled`, not `disabled`), its tip and a line under it say "The title block holds 5 revisions. Delete one to add another. When you issue the set and record it, Plot keeps the newest 5." The title block itself is unchanged.
3. **Dialogs open with the caret on Close, and Tab runs right to left (Low, keyboard). Fixed.** Every dialog opens on its first field, else its remembered choice, else its main button, never the X (`initialFocusOf` in `src/shell/modal-trap.ts`; the Issue PDF dialog uses it too). Dialog buttons sit in the page in the order they show, Cancel then the main button, and `.dialog-actions` no longer reverses them, so Tab walks left to right, top to bottom. Delete C-1-03 opens on Renumber (the remembered choice); Tab goes to the X, Cancel, Leave a gap, Renumber. Esc still closes each. Checked: Delete Device, Issue PDF, Keyboard shortcuts, Delete Sheet; the rest by their markup.
4. **Old Drawing Scale labels keep "26'-3/8"" (Low). Fixed.** A label saved before fix 3 is rewritten when the PLT opens, `1" = 26'-3/8"` to `1" = 26'-0 3/8"` (`modernScaleLabel` in `src/document/scale.ts`), on the Sheet and on each plan page's scale, so it reads back. The longer words ran onto a second line in the title block's Drawing Scale cell and set off "Drawing Scale is 1 line over its box", so that cell now shrinks to fit like the other one-line fields (down to 70%); standard scales print as before.

## Checked and fine

- **Typicals editor:** add and delete parts (keys stay 1 to n), Enter keeps the caret in the field, rename onto a taken number ("N1 is already a Typical; the next free N is N2."), rename to a free one, delete an unused copy ("N7 deleted").
- **Title block:** double-click enters the mode, Tab into a filled field selects its words, Escape twice leaves, a second visit takes the caret again. Seven revisions: the Drawing List gets seven columns with the newest clouded, the title block the last five.
- **Floor plan PDF:** `--page 4` of 3, `--page 0`, a missing file all say what to do; page 2 turned 90° places portrait and prints the right way up; the page picker lists three pages and walks by arrows; a different-size page asks about the scale.
- **Trace:** Trace outline on the aerial, four clicks and back on the first: a closed outline, axis 5.14°, "Traced the outline. Plot squares your next lines to this building."; one Ctrl+Z takes it back.
- **No Esri:** `pdftotext` of three issued sets finds none.
- **Max run:** dragging C-1-02 away reads 245 ft, 784 ft while dragging, then "784 ft · 489 ft over" with the run red; Ctrl+Z gives 245 ft. `plot job issue` lists "C-1-03 on B01 runs 568 ft. CAT 6 stops at 295 ft, so it is 273 ft over."; moving it near the closet end clears it.
- **Keyboard:** the plan is one Tab stop; arrows walk Devices in tag order, Space picks, arrows nudge 1/16 in (Shift a larger step), Delete asks, Ctrl+Z undoes.
- Phone width: the walk's phone pass shows no sideways scroll.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"` after the last code change: 258 files passed, 3 skipped (env-gated); 3080 tests passed, 3 skipped, 0 failed.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built.

After the four left items: `npx tsc --noEmit` clean; full vitest 259 files passed, 3 skipped; 3092 tests passed, 3 skipped, 0 failed; `npm run test:walk` 97 steps, 0 failures; `npm run site:build` built.
