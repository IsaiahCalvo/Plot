# Bughunt 32: bughunt 31's left item 2, then the Notes from typing to the printed page

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 31's "Left" list, item 2 (a new door renumbers the doors after it). Item 1 (one Verkada door turning a Mercury panel Verkada) waits on Isaiah's word on how a door with no maker counts, and bughunt 30's items 2 and 4 stand; the panic-bar exit, elevator Typicals, the stacked IDF, A1's fail-secure words and D01's "Camera" were left alone. Part 2 takes a part no earlier hunt worked: the Notes on a plan, typed, deleted, undone and redone on the desk, given live page numbers ({sheets:L}), run through "Make page numbers live", emptied, and then issued and read against the Schneider guide (`docs/design/schneider-guide/general-notes.md`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 32"), and Isaiah may overrule it.

How: the Sample School came from `scripts/demo/make-site-jobs.ts` into a throwaway jobs root inside the worktree (`scripts/bughunt-32-seed.ts`, deleted after). `plot sheet notes` and `plot job issue` made the CLI edits and the PDFs. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-32-desk.mjs`, one step per run). The issued set was read with `pdftotext`, and B01's notes drawn with `pdftoppm`.

Tests: `test/bughunt-32.test.ts` (7). Each fails before its fix and passes after, except "numbers doors as before when the set has not gone out", which guards the old behaviour.

## Part 1: bughunt 31's left list

2. **A new door renumbered the doors after it (Low). Fixed.** A reader door pasted or added after revision 0 took D-1-07 and pushed the intercom door to D-1-08, so Issue listed six of its cable labels to replace. Schneider's guide names doors D-floor-number and says nothing about renumbering; the earlier rulings kept tags that went out where they could. Now a door that can't have its own number (IC-1-01's 01 is CR-1-01's) keeps the number its tags went out with in the last issue, so the new door is D-1-08 with CR-D-01-08, the intercom door stays D-1-07 on I01, the H pages and the Cable Schedule, and Issue lists nothing to relabel. Before the first issue, doors number as they did; a Device renumber still moves doors and labels (`issued-numbers.ts`, `door-schedule.ts doorNameBook`, `links/tag-number.ts`, `panel-layout/doors.ts`). The Access Control Point Schedule's own name list now counts the intercom doors too, so it can't give the new door the intercom's number (`set-schedules/access.ts`).

## Part 2: the Notes

### Found and fixed

1. **Deleting a note left a gap in the numbers (Low).** Clear note 2 on B01 and press Backspace (Word's way): the Notes panel and the frame on the desk read 1, 3, and the next note came in as 4, while the PDF printed 1, 2. Issue warnings and Find name notes by the panel's number, so they disagreed with the paper. The notes after a deleted one now close up; Ctrl Z brings the note and its number back (`notes.ts deleteNoteOn`).
2. **A note's last printed line was cut off (Medium).** The frame was sized to the typed words, but a live reference prints other words: "See {sheets:L} and then pull each cable to its closet and label it." fits one line as typed and takes two as "See L01 through L02 ...", so "label it." fell below the frame's foot and never printed, with no warning. A Section gaining a page grows the words on every plan that points at it. The frame now grows to hold the printed words on the PDF and on the desk; the stored frame is unchanged (`notes-fit.ts notesFrameAsPrinted`, `print-notes.ts`, `desk.ts`).
3. **An empty Notes frame printed "Note:" with nothing under it (Low).** Delete every note on B01 and issue: the plan printed a lone heading. Schneider prints the heading only over its list. A frame with no words now prints nothing; the desk still shows it to type in (`print-notes.ts`).

### Tried and held up

- **Typing:** Enter after the last note adds the next one; typed words save; the panel and the frame on the paper show the same words.
- **Undo and redo:** after a delete, Ctrl Z, Ctrl Shift Z and Ctrl Z step through it, numbers and all.
- **Live page numbers on the desk:** the panel shows "Prints: See C01 ..." under a {sheet:riser} note, and the frame on the paper shows what prints.
- **Make page numbers live:** "See G01 through G06" becomes {sheets:G}, "L01-L02" becomes {sheets:L}, lower case "c01" is left as typed.
- **CLI:** `plot sheet notes ... --delete 1` nine times empties the frame, one at a time, with the numbers closing up.
- **Printed B01 against the guide:** "Note:" over 1., 2., 3. with a hanging indent, live numbers printed as page numbers.
- **Phone width (390 x 844):** B01 with its notes, no sideways scroll.

## Left, with a recommendation

1. **Make page numbers live reads a rack or room name as a page (Low).** "Patch at rack A01 in MDF 120." became {sheet:cover}, because the cover is the one page printing A01, and it runs once by itself when a job opens. Harmless for A01 (the cover never moves) but a "B01" name would follow the plan's number. Recommend: only make a number live when "See", "Refer to", "on" or "Sheet" comes before it.
2. **A blank note keeps a number on the desk (Low).** The panel reads 1, 2 (blank), 3 while the PDF prints 1, 2, since a blank note prints nothing. Recommend: leave it; it is the note being typed. Issue could say "Note 2 on B01 is blank and does not print."
3. **"SEC-L01 through SEC-L02" goes live as two pages, not the Section (Low).** Each end follows its own page, so a new L03 is not added to the range. Recommend: read "SEC-" as part of a range.
4. **Bughunt 31's left item 1 and bughunt 30's items 2 and 4:** stand as they were.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended), `src/sheet/desk.ts` (the Notes frame, two lines). UI audit 33's docked schedule "Selecting" bar, `schedule-grid.ts` and `panels.css` were not touched.

### The rebuild proof

After the door fix, `npm run test:rebuild` matched 21 of 25 pages: the rebuilt job printed the intercom door as D-1-12 on G04, H02, I01 and K01 where the original prints D-1-07. The rebuild recorded revision 0 at its step 9, before step 10 moved each Device onto its symbol. At that moment the door contacts still sat apart from their readers, so they counted as doors of their own and pushed the intercom to D-1-12, and the issue then kept that number, as the new rule says it should. The fix is in the playbook, not the rule: the old set's issue now goes on last, as step 13, once every Device sits where the old set has it (`scripts/agent-rebuild/rebuild.mjs`, `rebuild-closets.mjs`, `docs/agents/plot-for-agents.md`). No baseline changed. The proof is back to 25 of 25.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 415 files passed, 3 skipped; 4,217 tests passed, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match (after the playbook change above).
- `npm run site:build`: built (37 files, 13.85 MB).
