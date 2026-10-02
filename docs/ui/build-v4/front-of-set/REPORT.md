# Front of the set: report

## What I built

- **New jobs start with A01 Cover, A02 Legend, A03 Drawing List.** Each has the normal title block, and Drawing Scale reads None. Older jobs get an "Add front Sheets" button.
- **Cover**, like SE-011's Title Page. It reads project, site, address and Systems from the title blocks, and the date and revision from the newest issue. Submittal number, job number and "Reflects" print only when typed. Notes use the cover's Notes frame. A status pick list sets the For Record stamp on every Sheet.
- **Legend**:
  - Symbols: only the kinds placed. You can add or hide a row.
  - Abbreviations: only codes the set uses, plus your own.
  - Device Labeling: written from the tag grammar.
  - Cable Types: only codes in use, plus the parts of a composite.
  - Typical index: each Typical with its Sheet.
- **Drawing List**: one row per Sheet and one X column per issue, with a Revision Log. A small job can put it on the Legend Sheet.
- **Issue** asks for revision, date, description, "Reflects" and By. It records the issue on every title block and saves it.

## How I proved it

- `tsc` is clean. `test/front-of-set.test.ts` passes 12 of 12. It covers cameras-only, access-only, no Typicals, issues, the combined sheet, reopen, and the PDF.
- `scripts/front-of-set-walk.mjs` drives the app at 1440 and 390 px: new job, title facts, a bad abbreviation, camera drops, hide and undo, Issue, refresh, combine. 15 of 15 checks pass.
- Pictures: `desktop-cover-issued.png`, `desktop-legend-cameras.png`, `desktop-drawing-list-issued.png`, `desktop-issue-dialog.png`, `phone-front.png`, `pdf-cover-1.png`, `pdf-legend-access-2.png`, `pdf-drawing-list-3.png`.
- Five browser suites fail on this VM before and after my change, because its headless browser is missing.

## What is left

- The strip prints only "For Record", not the other status words.
- Each Sheet keeps its own site and Systems. The cover reads the first one it finds.
- The newest column has a heavy outline, not a revision cloud.
- A very long list with wrapped titles could run past the frame.

## Questions for Isaiah

1. Should site, address and Systems be typed once for every title block? I recommend yes.
2. Should the strip print the chosen status word in red? I recommend yes.
3. Should Issue record a revision by default? I recommend yes, with a box to skip it for check prints.
4. Should furniture show on the Legend? I recommend no, hidden by default.
